import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../utils/firebase";
import { SIN_RECARGO, recargoValido } from "../../constants/recargo";
import {
  SIN_PRECIOS_POR_DEFECTO,
  sinPreciosValido,
} from "../../constants/modoPrecios";

/*
  La configuración de precios de la tienda. Dos cosas, un solo documento:

  - `recargo`: el porcentaje que se le suma a todos los precios de lista.
  - `sinPrecios`: el modo presupuesto, para la temporada baja.

  Van juntas en `config/precios` porque son una sola lectura, y esa lectura
  la hace cada barrido del catálogo y cada ficha de producto. Lectura
  pública: la tienda necesita saber esto antes de que nadie inicie sesión.
  Escritura solo del admin, por las reglas.

  Se cachea en memoria media hora, igual que el catálogo: son valores que
  cambian una vez cada mucho.
*/

const RUTA = ["config", "precios"];
const VIDA_MS = 30 * 60 * 1000;

const POR_DEFECTO = {
  recargo: SIN_RECARGO,
  sinPrecios: SIN_PRECIOS_POR_DEFECTO,
};

/*
  Cuando la lectura FALLA, la respuesta no es la de por defecto.

  Mostrar un precio que el dueño apagó deja a un cliente esperando un número
  que no vale. Esconder los precios de más deja a la tienda pidiendo
  presupuesto por un rato. Lo segundo se arregla solo cuando vuelve la
  lectura; lo primero hay que arreglarlo hablando con una persona.

  El recargo en cambio sí cae en cero: es lo mismo que hace el servidor al
  cotizar, así que los dos siguen diciendo el mismo precio.
*/
const ANTE_LA_DUDA = { recargo: SIN_RECARGO, sinPrecios: true };

let cache = null;

const ref = () => doc(db, ...RUTA);

const desdeDocumento = (snap) =>
  snap.exists()
    ? {
        recargo: recargoValido(snap.data()?.recargo),
        sinPrecios: sinPreciosValido(snap.data()?.sinPrecios),
      }
    : { ...POR_DEFECTO };

const guardarEnCache = (valor) => {
  cache = { valor, guardadoEn: Date.now() };
  return valor;
};

/**
 * La configuración vigente, cacheada.
 * @returns {Promise<{recargo: number, sinPrecios: boolean}>}
 */
export const obtenerConfigPrecios = async () => {
  if (cache && Date.now() - cache.guardadoEn < VIDA_MS) return cache.valor;

  try {
    return guardarEnCache(desdeDocumento(await getDoc(ref())));
  } catch (error) {
    console.error("No se pudo leer la configuración de precios:", error);
    // No se cachea: la próxima vuelta vuelve a intentar.
    return { ...ANTE_LA_DUDA };
  }
};

/** El recargo vigente, en porcentaje. Comparte caché con la config. */
export const obtenerRecargo = async () =>
  (await obtenerConfigPrecios()).recargo;

/** Para el panel, que necesita el valor exacto y sin caché para editarlo. */
export const leerConfigPrecios = async () =>
  desdeDocumento(await getDoc(ref()));

/** Guarda el recargo. Solo el admin puede, por las reglas. */
export const guardarRecargo = async (valor) => {
  const recargo = recargoValido(valor);
  await setDoc(ref(), { recargo }, { merge: true });
  if (cache) guardarEnCache({ ...cache.valor, recargo });
  return recargo;
};

/**
 * Prende o apaga el modo presupuesto.
 *
 * `merge` y un solo campo: el recargo sigue guardado tal cual, así que
 * apagar los precios en temporada baja no hace perder el porcentaje que hay
 * que volver a usar cuando se prendan.
 */
export const guardarSinPrecios = async (valor) => {
  const sinPrecios = sinPreciosValido(valor);
  await setDoc(ref(), { sinPrecios }, { merge: true });
  if (cache) guardarEnCache({ ...cache.valor, sinPrecios });
  return sinPrecios;
};

/** Se llama al guardar desde el panel. */
export const invalidarConfigPrecios = () => {
  cache = null;
};
