import { conRecargo } from "@/constants/recargo";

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

/**
 * @param {Map} costos los documentos de la colección `costos`
 * @param {Array} publicados el catálogo como está hoy
 * @param {number} margen el porcentaje nuevo
 * @returns {Array<{codigo, antes, ahora, presentaciones, modelos}>} un
 *   renglón por producto que CAMBIA de precio
 */
export const recalculoDe = (costos, publicados = [], margen = 0) => {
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
