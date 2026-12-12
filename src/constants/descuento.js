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

/*
  EL TOPE: cuánto se puede ceder como máximo, en pesos.

  Nace de una promoción concreta: "10% en la primera compra, hasta
  $20.000". Sin tope, un pedido de $500.000 se lleva $50.000 cedidos, que
  es tres veces lo prometido.

  ES OPCIONAL, y vacío significa SIN LÍMITE: el descuento común de una
  negociación no tiene techo, y obligar a poner uno haría escribir un
  número inventado en cada presupuesto.
*/
export const SIN_TOPE = 0;

/**
 * Normaliza el tope. Cualquier cosa rara cae en SIN_TOPE —nunca en un
 * número inventado—, igual que el porcentaje.
 *
 * Un tope de cero no existe: sería "descontar hasta nada", que es lo
 * mismo que no poner descuento, y para eso está dejar el campo vacío.
 */
export const topeValido = (valor) => {
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return SIN_TOPE;
  return Math.round(n);
};

/**
 * Cuánto se cede de verdad: el porcentaje, o el tope si el porcentaje lo
 * pasa.
 *
 * Es el número que mira el cliente, así que es el que manda: el total y
 * lo que dice el documento salen los dos de acá.
 *
 * @returns {number} cero ante cualquier dato que no sirva
 */
export const cedidoDe = (total, valor, tope) => {
  if (typeof total !== "number" || !Number.isFinite(total)) return 0;

  const pct = descuentoValido(valor);
  if (pct === SIN_DESCUENTO) return 0;

  const porPorcentaje = total * (pct / 100);
  const limite = topeValido(tope);

  return Math.round(
    limite === SIN_TOPE ? porPorcentaje : Math.min(porPorcentaje, limite),
  );
};

/**
 * Si lo que manda es el TOPE y no el porcentaje.
 *
 * Decide si el documento dice "Descuento 50%" —que sería mentira— o
 * "Descuento 50% (tope $30.000)".
 */
export const topeMuerde = (total, valor, tope) => {
  const limite = topeValido(tope);
  if (limite === SIN_TOPE) return false;
  if (typeof total !== "number" || !Number.isFinite(total)) return false;

  const pct = descuentoValido(valor);
  if (pct === SIN_DESCUENTO) return false;

  return total * (pct / 100) > limite;
};

/**
 * El total con el descuento puesto.
 *
 * Redondea al peso: no se factura con centavos. Y un total nulo sigue
 * siendo nulo —null es "todavía no se cotizó"—, porque devolver cero ahí
 * diría que el presupuesto es gratis.
 *
 * @param {number} total
 * @param {number} valor el porcentaje acordado
 * @param {number} [tope] el máximo a ceder en pesos; vacío es sin límite
 * @returns {number|null}
 */
export const aplicarDescuento = (total, valor, tope) => {
  if (typeof total !== "number" || !Number.isFinite(total)) return null;
  return total - cedidoDe(total, valor, tope);
};
