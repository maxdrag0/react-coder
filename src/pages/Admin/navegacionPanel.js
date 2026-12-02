/*
  Por dónde se mueve el panel.

  La pestaña vivía en el estado del componente, así que cada vez que el panel
  se montaba arrancaba en Productos: salir a gestionar un pedido y volver te
  dejaba en Productos y no en Pedidos. Con cinco pedidos para revisar, son
  cinco veces que hay que buscar la pestaña otra vez.

  Ahora está en la URL, y eso arregla tres cosas de una: volver sabe adónde,
  el botón del navegador funciona, y un link a una pestaña se puede guardar.
*/

export const PESTANA_POR_DEFECTO = "productos";

// Las que existen. Una pestaña inventada en la URL dejaba el panel en
// blanco —ninguna sección coincidía— sin menú ni aviso.
const VALIDAS = new Set([
  "productos",
  "pedidos",
  "clientes",
  "mensajes",
  "precios",
  "lista",
]);

/** @param {URLSearchParams} params */
export const pestanaDeLaUrl = (params) => {
  const tab = params?.get?.("tab");
  return VALIDAS.has(tab) ? tab : PESTANA_POR_DEFECTO;
};

/**
 * El link de una pestaña. La de entrada no lleva parámetro: `/admin` tiene
 * que seguir siendo una URL limpia.
 */
export const urlDePestana = (pestana) =>
  pestana === PESTANA_POR_DEFECTO ? "/admin" : `/admin?tab=${pestana}`;

const VOLVER_POR_DEFECTO = urlDePestana("pedidos");

/**
 * Adónde va el botón Volver de la pantalla de un pedido.
 *
 * Quien navega hasta ahí deja dicho de dónde vino —la tabla de pedidos o la
 * agenda—, así que volver cae en el mismo lugar.
 *
 * Sin eso, vuelve a Pedidos: es de donde se llega casi siempre, y
 * Productos, que era lo que pasaba, no tiene nada que ver con un pedido.
 *
 * SOLO RUTAS DEL PANEL. Ese dato viaja en el state de la navegación y lo
 * puede escribir cualquiera que arme un link: una URL absoluta ahí
 * convertiría el botón Volver en una salida a otro sitio.
 */
export const volverDesdePedido = (state) => {
  const destino = state?.volver;
  if (typeof destino !== "string") return VOLVER_POR_DEFECTO;
  if (!destino.startsWith("/admin")) return VOLVER_POR_DEFECTO;
  // "//otro-sitio.com" es una URL de protocolo relativo, no una ruta.
  if (destino.startsWith("//")) return VOLVER_POR_DEFECTO;
  return destino;
};
