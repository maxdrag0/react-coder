/*
  El descuento de un presupuesto.

  Los precios de la página ya tienen el margen adentro; esto es lo que se
  cede para cerrar una venta. Va por PRESUPUESTO y no por producto: es un
  porcentaje sobre el total, decidido en el momento con una persona, y no un
  precio nuevo para todos.

  Por eso vive en el pedido y nunca en el catálogo.

  CERO ES "SIN DESCUENTO", y es lo mismo que no haber puesto nada: el
  documento que recibe el cliente no menciona un descuento del cero por
  ciento, porque no hay ninguno.
*/

export const SIN_DESCUENTO = 0;

const TECHO = 100;

/**
 * Normaliza lo que venga del formulario o de la base.
 *
 * Cae en cero ante cualquier cosa rara, igual que el margen: un descuento
 * inventado cobra de MENOS, y eso no se nota hasta cerrar la caja.
 *
 * Entero: no hay medio punto de descuento en una conversación por WhatsApp.
 */
export const descuentoValido = (valor) => {
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return SIN_DESCUENTO;
  return Math.min(Math.round(n), TECHO);
};

/** Si corresponde mostrarlo. Es lo que decide si el documento lo menciona. */
export const hayDescuento = (valor) => descuentoValido(valor) > SIN_DESCUENTO;

/**
 * El total con el descuento puesto.
 *
 * Redondea al peso: no se factura con centavos. Y un total nulo sigue
 * siendo nulo —null es "todavía no se cotizó"—, porque devolver cero ahí
 * diría que el presupuesto es gratis.
 *
 * @returns {number|null}
 */
export const aplicarDescuento = (total, valor) => {
  if (typeof total !== "number" || !Number.isFinite(total)) return null;

  const pct = descuentoValido(valor);
  if (pct === SIN_DESCUENTO) return total;

  return Math.round(total * (1 - pct / 100));
};
