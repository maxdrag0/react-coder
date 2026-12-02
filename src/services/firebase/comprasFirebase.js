import {
  collection,
  getDocs,
  getDoc,
  query,
  orderBy,
  where,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../../utils/firebase";

/*
  LOS PEDIDOS DE UN CLIENTE los crea api/orden.js con el Admin SDK, y las
  reglas no dejan que el navegador los cree: es lo que impide que alguien
  mande un pedido con el total que quiera.

  EL PEDIDO QUE CARGA EL ADMIN A MANO es otra cosa. Las reglas lo permiten
  —`create: if isAdmin()`— y no le dan ningun poder nuevo: con `update` ya
  podia escribir cualquier total sobre cualquier pedido. Para eso esta
  `crearPedidoManual`, que es el unico camino de creacion desde el panel.
*/

export const obtenerTodasLasCompras = async () => {
  try {
    const q = query(collection(db, "compras"), orderBy("date", "desc"));
    const querySnapshot = await getDocs(q);
    const compras = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    return compras;
  } catch (error) {
    console.error("Error al obtener las compras:", error);
    return [];
  }
};

/**
 * Estado y nota de un pedido, desde el panel.
 *
 * `merge` no hace falta: updateDoc solo toca los campos que recibe, asi que
 * el pedido (buyer, items, total, date) queda intacto. Eso importa: un
 * pedido es un registro de lo que se acordo y no se reescribe.
 */
/**
 * Un pedido por su id, para la pantalla de gestionarlo.
 *
 * Va por id y no filtrando la lista entera: esa pantalla se abre con el
 * pedido en la URL, asi que recargarla o compartir el link tiene que
 * funcionar sin pasar por el listado.
 *
 * @returns {Promise<object|null>} null si no existe
 */
export const obtenerCompraPorId = async (id) => {
  try {
    const snap = await getDoc(doc(db, "compras", id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (error) {
    console.error("Error al leer la compra:", error);
    throw error;
  }
};

/**
 * Crea el pedido que el admin carga a mano.
 *
 * El id lo elige quien llama —`idDePedidoManual`— y NO lo genera Firestore:
 * un id con prefijo se reconoce en la tabla, y tenerlo antes de escribir es
 * lo que permite navegar a la pantalla de gestionar sin volver a consultar.
 *
 * `setDoc` sin merge: es un documento nuevo. Un merge escondería el caso de
 * un id repetido en vez de pisarlo, que es peor.
 */
export const crearPedidoManual = async (id, pedido) => {
  try {
    await setDoc(doc(db, "compras", id), pedido);
    return id;
  } catch (error) {
    console.error("Error al crear el pedido a mano:", error);
    throw error;
  }
};

/**
 * Borra un pedido. Irreversible y sin papelera.
 *
 * Existe porque CANCELAR y BORRAR no son lo mismo: cancelado es una venta
 * que no se concreto y hay que poder mirarla despues —cuantas se caen, de
 * quien—, y borrado es un pedido que nunca tendria que haber existido, una
 * prueba o un duplicado. Quien llama confirma antes.
 */
export const eliminarCompra = async (id) => {
  try {
    await deleteDoc(doc(db, "compras", id));
  } catch (error) {
    console.error("Error al eliminar la compra:", error);
    throw error;
  }
};

export const actualizarCompra = async (id, campos) => {
  try {
    await updateDoc(doc(db, "compras", id), campos);
  } catch (error) {
    console.error("Error al actualizar la compra:", error);
    throw error;
  }
};

/**
 * Los pedidos de un comprador.
 *
 * Sin `orderBy` a proposito: combinarlo con el `where` exigiria un indice
 * compuesto en Firestore, y la consulta fallaria en produccion hasta
 * crearlo a mano en la consola. Un comprador tiene pocos pedidos, asi que
 * ordenarlos aca no cuesta nada.
 *
 * Las reglas ya permiten esta lectura: `compras` deja leer al dueno del
 * pedido y al admin.
 */
export const obtenerComprasDeUsuario = async (uid) => {
  if (!uid) return [];

  try {
    const q = query(collection(db, "compras"), where("buyer.uid", "==", uid));
    const snap = await getDocs(q);

    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  } catch (error) {
    console.error("Error al obtener los pedidos del usuario:", error);
    return [];
  }
};
