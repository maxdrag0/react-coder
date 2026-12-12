import { CONFIRMADO } from "@/constants/estadoPedido";
import {
  descuentoValido,
  topeValido,
  aplicarDescuento,
} from "@/constants/descuento";
import { precioCotizado } from "./presupuesto";
import { nombreDeItem } from "@/constants/renglon";

/*
  DE PRESUPUESTO A PEDIDO: UN SOLO DOCUMENTO, NO DOS.

  La otra forma era crear un pedido nuevo al confirmar y dejar el
  presupuesto quieto. Se descartó: serían dos ids para la misma venta, dos
  historiales que pueden divergir, y en "Mis pedidos" del cliente
  aparecerían los dos. El día que pida un cambio habría que adivinar cuál de
  los dos vale.

  Lo que de verdad cambia al confirmar es otra cosa, y es lo que hace este
  módulo: un presupuesto FLOTA con los precios de hoy —ese es el punto, se
  cotiza recién al contactar— y un pedido tiene un precio ACORDADO que no se
  mueve solo. Confirmar es congelar ese precio en cada renglón.

  Separar presupuestos de pedidos en la pantalla es, entonces, un filtro
  sobre el mismo campo que ya existe (`presupuesto`), y no dos colecciones.
*/

/**
 * Los renglones que no se pueden cotizar: no tienen precio escrito y su
 * producto ya no está en el catálogo.
 *
 * Confirmar uno de esos lo congelaría en cero, o sea un producto regalado,
 * escrito y acordado. Mejor no confirmar y decir cuál es.
 *
 * @returns {Array<string>} los nombres, para poder nombrarlos en pantalla
 */
export const loQueFaltaCotizar = (items = [], productos = []) =>
  items
    .filter((item) => precioCotizado(item, productos) === null)
    .map((item) => nombreDeItem(item) || item?.codigo || "un producto");

/**
 * El pedido que resulta de confirmar un presupuesto.
 *
 * Devuelve los campos a escribir, no escribe nada: la pantalla decide
 * cuándo, y así la cuenta se prueba sin tocar la base.
 *
 * @param {Array} items los renglones como están en pantalla
 * @param {Array} productos el catálogo publicado, para cotizar lo que no
 *   tenga precio escrito
 * @param {number} descuento el porcentaje acordado, o 0
 * @param {number} [tope] el maximo a ceder en pesos; vacio es sin limite
 * @param {Date} cuando
 * @throws si falta cotizar algún renglón, o si no hay renglones
 */
export const confirmarPresupuesto = (
  items = [],
  productos = [],
  descuento = 0,
  tope = 0,
  cuando = new Date(),
) => {
  if (items.length === 0) {
    throw new Error("Un pedido sin productos no se puede confirmar.");
  }

  const faltan = loQueFaltaCotizar(items, productos);
  if (faltan.length > 0) {
    throw new Error(`Falta cotizar: ${faltan.join(", ")}.`);
  }

  /*
    El precio escrito a mano gana sobre el del catálogo: es lo que se le
    dijo al cliente.
  */
  const congelados = items.map((item) => {
    const precio = precioCotizado(item, productos);
    return {
      ...item,
      precioUnidad: precio,
      subtotal: precio * (item.cantidad ?? 0),
    };
  });

  const bruto = congelados.reduce((suma, i) => suma + (i.subtotal ?? 0), 0);
  const pct = descuentoValido(descuento);

  return {
    items: congelados,
    /*
      El total es el DESCONTADO: es lo que la persona va a pagar. El
      descuento no se reparte entre los renglones —ensuciaría los precios
      unitarios con números que no son los de la lista, y el día que
      pregunte "cuánto sale uno" no habría qué contestarle—, así que queda
      guardado aparte.
    */
    total: aplicarDescuento(bruto, pct, tope) ?? bruto,
    descuento: pct,
    // El tope queda guardado para que reabrir el pedido muestre la misma
    // cuenta: sin el, el porcentaje solo daria un total distinto.
    topeDescuento: topeValido(tope),
    presupuesto: false,
    // El estado que existe justamente para esto, entre contactado y pagado.
    estado: CONFIRMADO,
    confirmadoEn: cuando.toISOString(),
  };
};
