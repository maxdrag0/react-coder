import { errorDeTelefono, soloDigitos } from "@/utils/telefono";

/*
  LA AGENDA DEL PANEL: dos orígenes, una sola lista.

  Hay gente con CUENTA —se registró, compró por la web— y gente que escribió
  por WhatsApp y nunca entró. Los dos son clientes, y para atenderlos hay que
  verlos juntos.

  Lo que los distingue es con qué se los identifica: una cuenta tiene `uid`,
  que lo pone Firebase y nadie más; una ficha tiene el id de su documento.
  Los pedidos guardan uno o el otro, y de ahí sale el historial.

  Los datos de una CUENTA no se editan desde acá: son de esa persona, que
  los cambia en su perfil. Los de una ficha sí, porque los escribió Max.
*/

/*
  Los campos de una ficha, enumerados a propósito.

  El formulario del panel podría mandar cualquier cosa, y volcar el objeto
  entero dejaría entrar campos que nadie definió —un `role`, por ejemplo—
  en una colección que el admin escribe sin restricciones de forma.
*/
const CAMPOS = ["nombre", "email", "direccion", "ciudad", "nota"];

const texto = (valor) => String(valor ?? "").trim();

/**
 * La ficha como se guarda: textos recortados y el teléfono en dígitos.
 *
 * Nada queda en `undefined`: Firestore lo escribe tal cual y después las
 * comparaciones de la pantalla fallan contra el vacío.
 */
export const normalizarFicha = (datos) => {
  const ficha = {};
  for (const campo of CAMPOS) ficha[campo] = texto(datos?.[campo]);

  // Lo que se guarda es lo que después abre WhatsApp: un "11 2345-6789" con
  // guiones no sirve para armar el link.
  ficha.telefono = soloDigitos(datos?.telefono);

  return ficha;
};

/**
 * Qué le falta a la ficha para poder guardarla, o null si está bien.
 *
 * Solo el nombre y el teléfono. Lo demás se completa cuando se sepa: pedir
 * todo frena la carga, y una ficha a medias sirve igual para llamar.
 */
export const errorDeFicha = (datos) => {
  const ficha = normalizarFicha(datos);

  if (ficha.nombre === "") return "Poné un nombre para reconocer al cliente.";

  const problema = errorDeTelefono(ficha.telefono);
  if (problema !== null) return problema;

  return null;
};

const deCuenta = (usuario) => ({
  origen: "cuenta",
  id: usuario?.uid,
  uid: usuario?.uid,
  clienteId: null,
  // Quien entró con Google y nunca completó el perfil no tiene nombre: el
  // mail es lo único con lo que se lo puede reconocer.
  nombre: texto(usuario?.nombre) || texto(usuario?.name) || texto(usuario?.email),
  email: texto(usuario?.email),
  telefono: texto(usuario?.telefono),
  direccion: texto(usuario?.direccion),
  ciudad: texto(usuario?.ciudad),
  nota: "",
});

const deFicha = (ficha) => ({
  origen: "ficha",
  id: ficha?.id,
  uid: null,
  clienteId: ficha?.id,
  nombre: texto(ficha?.nombre),
  email: texto(ficha?.email),
  telefono: texto(ficha?.telefono),
  direccion: texto(ficha?.direccion),
  ciudad: texto(ficha?.ciudad),
  nota: texto(ficha?.nota),
});

/**
 * Las cuentas y las fichas en una sola lista, ordenada por nombre.
 *
 * @param {Array} usuarios documentos de `users`, con su uid adentro
 * @param {Array} fichas documentos de `clientes`, con su id adentro
 */
export const unirContactos = (usuarios = [], fichas = []) => {
  const lista = [
    ...(Array.isArray(usuarios) ? usuarios : []).map(deCuenta),
    ...(Array.isArray(fichas) ? fichas : []).map(deFicha),
  ];

  return lista.sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
  );
};

/*
  Un pedido es de un contacto si coincide el uid —cuentas— o el clienteId
  —fichas—. Son dos campos y no uno porque una ficha no tiene uid: buscar
  solo por uid dejaría los pedidos cargados a mano sin dueño, y el panel
  diría que ese cliente nunca compró.
*/
const esDe = (pedido, contacto) => {
  if (contacto.uid) return pedido?.buyer?.uid === contacto.uid;
  if (contacto.clienteId) return pedido?.buyer?.clienteId === contacto.clienteId;
  return false;
};

/**
 * Agrega a cada contacto cuántos pedidos tiene y cuándo fue el último.
 *
 * El último es lo que se mira para saber a quién hay que llamar.
 */
export const conPedidos = (contactos = [], pedidos = []) => {
  const todos = Array.isArray(pedidos) ? pedidos : [];

  return contactos.map((contacto) => {
    const suyos = todos.filter((p) => esDe(p, contacto));
    const fechas = suyos.map((p) => p?.date).filter(Boolean).sort();

    return {
      ...contacto,
      pedidos: suyos.length,
      ultimo: fechas.length > 0 ? fechas[fechas.length - 1] : null,
    };
  });
};
