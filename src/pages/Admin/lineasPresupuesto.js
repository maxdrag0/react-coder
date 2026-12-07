import { nombreDeItem } from "@/constants/renglon";
import { UNIDADES } from "@/constants/unidades";
import { descuentoValido, aplicarDescuento } from "@/constants/descuento";

/*
  UN SOLO LUGAR DONDE SE ARMA EL PRESUPUESTO.

  El mismo documento sale en tres formas —el Excel, la hoja imprimible y el
  PDF que se manda por WhatsApp— y las tres tienen que decir exactamente lo
  mismo. Con la cuenta repetida en cada una, alcanza con tocar una para que
  el cliente reciba dos totales distintos del mismo pedido.

  Acá se arman los renglones y los totales. Cada formato se ocupa nada más
  de dibujarlos, que es lo único en lo que se diferencian.

  NO ENTRA EL COSTO NI EL MARGEN: de acá salen los tres papeles que van
  hacia afuera.
*/

/*
  El nombre con lo que distingue al renglón: el modelo y la forma de venta.
  Se usa la etiqueta y no la clave —"Display" y no "display"—, que es el
  nombre del campo y no cómo se vende.
*/
const nombreCompleto = (item) => {
  const unidad =
    UNIDADES.find((u) => u.clave === item?.unidad)?.etiqueta ?? null;
  const extras = [item?.modeloEtiqueta, unidad].filter(Boolean);
  const detalle = extras.length > 0 ? ` (${extras.join(", ")})` : "";
  return `${nombreDeItem(item)}${detalle}`;
};

/**
 * @param {Array} items los renglones como están en pantalla
 * @param {number} descuento el porcentaje acordado, o 0
 * @returns {{
 *   lineas: Array<{nombre: string, precio: number|null, cantidad: number,
 *     subtotal: number|null}>,
 *   bruto: number, descuento: number, cedido: number, total: number,
 *   hayDescuento: boolean, faltaCotizar: boolean
 * }}
 */
export const lineasDePresupuesto = (items = [], descuento = 0) => {
  const renglones = Array.isArray(items) ? items : [];

  let bruto = 0;
  let faltaCotizar = false;

  const lineas = renglones.map((item) => {
    // El cero cuenta como precio: puede ser un regalo. Lo que falta es que
    // no haya ninguno.
    const precio =
      typeof item?.precioUnidad === "number" ? item.precioUnidad : null;
    const cantidad = Number(item?.cantidad) || 0;

    if (precio === null) {
      faltaCotizar = true;
      return { nombre: nombreCompleto(item), precio: null, cantidad, subtotal: null };
    }

    /*
      El subtotal se recalcula y no se copia del guardado: la pantalla
      edita cantidad y precio, y un presupuesto que no coincide consigo
      mismo es peor que no mandarlo.
    */
    const subtotal = precio * cantidad;
    bruto += subtotal;

    return { nombre: nombreCompleto(item), precio, cantidad, subtotal };
  });

  const pct = descuentoValido(descuento);
  const total = aplicarDescuento(bruto, pct) ?? bruto;

  return {
    lineas,
    bruto,
    descuento: pct,
    hayDescuento: pct > 0,
    // Lo cedido y no solo el porcentaje: es el número que mira el cliente.
    cedido: bruto - total,
    total,
    faltaCotizar,
  };
};
