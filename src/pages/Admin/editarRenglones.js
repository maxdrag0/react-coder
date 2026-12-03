import { unidadesDisponibles, precioDe } from "@/constants/unidades";
import { modelosDe, modeloPorId } from "@/constants/modelos";

/*
  Editar los renglones de un pedido que ya entró.

  Funciones puras sobre el array: devuelven uno nuevo y no tocan el
  original, así la pantalla puede comparar y saber si hay cambios sin
  guardar. Sin eso, el botón de guardar no puede saber si tiene algo que
  hacer y hay que escribir en Firestore por las dudas.

  El renglón editado conserva la forma que ya tenía el pedido —codigo,
  nombre, unidad, modelo, cantidad, precioUnidad, subtotal— porque es la que
  lee el panel, el Excel, el mensaje de WhatsApp y "Mis pedidos" del
  cliente.
*/

const conSubtotal = (item) => ({
  ...item,
  subtotal: (item.precioUnidad ?? 0) * (item.cantidad ?? 0),
});

const reemplazar = (items, indice, cambios) =>
  items.map((item, i) =>
    i === indice ? conSubtotal({ ...item, ...cambios }) : item,
  );

/** La forma de venta del renglón si el producto la tiene; si no, la primera. */
const unidadPara = (producto, modeloId, preferida) => {
  const disponibles = unidadesDisponibles(producto, modeloId);
  if (disponibles.some((u) => u.clave === preferida)) return preferida;
  return disponibles[0]?.clave ?? preferida;
};

/*
  El precio PUBLICADO de hoy: es lo que se cobraria si ese producto se
  vendiera ahora. Al cambiar o agregar un renglon no hay un precio anterior
  que respetar, asi que se arranca del actual y despues se puede pisar a
  mano.

  El catalogo que llega aca es el publicado, y su precio YA tiene el margen
  adentro. Antes esta funcion le sumaba el recargo porque el catalogo traia
  el costo; ahora sumarlo seria cobrarlo dos veces.
*/
const precioDeHoy = (producto, unidad, modeloId) => {
  const precio = precioDe(producto, unidad, modeloId ?? null);
  return precio === null ? 0 : precio;
};

const renglonDeProducto = (producto, modeloId, unidadPreferida) => {
  const modelos = modelosDe(producto);
  const id = modeloId ?? (modelos.length > 0 ? modelos[0].id : null);
  const modelo = modeloPorId(producto, id);
  const unidad = unidadPara(producto, id, unidadPreferida);

  return {
    codigo: producto.codigo,
    nombre: producto.nombre ?? producto.name ?? "",
    unidad,
    modelo: modelo?.id ?? null,
    modeloEtiqueta: modelo?.etiqueta ?? null,
    precioUnidad: precioDeHoy(producto, unidad, id),
  };
};

/*
  Mientras se escribe se acepta el vacio y el cero.

  Corregir a 1 en cada tecla hace imposible escribir: borrás el 2, el campo
  se pone en 1 solo, escribis 3 y queda 13. La correccion va al salir del
  campo, con normalizarCantidad.
*/
export const cambiarCantidad = (items, indice, cantidad) => {
  if (cantidad === "" || cantidad === null || cantidad === undefined) {
    return reemplazar(items, indice, { cantidad: "" });
  }

  const n = Math.floor(Number(cantidad));
  if (!Number.isFinite(n) || n < 0) return items.map((i) => ({ ...i }));

  return reemplazar(items, indice, { cantidad: n });
};

/** Al salir del campo: vacio o cero vuelven a uno. */
export const normalizarCantidad = (items, indice) => {
  const n = Number(items[indice]?.cantidad);
  return reemplazar(items, indice, {
    cantidad: Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1,
  });
};

/**
 * El precio escrito a mano. Acepta el cero —puede ser un regalo— pero no un
 * negativo ni algo que no sea número: eso deja el precio como estaba.
 */
export const cambiarPrecio = (items, indice, precio) => {
  const n = Number(precio);
  if (!Number.isFinite(n) || n < 0) return items.map((i) => ({ ...i }));
  return reemplazar(items, indice, { precioUnidad: n });
};

/** Cambia el producto del renglón, manteniendo la cantidad. */
export const cambiarProducto = (items, indice, producto, modeloId) =>
  reemplazar(
    items,
    indice,
    renglonDeProducto(producto, modeloId, items[indice]?.unidad),
  );

/** Suma un renglón nuevo, con cantidad uno. */
export const agregarRenglon = (items, producto, modeloId) => [
  ...items.map((i) => ({ ...i })),
  conSubtotal({
    ...renglonDeProducto(producto, modeloId, "unitario"),
    cantidad: 1,
  }),
];

/**
 * Saca un renglón. También el último.
 *
 * Antes el último se protegía, con el argumento de que un pedido sin
 * productos no es un pedido. Eso dejó de valer cuando los pedidos se
 * empezaron a cargar a mano: nacen VACÍOS y se arman renglón por renglón,
 * así que cero productos es un estado intermedio normal.
 *
 * Y mientras tanto rompía lo obvio: si el primer producto que cargaste es
 * el equivocado, no lo podías corregir sin agregar otro primero.
 *
 * Lo que de verdad no puede pasar —confirmar un pedido vacío o mandar un
 * presupuesto en blanco— lo cuidan `confirmarPresupuesto` y el botón de
 * exportar, que es donde corresponde.
 */
export const quitarRenglon = (items, indice) =>
  items.filter((_, i) => i !== indice);

export const totalDe = (items = []) =>
  items.reduce((acc, i) => acc + (i.subtotal ?? 0), 0);
