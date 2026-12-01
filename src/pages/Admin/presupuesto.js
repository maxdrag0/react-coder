import { precioDe } from "@/constants/unidades";
import { precioConRecargo } from "@/constants/recargo";

/*
  Lo que el panel necesita para cotizar un presupuesto.

  EL PRECIO ES EL DE HOY, no el del día del pedido. Ese es el flujo real:
  entra un presupuesto, se actualiza la lista del proveedor, y recién después
  se contacta. Un precio congelado del día del pedido sería justo el que ya
  no vale, que es la razón por la que el pedido entró sin precios.

  Y con el recargo aplicado, porque es lo que se cobra: el catálogo guarda lo
  que dice la lista del proveedor y el margen vive aparte.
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
export const precioDeHoy = (item, productos, recargo = 0) => {
  const producto = Array.isArray(productos)
    ? porCodigo(productos).get(item?.codigo)
    : productos?.get(item?.codigo);

  if (!producto) return null;

  const lista = precioDe(producto, item?.unidad, item?.modelo ?? null);
  return lista === null ? null : precioConRecargo(lista, recargo);
};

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
export const estimadoDeHoy = (pedido, productos, recargo = 0) => {
  const items = pedido?.items ?? [];
  if (items.length === 0) return { total: null, completo: true };

  const mapa = Array.isArray(productos) ? porCodigo(productos) : productos;

  let total = 0;
  let completo = true;

  for (const item of items) {
    const precio = precioDeHoy(item, mapa, recargo);
    if (precio === null) {
      completo = false;
      continue;
    }
    total += precio * (item.cantidad ?? 0);
  }

  return { total, completo };
};
