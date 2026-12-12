import { FieldValue } from "firebase-admin/firestore";
import { auth, db } from "./_lib/firebaseAdmin.js";
import { validarCuerpo } from "./_lib/validarCuerpo.js";
import { validarOrden } from "./_lib/validarOrden.js";
import { errorDeTelefono, soloDigitos } from "../src/utils/telefono.js";
import { faltaEnvio, limpiarTexto } from "../src/utils/envio.js";
import { sinPreciosValido } from "../src/constants/modoPrecios.js";
import { idDeCodigo } from "../src/constants/codigoProducto.js";
import { avisarPedido } from "./_lib/avisarPedido.js";

/*
  Crea una orden.

  El cliente manda codigos y cantidades; el precio y el total los decide este
  handler leyendo el catalogo. El `precioVisto` que viaja en cada renglon NO
  entra en el total: solo sirve para poder decirle al cliente QUE cambio.

  El documento se escribe con el id de idempotencia que manda el cliente, asi
  que un doble click o un reintento de red sobrescriben en vez de generar dos
  pedidos iguales.
*/

const tokenDe = (req) => {
  const cabecera = req.headers?.authorization ?? "";
  return cabecera.startsWith("Bearer ") ? cabecera.slice(7) : null;
};

/*
  Suma uno a cada producto del pedido, que es lo que ordena "más vendidos" en
  la portada. Hasta ahora ese campo no lo escribía nadie: valía 0 en todos los
  productos, así que la sección mostraba los primeros doce en orden arbitrario
  bajo un título que afirmaba otra cosa.

  Se cuenta UN pedido por producto y no las unidades. Un mayorista que compra
  diez bultos de lo mismo no tiene que decidir la portada para siempre, y "12
  unidades" contra "1 bulto de 12" son la misma venta contada de dos maneras.

  Un fallo acá NO voltea el pedido: ya está escrito y el dueño lo ve en el
  panel. Devolver un 500 por un contador de portada le haría creer al cliente
  que no se mandó, y lo volvería a mandar.
*/
const contar = async (codigos) => {
  try {
    const lote = db.batch();
    for (const codigo of codigos) {
      lote.update(db.collection("products").doc(codigo), {
        compras: FieldValue.increment(1),
      });
    }
    await lote.commit();
  } catch (error) {
    console.error("No se pudo actualizar el contador de compras:", error);
  }
};

