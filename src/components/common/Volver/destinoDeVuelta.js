/*
  A dónde vuelve el botón "atrás" del detalle de producto.

  NO usa history.back(): a un producto se llega también por un link que
  alguien mandó por WhatsApp, y ahí "atrás" se va de la tienda. En su lugar
  la card le pasa al detalle de dónde viene, con los filtros puestos —que
  viven en la URL—, y sin eso el botón cae en el catálogo completo.

  Ese dato viaja en el `state` de la navegación, que es memoria del
  navegador y cualquiera puede armar: se acepta como ruta interna o no se
  usa. Una URL absoluta o protocolo-relativa convertiría el botón en un
  salto a otro dominio.
*/

export const CATALOGO = "/products";

const esRutaInterna = (v) =>
  typeof v === "string" &&
  v.startsWith("/") &&
  // "//otro.com" es protocolo-relativa: el navegador la trata como externa.
  !v.startsWith("//");

/**
 * @param {object|null|undefined} state el `state` de la ubicación actual
 * @returns {{url: string, etiqueta: string}}
 */
export const destinoDeVuelta = (state) => {
  const guardado = state?.volverA;

  if (!esRutaInterna(guardado)) {
    return { url: CATALOGO, etiqueta: "Ver el catálogo" };
  }

  if (guardado === "/" || guardado.startsWith("/?")) {
    return { url: guardado, etiqueta: "Volver al inicio" };
  }

  if (guardado.startsWith(CATALOGO)) {
    return { url: guardado, etiqueta: "Volver al catálogo" };
  }

  return { url: guardado, etiqueta: "Volver" };
};
