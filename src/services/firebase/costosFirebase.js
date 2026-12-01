import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../../utils/firebase";
import { idDeCodigo } from "../../constants/codigoProducto";

/*
  El costo del negocio: lo que cada producto le sale a la tienda, que es el
  precio de lista del proveedor.

  Vive en su propia coleccion y no adentro del producto porque las reglas de
  Firestore son por DOCUMENTO y no por campo: si el costo estuviera junto al
  precio de venta, dejar leer uno seria dejar leer el otro, y el catalogo es
  publico.

  Antes estaba adentro de `products`. Cualquiera que entrara a la tienda
  podia ver cuanto costaba cada cosa y, con el recargo —tambien publico—,
  cuanto se le cargaba encima.

  El documento guarda `presentaciones` y `modelos` con la MISMA forma que el
  producto, para que el panel pueda leerlo con las mismas funciones que ya
  usa para los precios. Un formato propio obligaria a escribir y mantener un
  lector aparte.
*/

const RUTA = "costos";

const refDe = (codigo) => doc(db, RUTA, idDeCodigo(codigo));

/**
 * Todos los costos, indexados por codigo.
 *
 * Solo el admin puede leerlos. Para un visitante esta llamada falla, y eso
 * es exactamente lo que tiene que pasar.
 *
 * @returns {Promise<Map<string, {presentaciones: object, modelos: Array}>>}
 */
export const obtenerCostos = async () => {
  const snap = await getDocs(collection(db, RUTA));
  return new Map(snap.docs.map((d) => [d.id, d.data()]));
};

/** Guarda el costo de un producto. Pisa el anterior entero. */
export const guardarCosto = async (codigo, { presentaciones, modelos }) => {
  await setDoc(refDe(codigo), {
    presentaciones: presentaciones ?? null,
    modelos: modelos ?? null,
  });
};

/*
  Se llama al borrar el producto. Un costo huerfano no se ve en ningun lado,
  asi que nadie se enteraria de que quedo ahi.
*/
export const borrarCosto = async (codigo) => {
  await deleteDoc(refDe(codigo));
};
