import { precioDe } from "@/constants/unidades";
import { aplicarDescuento } from "@/constants/descuento";

/*
  Lo que el panel necesita para cotizar un presupuesto.

  EL PRECIO ES EL DE HOY, no el del día del pedido. Ese es el flujo real:
  entra un presupuesto, se actualiza la lista del proveedor, y recién después
  se contacta. Un precio congelado del día del pedido sería justo el que ya
  no vale, que es la razón por la que el pedido entró sin precios.

  El precio que se usa es el PUBLICADO, que ya es el final: desde que el
  costo vive en su propia colección, lo que guarda el producto es lo que
  paga el cliente. Antes había que aplicarle el margen acá.
*/

/** Un pedido que entró con el modo presupuesto prendido. */
export const esPresupuesto = (pedido) => pedido?.presupuesto === true;

const porCodigo = (productos = []) =>
  new Map(productos.map((p) => [p.codigo, p]));

/**
 * El precio actual de un renglón, con el recargo.
 * @returns {number|null} null si el producto ya no está, o si esa forma de
 *   venta dejó de tener precio
 */
export const precioDeHoy = (item, productos) => {
  const producto = Array.isArray(productos)
    ? porCodigo(productos).get(item?.codigo)
    : productos?.get(item?.codigo);

  if (!producto) return null;

  return precioDe(producto, item?.unidad, item?.modelo ?? null);
};

/**
 * Lo que se cotiza por un renglón: el precio escrito a mano si lo tiene, y
 * si no el del catálogo de hoy.
 *
 * El escrito a mano gana porque es lo que se le dijo al cliente. Pasa con
 * los pedidos cargados a mano, que se cotizan renglón por renglón en la
 * pantalla de gestionar: recalcularlos con el catálogo cambiaría el
 * presupuesto que ya se mandó.
 *
 * Un presupuesto que entró de verdad no tiene precio en el renglón, así que
 * para ese caso sigue valiendo el de hoy, que es el punto de todo esto.
 *
 * El cero cuenta como precio escrito: puede ser un regalo.
 */
export const precioCotizado = (item, productos) =>
  typeof item?.precioUnidad === "number"
    ? item.precioUnidad
    : precioDeHoy(item, productos);

/**
 * El total estimado con los precios de hoy.
 *
 * `completo` en false significa que algún renglón no se pudo cotizar. El
 * total igual viaja, porque sirve de piso, pero quien lo lea tiene que saber
 * que le falta algo: un total que deja afuera un renglón en silencio cotiza
 * de menos sin que nadie se entere.
 *
 * @returns {{total: number|null, completo: boolean}}
 */
export const estimadoDeHoy = (pedido, productos) => {
  const items = pedido?.items ?? [];
  if (items.length === 0) return { total: null, completo: true };

  const mapa = Array.isArray(productos) ? porCodigo(productos) : productos;

  let total = 0;
  let completo = true;

  for (const item of items) {
    const precio = precioCotizado(item, mapa);
    if (precio === null) {
      completo = false;
      continue;
    }
    total += precio * (item.cantidad ?? 0);
  }

  /*
    El descuento es del presupuesto entero y no de un renglón: es lo que se
    cede para cerrar la venta, decidido con una persona. Se aplica acá,
    sobre el total, igual que en la cuenta del panel.
  */
  return { total: aplicarDescuento(total, pedido?.descuento) ?? total, completo };
};
