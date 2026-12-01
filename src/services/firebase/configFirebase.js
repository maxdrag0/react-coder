import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../utils/firebase";
import { SIN_RECARGO, recargoValido } from "../../constants/recargo";
import {
  SIN_PRECIOS_POR_DEFECTO,
  sinPreciosValido,
} from "../../constants/modoPrecios";

/*
  La configuración de precios de la tienda: DOS DOCUMENTOS, no uno.

  config/tienda es publico: la tienda necesita saber si esta en modo
  presupuesto antes de que nadie inicie sesion.

  config/margen es del negocio y SOLO lo lee el admin. Con el precio final
  a la vista, el porcentaje revela el costo: es una division. Por eso el
  margen dejo de viajar al navegador del cliente y la cuenta se hace al
  guardar el producto.

  Antes los dos vivian juntos en config/precios, que era publico.
*/
const TIENDA = ["config", "tienda"];
const MARGEN = ["config", "margen"];
const VIDA_MS = 30 * 60 * 1000;

/*
  Cuando la lectura de la tienda FALLA, no se muestran precios.

  Mostrar un precio que el dueño apagó deja a un cliente esperando un número
  que no vale. Esconder los precios de más deja a la tienda pidiendo
  presupuesto por un rato. Lo segundo se arregla solo cuando vuelve la
  lectura; lo primero hay que arreglarlo hablando con una persona.
*/
const ANTE_LA_DUDA = { sinPrecios: true };

let cacheTienda = null;

const refTienda = () => doc(db, ...TIENDA);
const refMargen = () => doc(db, ...MARGEN);

const tiendaDesde = (snap) => ({
  sinPrecios: snap.exists()
    ? sinPreciosValido(snap.data()?.sinPrecios)
    : SIN_PRECIOS_POR_DEFECTO,
});

/**
 * La configuración que necesita la TIENDA. Pública y cacheada: la lee cada
 * barrido del catálogo y cada ficha de producto.
 *
 * @returns {Promise<{sinPrecios: boolean}>}
 */
export const obtenerConfigTienda = async () => {
  if (cacheTienda && Date.now() - cacheTienda.guardadoEn < VIDA_MS) {
    return cacheTienda.valor;
  }

  try {
    const valor = tiendaDesde(await getDoc(refTienda()));
    cacheTienda = { valor, guardadoEn: Date.now() };
    return valor;
  } catch (error) {
    console.error("No se pudo leer la configuración de la tienda:", error);
    // No se cachea: la próxima vuelta vuelve a intentar.
    return { ...ANTE_LA_DUDA };
  }
};

/**
 * El margen que se le carga al cliente, en porcentaje.
 *
 * SOLO EL ADMIN PUEDE LEERLO: con el precio final a la vista, el porcentaje
 * revela el costo. No se cachea porque lo usa el panel, que lo lee una vez
 * por sesión, y un valor viejo acá publicaría precios equivocados.
 *
 * Ante una falla devuelve cero, que al guardar un producto publica el costo
 * tal cual. Es un precio bajo y no uno alto: un error de lectura no puede
 * terminar en un cliente pagando de más.
 */
export const obtenerMargen = async () => {
  try {
    const snap = await getDoc(refMargen());
    return snap.exists() ? recargoValido(snap.data()?.recargo) : SIN_RECARGO;
  } catch (error) {
    console.error("No se pudo leer el margen:", error);
    return SIN_RECARGO;
  }
};

/** Guarda el margen. Solo el admin puede, por las reglas. */
export const guardarMargen = async (valor) => {
  const recargo = recargoValido(valor);
  await setDoc(refMargen(), { recargo }, { merge: true });
  return recargo;
};

/** Prende o apaga el modo presupuesto. */
export const guardarSinPrecios = async (valor) => {
  const sinPrecios = sinPreciosValido(valor);
  await setDoc(refTienda(), { sinPrecios }, { merge: true });
  cacheTienda = { valor: { sinPrecios }, guardadoEn: Date.now() };
  return sinPrecios;
};

/** Para el panel, que necesita los dos valores exactos y sin caché. */
export const leerConfigPrecios = async () => {
  const [tienda, margen] = await Promise.all([
    getDoc(refTienda()),
    getDoc(refMargen()),
  ]);

  return {
    ...tiendaDesde(tienda),
    recargo: margen.exists()
      ? recargoValido(margen.data()?.recargo)
      : SIN_RECARGO,
  };
};

/** Se llama al guardar desde el panel. */
export const invalidarConfigPrecios = () => {
  cacheTienda = null;
};
