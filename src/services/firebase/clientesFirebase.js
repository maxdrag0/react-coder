import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "@/utils/firebase";

/*
  Las fichas de cliente: la gente que escribe por fuera de la página y no
  tiene cuenta.

  Colección aparte de `users` a propósito. `users` son CUENTAS: su id es el
  uid que pone Firebase, cada persona edita la suya y las reglas están
  escritas alrededor de eso. Una ficha no tiene cuenta detrás, la escribe
  Max, y meterla en `users` obligaría a inventarle un uid que no existe y a
  aflojar las reglas de la colección donde viven los datos de los clientes
  reales.

  Solo el admin, de los dos lados: son datos personales de terceros que nadie
  cargó en un formulario propio.
*/

const RUTA = "clientes";

const refDe = (id) => doc(db, RUTA, id);

/**
 * Todas las fichas, con su id adentro: es lo que ata la ficha con sus
 * pedidos, porque el pedido guarda `buyer.clienteId`.
 */
export const obtenerClientes = async () => {
  const snap = await getDocs(collection(db, RUTA));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
};

/**
 * Guarda una ficha. Sin id crea una nueva con id automático.
 *
 * Merge y no reemplazo: una ficha puede tener campos que esta pantalla
 * todavía no conoce, y pisarla entera los borraría.
 *
 * @returns {Promise<string>} el id de la ficha
 */
export const guardarCliente = async (id, ficha) => {
  const ref = id ? refDe(id) : doc(collection(db, RUTA));
  await setDoc(ref, ficha, { merge: true });
  return ref.id;
};

/*
  Borrar la ficha NO borra sus pedidos: cada pedido guarda el nombre y el
  teléfono adentro, así que sigue siendo legible. Lo que se pierde es el
  historial agrupado, y eso se avisa antes de borrar.
*/
export const borrarCliente = async (id) => {
  await deleteDoc(refDe(id));
};
