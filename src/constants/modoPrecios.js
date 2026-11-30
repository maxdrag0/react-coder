/*
  El modo presupuesto.

  Fuera de temporada no hay precios fijos: el catálogo se sigue mirando, la
  gente sigue armando su pedido, pero no ve ningún importe y lo que manda es
  una solicitud de presupuesto. Max actualiza la lista y después contacta.

  Es UN booleano para todo el catálogo, guardado al lado del recargo en
  `config/precios`. No toca los precios: siguen cargados y el panel los ve.

  Dos reglas que se repiten en los dos lados —la tienda y el servidor— y por
  eso viven acá:

  1. Por defecto HAY precios. El modo presupuesto es la excepción, y una
     tienda que nunca tocó el interruptor tiene que mostrar sus precios.
  2. Solo el booleano `true` lo prende. Un "true" de texto que entre por
     cualquier camino no alcanza: prendería el modo sin que nadie lo pida.
*/

export const SIN_PRECIOS_POR_DEFECTO = false;

/** @returns {boolean} si el valor guardado prende el modo presupuesto */
export const sinPreciosValido = (valor) => valor === true;
