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

/*
  Un minuto, no media hora.

  Esta lectura trae el SELLO del catálogo, que es cómo se entera el
  navegador de un visitante de que los precios cambiaron. Cacheado media
  hora, el sello llegaba tan tarde como los precios que venía a corregir.

  Un minuto cuesta, en el peor caso, una lectura de un documento por minuto
  y por persona. Lo que protege es el barrido del catálogo, que son
  trescientas.
*/
const VIDA_MS = 60 * 1000;

/*
  Cuando la lectura de la tienda FALLA, no se muestran precios.

  Mostrar un precio que el dueño apagó deja a un cliente esperando un número
  que no vale. Esconder los precios de más deja a la tienda pidiendo
  presupuesto por un rato. Lo segundo se arregla solo cuando vuelve la
  lectura; lo primero hay que arreglarlo hablando con una persona.
*/
const ANTE_LA_DUDA = { sinPrecios: true, sello: null };

let cacheTienda = null;
let sellos = 0;

const refTienda = () => doc(db, ...TIENDA);
const refMargen = () => doc(db, ...MARGEN);

/*
  El sello: con qué versión del catálogo se armó lo que el visitante tiene
  cacheado. Cambia cada vez que se republica un precio.

  `null` es "no hay sello" —una tienda que nunca republicó— y es distinto de
  `undefined`, que es "todavía no se leyó la config". La tienda espera por
  uno y no por el otro.
*/
const selloDe = (datos) => {
  const sello = datos?.sello;
  return typeof sello === "string" && sello.length > 0 ? sello : null;
};

const tiendaDesde = (snap) => ({
  sinPrecios: snap.exists()
    ? sinPreciosValido(snap.data()?.sinPrecios)
    : SIN_PRECIOS_POR_DEFECTO,
  sello: snap.exists() ? selloDe(snap.data()) : null,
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
  // El sello que ya estaba se conserva: lo escribe otra cosa, y perderlo
  // acá dejaría al catálogo cacheado sin con qué compararse.
  cacheTienda = {
    valor: { sello: cacheTienda?.valor?.sello ?? null, sinPrecios },
    guardadoEn: Date.now(),
  };
  return sinPrecios;
};

/**
 * Sella el catálogo: avisa que los precios publicados cambiaron.
 *
 * Es la ÚNICA forma de alcanzar el navegador de alguien que ya tiene la
 * tienda abierta. Su caché del catálogo vive en sessionStorage, dura media
 * hora y sobrevive a la recarga; lo que no sobrevive es un sello que dejó
 * de coincidir.
 *
 * Va en el documento público porque lo tiene que leer cualquiera, y no
 * revela nada: es una marca de tiempo.
 *
 * @returns {Promise<string>} el sello nuevo
 */
export const marcarCatalogoCambiado = async () => {
  /*
    El contador va además de la hora: dos republicaciones en el mismo
    milisegundo darían el mismo sello, y la segunda no invalidaría nada.
  */
  const sello = `${Date.now()}-${++sellos}`;
  await setDoc(refTienda(), { sello }, { merge: true });
  cacheTienda = {
    valor: { ...(cacheTienda?.valor ?? { sinPrecios: false }), sello },
    guardadoEn: Date.now(),
  };
  return sello;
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
