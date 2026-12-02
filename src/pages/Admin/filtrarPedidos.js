import {
  ESTADOS_PEDIDO,
  estadoDePedido,
  estaAbierto,
} from "@/constants/estadoPedido";

/*
  Filtro de la pestana de pedidos. Vive aparte del componente porque es la
  unica logica real de esa pantalla y asi se puede probar sin renderizar.

  "abiertos" no es un estado de la base: es el atajo que el dueno va a usar
  casi siempre, que es "que me falta hacer".
*/

export const ABIERTOS = "abiertos";
export const TODOS = "todos";

/*
  PRESUPUESTOS Y PEDIDOS SE SEPARAN, y no son dos colecciones: es el mismo
  documento con el campo `presupuesto`.

  Se separan porque se atienden distinto —uno espera que lo cotices, el otro
  que lo despaches—, y mezclados en una lista sola lo que falta cotizar se
  pierde entre los pedidos ya cerrados.

  Dos documentos, en cambio, serían dos ids para la misma venta y dos
  historiales que pueden divergir: un presupuesto se CONVIERTE en pedido
  cuando se confirma, congelando sus precios.
*/
export const PRESUPUESTOS = "presupuestos";
export const PEDIDOS = "pedidos";

const textoDe = (pedido) =>
  [
    pedido.id,
    pedido.buyer?.name,
    pedido.buyer?.email,
    pedido.buyer?.telefono,
    pedido.nota,
    // Tambien los productos: alguien llama diciendo "pedi una torta" y no
    // el numero de orden.
    ...(pedido.items ?? []).map((i) => i.nombre || i.name),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const coincideEstado = (pedido, estado) => {
  if (!estado || estado === TODOS) return true;
  if (estado === ABIERTOS) return estaAbierto(pedido);
  return estadoDePedido(pedido) === estado;
};

/*
  Un pedido viejo —de antes de que existiera el modo presupuesto— no tiene
  el campo, y es un PEDIDO: los presupuestos empezaron a existir después.
*/
const esPresupuesto = (pedido) => pedido?.presupuesto === true;

const coincideTipo = (pedido, tipo) => {
  if (!tipo || tipo === TODOS) return true;
  if (tipo === PRESUPUESTOS) return esPresupuesto(pedido);
  if (tipo === PEDIDOS) return !esPresupuesto(pedido);
  return true;
};

export const filtrarPedidos = (pedidos, { estado, texto, tipo } = {}) => {
  const q = (texto ?? "").trim().toLowerCase();

  return pedidos.filter((pedido) => {
    if (!coincideTipo(pedido, tipo)) return false;
    if (!coincideEstado(pedido, estado)) return false;
    if (!q) return true;
    return textoDe(pedido).includes(q);
  });
};

/** Cuántos hay en cada estado, para mostrarlo en los chips del filtro. */
export const contarPorEstado = (pedidos) => {
  const cuenta = {
    [TODOS]: pedidos.length,
    [ABIERTOS]: 0,
    [PRESUPUESTOS]: 0,
    [PEDIDOS]: 0,
  };
  for (const e of ESTADOS_PEDIDO) cuenta[e.clave] = 0;

  for (const pedido of pedidos) {
    cuenta[estadoDePedido(pedido)]++;
    if (estaAbierto(pedido)) cuenta[ABIERTOS]++;
    if (esPresupuesto(pedido)) cuenta[PRESUPUESTOS]++;
    else cuenta[PEDIDOS]++;
  }

  return cuenta;
};