/*
  Cuántas compras lleva este cliente.

  Se cuentan PEDIDOS y no unidades, igual que el contador de productos:
  "12 unidades" y "1 bulto de 12" son la misma venta contada de dos
  maneras.

  Sirve para dos cosas. La primera es la que lo justifica: saber si una
  compra es LA PRIMERA, de lo que depende la promo de primera compra.
  Hasta ahora eso dependía de que el dueño se acordara. La segunda es
  poder decir cuánto compró alguien sin recorrerle todos los pedidos.

  Un fallo acá NO voltea el pedido: ya está escrito y el cliente ya vio
  que salió.
*/
const contarCompraDe = async (uid, cuando) => {
  try {
    await db
      .collection("users")
      .doc(uid)
      .set(
        { compras: FieldValue.increment(1), ultimaCompraEn: cuando },
        { merge: true },
      );
  } catch (error) {
    console.error("No se pudo contar la compra del cliente:", error);
  }
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Solo POST." });
  }

  // 1. Token. El uid y el email salen de aca y nunca del cuerpo.
  const token = tokenDe(req);
  if (!token) return res.status(401).json({ error: "Falta la sesion." });

  let usuario;
  try {
    usuario = await auth.verifyIdToken(token);
  } catch {
    // Un token vencido tambien cae aca: el cliente lo refresca y reintenta.
    return res.status(401).json({ error: "La sesion no es valida." });
  }

  /*
    2. El mail verificado.

    Se exige ACA y no en el cliente porque es el unico lugar que no se puede
    saltear: el dato viaja dentro del token que Firebase firma, asi que el
    navegador no lo puede inventar. El cliente avisa antes para que nadie
    llene un carrito al pedo, pero quien decide es esto.

    Sin el dato tampoco pasa. Firebase siempre lo incluye, pero ante la duda
    la respuesta segura es pedir que verifiquen: es molesto y reversible,
    contra aceptar un pedido de un mail que no sabemos si existe y quedarnos
    sin forma de avisarle a esa persona que su pedido esta listo.
  */
  if (usuario.email_verified !== true) {
    return res.status(403).json({ error: "mail_sin_verificar" });
  }

  // 3. Forma del cuerpo, antes de tocar la base.
  const forma = validarCuerpo(req.body);
  if (!forma.ok) return res.status(400).json({ error: forma.error });

  const { idempotencia, telefono, direccion, ciudad } = forma.datos;

  /*
    Los codigos se normalizan APENAS ENTRAN, antes de cualquier otra cosa.

    El carrito vive en localStorage: alguien que lo armo antes de que el
    catalogo empezara a entregar el id del documento tiene guardado "2302/MI"
    y lo manda tal cual. Con esa barra, db.collection("products").doc(c) TIRA
    —una ruta de documento necesita una cantidad par de segmentos y
    "products/2302/MI" son tres— y como eso pasa adentro del try grande, se
    voltea el PEDIDO ENTERO, con los demas productos adentro, y la persona
    recibe un 500 que no dice cual fue.

    Y se normaliza el renglon completo, no solo la referencia: el Map se
    indexa por el id del documento y validarOrden busca por item.codigo. Si
    solo se saneara la referencia, los dos lados dejarian de coincidir y el
    producto figuraria como inexistente.
  */
  const items = forma.datos.items.map((item) => ({
    ...item,
    codigo: idDeCodigo(item.codigo),
  }));

  try {
    /*
      3. Con que datos se atiende el pedido.

      Para los dos —el telefono y el envio— manda lo que ya esta GUARDADO en
      el perfil: es lo que el dueno conoce de esa persona. El cuerpo se usa
      solo para completar lo que falta, y lo que llega nuevo queda guardado
      para no volver a pedirlo en el proximo pedido.

      Se exige aca y no solo en el formulario porque es el unico lugar que no
      se puede saltear. Un pedido sin telefono no se puede atender —el
      negocio es llamar al cliente— y uno sin direccion no se puede enviar:
      obliga a escribirle de nuevo, una vez por pedido.
    */
    const perfilRef = db.collection("users").doc(usuario.uid);
    const perfil = await perfilRef.get();
    const datos = perfil.exists ? (perfil.data() ?? {}) : {};

    // Lo que el cliente nos dijo ahora y todavia no estaba. Se escribe de
    // una sola vez al final: son datos del mismo documento.
    const aGuardar = {};

    let telefonoFinal = datos.telefono ?? "";
    if (!telefonoFinal) {
      if (errorDeTelefono(telefono) !== null) {
        return res.status(422).json({ error: "sin_telefono" });
      }
      telefonoFinal = soloDigitos(telefono);
      aGuardar.telefono = telefonoFinal;
    }

    /*
      La direccion y la ciudad viajan juntas y se evaluan juntas: media
      direccion no sirve para despachar, y mezclar la calle del perfil con la
      ciudad del cuerpo daria una direccion que nadie escribio. El formulario
      manda las dos cuando falta cualquiera de las dos.
    */
    let envio = {
      direccion: limpiarTexto(datos.direccion),
      ciudad: limpiarTexto(datos.ciudad),
    };

    if (faltaEnvio(envio)) {
      const delCuerpo = {
        direccion: limpiarTexto(direccion),
        ciudad: limpiarTexto(ciudad),
      };
      if (faltaEnvio(delCuerpo)) {
        return res.status(422).json({ error: "sin_direccion" });
      }
      envio = delCuerpo;
      Object.assign(aGuardar, envio);
    }

    if (Object.keys(aGuardar).length > 0) {
      await perfilRef.set(aGuardar, { merge: true });
    }

    /*
      4. Los productos, en un solo viaje.

      El mismo producto puede venir en dos renglones (una unidad suelta y un
      bulto). Se pide una sola vez: dos refs iguales serian dos lecturas
      cobradas por el mismo documento, y el comportamiento de getAll con
      referencias repetidas no esta documentado.
    */
    const codigos = [...new Set(items.map((i) => i.codigo))];
    const refs = codigos.map((c) => db.collection("products").doc(c));
    /*
      La config se lee aparte y no adentro del getAll: ese getAll recibe una
      referencia por producto y hay un test que lo cuida, porque dos refs
      iguales serian dos lecturas cobradas por el mismo documento.

      Se lee config/tienda —si la tienda esta en modo presupuesto— y NO el
      margen: el precio guardado en el producto ya es el que paga el
      cliente, asi que el servidor cotiza leyendolo y nada mas. El margen no
      pasa por aca, que es una forma menos de que termine a la vista.

      Si esta lectura falla, falla el pedido: entrar un pedido sin saber si
      la tienda esta cotizando o presupuestando es peor que pedirle a la
      persona que lo mande de nuevo.
    */
    const [docs, config] = await Promise.all([
      db.getAll(...refs),
      db.collection("config").doc("tienda").get(),
    ]);

    /*
      El modo presupuesto. Sin documento de configuracion hay precios: es
      una tienda que nunca toco el interruptor.

      Se decide ACA y no en el navegador porque el carrito vive en
      localStorage con los precios que se vieron: alguien que vuelve al dia
      siguiente los manda tal cual. Si el servidor les hiciera caso,
      cotizaria con numeros que el dueno ya apago.
    */
    const sinPrecios = config?.exists
      ? sinPreciosValido(config.data()?.sinPrecios)
      : false;

    /*
      El precio guardado en el producto ES el que paga el cliente: la cuenta
      con el margen se hace al guardar, en el panel. El servidor no conoce
      el margen ni lo necesita, y eso es a proposito: cuanto menos lugares
      lo toquen, menos formas hay de que termine a la vista.
    */
    const porCodigo = new Map();
    for (const d of docs) {
      if (d.exists) porCodigo.set(d.id, { codigo: d.id, ...d.data() });
    }

    // 5. Validacion y cotizacion.
    const { problemas, renglones, total } = validarOrden(items, porCodigo, {
      cotizar: !sinPrecios,
    });
    if (problemas.length > 0) return res.status(409).json({ problemas });

    /*
      6. La orden.

      Se mira si ya existía ANTES de escribirla. El id es el de
      idempotencia, así que un doble click o un reintento de red vuelven a
      pasar por acá, y hay dos cosas que no pueden repetirse: sumarle otra
      compra al cliente, y cambiarle la marca de "primera compra" a un
      pedido que ya se guardó.
    */
    const ordenRef = db.collection("compras").doc(idempotencia);
    const previa = await ordenRef.get();

    const orden = {
      buyer: {
        uid: usuario.uid,
        email: usuario.email ?? "",
        name: usuario.name ?? "Usuario",
        telefono: telefonoFinal,
      },
      items: renglones,
      // En un presupuesto viaja null: todavia no hay precio.
      total,
      /*
        Queda guardado en el PEDIDO y no se deduce de la config: el
        interruptor se prende y se apaga, y un pedido que entro sin precios
        tiene que seguir diciendo que entro sin precios aunque despues se
        vuelvan a mostrar.
      */
      presupuesto: sinPrecios,
      /*
        El envio va DENTRO del pedido y no solo en el perfil: si alguien se
        muda, los pedidos viejos tienen que seguir diciendo adonde se
        mandaron. El perfil guarda el ultimo dato; el pedido, el que valia
        cuando se hizo.
      */
      envio,
      // La fecha la pone el servidor: un reloj mal puesto del cliente ensucia
      // el orden con el que el dueno lee los pedidos.
      date: new Date().toISOString(),
      estado: "nuevo",
      /*
        SI ES LA PRIMERA COMPRA DE ESTA PERSONA, y queda escrito en el
        pedido y no se deduce después: el contador del cliente sigue
        subiendo, así que preguntarle mañana "¿cuántas lleva?" no dice
        nada sobre este pedido. Acá queda lo que valía cuando entró.

        No cuesta una lectura: el perfil ya se leyó arriba para el
        teléfono y la dirección.

        En un reintento se conserva lo que ya decía el pedido guardado.
        Si se recalculara, el contador ya habría subido y la primera
        compra se convertiría en segunda sola.
      */
      primeraCompra: previa.exists
        ? previa.data()?.primeraCompra === true
        : (datos.compras ?? 0) === 0,
    };

    await ordenRef.set(orden);

    await contar(codigos);

    // Solo si el pedido es nuevo: un reintento no suma otra compra.
    if (!previa.exists) {
      await contarCompraDe(usuario.uid, orden.date);
    }

    /*
      El aviso por mail, DESPUES de escribir y sin poder voltear nada: un
      pedido que entro bien no puede terminar en error porque no se pudo
      avisar. El cliente ya vio que salio; un 500 acá lo haria mandarlo de
      nuevo.

      `avisarPedido` ya traga sus propios errores, y el `catch` de más es
      por si alguna vez deja de hacerlo.
    */
    await avisarPedido({ id: idempotencia, ...orden }).catch((error) =>
      console.error("Fallo el aviso del pedido:", error),
    );

    return res.status(201).json({ id: idempotencia, total });
  } catch (error) {
    // El detalle va a los logs de Vercel y nunca al cliente: un error de
    // Firestore filtrado cuenta mas de la estructura de la base de lo que
    // conviene.
    console.error("Error creando la orden:", error);
    return res.status(500).json({ error: "No se pudo registrar el pedido." });
  }
}
