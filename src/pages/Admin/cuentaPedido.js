import { precioDe } from "@/constants/unidades";
import {
  descuentoValido,
  topeValido,
  aplicarDescuento,
} from "@/constants/descuento";

/*
  La cuenta de un pedido: qué costó contra qué se cobra, y la diferencia.

  DOS CATÁLOGOS, no uno. El publicado dice lo que paga el cliente; los
  costos, lo que sale cada cosa. Viven separados porque el costo no puede
  ser público: las reglas de Firestore son por documento y no por campo, así
  que adentro del producto lo leería cualquiera.

  El costo se lee EN VIVO y no se guarda en el pedido: cambia con cada lista
  nueva del proveedor, y guardarlo sería congelar un número que ya no sirve
  para saber cuánto se gana hoy.

  La página sale del renglón cuando lo trae —es lo que se le dijo al
  cliente— y del catálogo publicado cuando no, que es el caso de un
  presupuesto.
*/

const mapaDe = (productos) =>
  Array.isArray(productos)
    ? new Map(productos.map((p) => [p.codigo, p]))
    : (productos ?? new Map());

const precioEn = (item, mapa) => {
  const producto = mapa.get(item?.codigo);
  if (!producto) return null;
  return precioDe(producto, item?.unidad, item?.modelo ?? null);
};

/**
 * Lo que sale el renglón, del catálogo de costos.
 * @param {Map|Array} costos los documentos de la colección `costos`
 * @returns {number|null} null si no hay costo guardado para ese producto
 */
export const costoDe = (item, costos) => precioEn(item, mapaDe(costos));

/**
 * Lo que paga el cliente por unidad.
 * @param {Map|Array} publicados el catálogo como lo ve la tienda
 */
export const paginaDe = (item, publicados) => {
  if (typeof item?.precioUnidad === "number") return item.precioUnidad;
  return precioEn(item, mapaDe(publicados));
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
export const cuentaDe = (pedido, publicados, costos) => {
  const mapaVenta = mapaDe(publicados);
  const mapaCosto = mapaDe(costos);

  let costo = 0;
  let pagina = 0;
  let completo = true;

  for (const item of pedido?.items ?? []) {
    const cantidad = item?.cantidad ?? 0;
    const unitario = precioEn(item, mapaCosto);
    const venta = paginaDe(item, mapaVenta);

    if (unitario === null || venta === null) completo = false;

    costo += (unitario ?? 0) * cantidad;
    pagina += (venta ?? 0) * cantidad;
  }

  /*
    EL DESCUENTO SALE DEL MARGEN, no del proveedor: baja lo que paga el
    cliente y deja el costo donde estaba. Por eso entra acá y no en el
    precio de cada renglón.

    Mostrarlo en esta cuenta es el punto: ceder un 20% para cerrar la venta
    puede dejar la diferencia en nada, y eso hay que verlo ANTES de
    prometerlo.
  */
  const descuento = descuentoValido(pedido?.descuento);
  const tope = topeValido(pedido?.topeDescuento);
  const paginaSinDescuento = pagina;
  const paginaFinal = aplicarDescuento(pagina, descuento, tope) ?? pagina;

  // No se recorta a cero: una venta a pérdida tiene que verse como lo que es.
  const diferencia = paginaFinal - costo;

  return {
    costo,
    pagina: paginaFinal,
    paginaSinDescuento,
    descuento,
    tope,
    diferencia,
    // Sin costo no hay porcentaje: dividir por cero da infinito, y "infinito
    // por ciento de ganancia" no es un dato.
    porcentaje: costo > 0 ? Math.round((diferencia / costo) * 100) : null,
    completo,
  };
};
