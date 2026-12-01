import { precioDe } from "@/constants/unidades";
import { precioConRecargo } from "@/constants/recargo";

/*
  La cuenta de un pedido: qué costó contra qué se cobra, y la diferencia.

  EL COSTO es el precio de lista del catálogo —lo que carga el proveedor— y
  NO se guarda en el pedido. Es dato interno y cambia con cada lista nueva,
  así que se lee del catálogo cada vez. Guardarlo seria congelar un número
  que ya no sirve para saber cuánto se gana hoy.

  LA PÁGINA es lo que paga el cliente. Si el renglón lo trae, ese manda: es
  lo que se le dijo. Si no lo trae —un presupuesto entró sin precios— se
  calcula con el precio de hoy más el recargo.
*/

const mapaDe = (productos) =>
  Array.isArray(productos)
    ? new Map(productos.map((p) => [p.codigo, p]))
    : (productos ?? new Map());

const listaDe = (item, mapa) => {
  const producto = mapa.get(item?.codigo);
  if (!producto) return null;
  return precioDe(producto, item?.unidad, item?.modelo ?? null);
};

/** El precio de lista de hoy. @returns {number|null} */
export const costoDe = (item, productos) => listaDe(item, mapaDe(productos));

/** Lo que paga el cliente por unidad. @returns {number|null} */
export const paginaDe = (item, productos, recargo = 0) => {
  if (typeof item?.precioUnidad === "number") return item.precioUnidad;

  const lista = listaDe(item, mapaDe(productos));
  return lista === null ? null : precioConRecargo(lista, recargo);
};

/**
 * Los totales del pedido.
 *
 * `completo` en false significa que algún renglón no se pudo costear: el
 * producto ya no está en el catálogo. La diferencia igual se muestra, pero
 * calculada sobre un costo incompleto miente a favor, así que quien la lea
 * tiene que saberlo.
 *
 * @returns {{costo: number, pagina: number, diferencia: number,
 *   porcentaje: number|null, completo: boolean}}
 */
export const cuentaDe = (pedido, productos, recargo = 0) => {
  const mapa = mapaDe(productos);
  let costo = 0;
  let pagina = 0;
  let completo = true;

  for (const item of pedido?.items ?? []) {
    const cantidad = item?.cantidad ?? 0;
    const unitario = listaDe(item, mapa);
    const venta = paginaDe(item, mapa, recargo);

    if (unitario === null || venta === null) completo = false;

    costo += (unitario ?? 0) * cantidad;
    pagina += (venta ?? 0) * cantidad;
  }

  const diferencia = pagina - costo;

  return {
    costo,
    pagina,
    diferencia,
    // Sin costo no hay porcentaje: dividir por cero da infinito, y "infinito
    // por ciento de ganancia" no es un dato.
    porcentaje: costo > 0 ? Math.round((diferencia / costo) * 100) : null,
    completo,
  };
};
