import { conRecargo, margenValidoParaPublicar } from "@/constants/recargo";

/*
  Volver a publicar todos los precios con un margen nuevo.

  Antes el margen se aplicaba en el navegador de cada visitante, así que
  cambiarlo cambiaba los precios al instante. Ahora el precio publicado está
  calculado de antemano —tiene que estarlo, o el margen viajaría al cliente
  y con el precio final a la vista revelaría el costo—, así que cambiar el
  porcentaje es recorrer el catálogo y volver a escribirlo.

  Esta función solo arma la lista de lo que habría que escribir. Quien la
  llama decide si lo escribe y cómo: así la pantalla puede mostrar primero
  qué va a pasar, que sobre treinta y un precios no es un detalle.
*/

/*
  Los precios de un producto, en una lista plana y comparable.

  Es para saber si el producto YA está al día. Sin eso, cambiar el
  porcentaje reescribía el catálogo entero aunque no cambiara nada: una
  escritura de Firestore regalada por producto, y un botón que no podía
  distinguir "no hay nada que hacer" de "hay treinta y uno desalineados".

  SOLO ENTRAN LAS FORMAS DE VENTA CON PRECIO. Las vacías viajan en `null`
  —así se borra una, porque Firestore hace merge profundo de los mapas y una
  clave ausente resucitaría la anterior—, y el documento de costo no las
  tiene. Contándolas, un producto idéntico figuraba como desfasado, y
  apretar el botón no lo arreglaba: la escritura también va con merge, así
  que los null se quedaban y el producto volvía a figurar para siempre.

  Lo que se compara es el PRECIO, no la forma del documento.
*/
const conPrecio = (valor) => typeof valor?.precio === "number";

const huellaDePrecios = (datos) => {
  const salida = [];

  for (const [clave, valor] of Object.entries(datos?.presentaciones ?? {})) {
    if (conPrecio(valor)) salida.push(`${clave}:${valor.precio}`);
  }

  for (const m of Array.isArray(datos?.modelos) ? datos.modelos : []) {
    for (const [clave, valor] of Object.entries(m?.presentaciones ?? {})) {
      if (conPrecio(valor)) salida.push(`${m?.id}.${clave}:${valor.precio}`);
    }
  }

  return salida.sort().join("|");
};

/**
 * @param {Map} costos los documentos de la colección `costos`
 * @param {Array} publicados el catálogo como está hoy
 * @param {number} margen el porcentaje nuevo
 * @returns {Array<{codigo, antes, ahora, presentaciones, modelos}>} un
 *   renglón por producto cuyo precio publicado NO es el que corresponde
 */
export const recalculoDe = (costos, publicados = [], margen = 0) => {
  /*
    Con margen cero no hay nada que ofrecer: republicar con cero pondría
    el costo del negocio en todo el catálogo. Devolver vacío apaga el
    botón, que es lo que tiene que pasar cuando no hay margen con el que
    publicar.
  */
  if (!margenValidoParaPublicar(margen)) return [];

  const cambios = [];

  for (const producto of publicados) {
    const costo = costos?.get?.(producto.codigo);
    if (!costo) continue;

    const conMargen = conRecargo(
      {
        presentaciones: costo.presentaciones ?? null,
        modelos: Array.isArray(costo.modelos) ? costo.modelos : undefined,
      },
      margen,
    );

    /*
      Se compara el precio publicado contra el que corresponde, y NO el
      porcentaje viejo contra el nuevo.

      Es lo que detecta un producto que quedó publicando su costo —guardado
      desde un panel viejo, por ejemplo—: ahí el porcentaje guardado no
      cambió, así que mirar el porcentaje no lo encuentra nunca, y el botón
      quedaba apagado justo cuando más hacía falta.
    */
    if (huellaDePrecios(producto) === huellaDePrecios(conMargen)) continue;

    const antes = producto.presentaciones?.unitario?.precio ?? null;
    const ahora = conMargen.presentaciones?.unitario?.precio ?? null;

    cambios.push({
      codigo: producto.codigo,
      nombre: producto.nombre ?? "",
      antes,
      ahora,
      presentaciones: conMargen.presentaciones ?? null,
      ...(Array.isArray(conMargen.modelos)
        ? { modelos: conMargen.modelos }
        : {}),
    });
  }

  return cambios;
};

/**
 * Los productos que todavía no tienen costo guardado.
 *
 * No se pueden recalcular: no hay de dónde sacar el precio. Quedarían con
 * el precio viejo mientras el resto cambia, y eso hay que decirlo en vez de
 * dejarlo pasar en silencio.
 */
export const sinCosto = (costos, publicados = []) =>
  publicados.filter((p) => !costos?.get?.(p.codigo)).map((p) => p.codigo);
