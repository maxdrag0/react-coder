import { auth } from "@/utils/firebase";

/*
  Pide el mail de "confirmá tu email".

  NO usa `sendEmailVerification` del SDK: ese manda el mail de Firebase, en
  inglés, desde un remitente de Google y con un link a una página de
  Google. Nada de eso se puede configurar —la consola rechaza cualquier
  cambio de la action URL con un 400—, así que el mail lo manda la tienda
  desde api/verificar.js.

  Tira con un mensaje ya escrito para una persona: quien llama lo muestra
  tal cual y no tiene que traducir códigos.
*/

const RUTA = "/api/verificar";

const errorCon = (codigo, mensaje) => {
  const error = new Error(mensaje);
  error.code = codigo;
  return error;
};

/**
 * @returns {Promise<{enviado: boolean, yaVerificado?: boolean}>}
 */
export const pedirMailDeVerificacion = async () => {
  const usuario = auth.currentUser;
  if (!usuario) throw errorCon("sin-sesion", "Tenés que iniciar sesión.");

  let token;
  try {
    token = await usuario.getIdToken();
  } catch {
    throw errorCon(
      "sin-red",
      "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.",
    );
  }

  let respuesta;
  try {
    respuesta = await fetch(RUTA, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw errorCon(
      "sin-red",
      "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.",
    );
  }

  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    /*
      El servidor ya escribió el mensaje pensando en quien lo lee —"recién
      te mandamos uno", "probá de nuevo en un rato"—. Reemplazarlo acá por
      uno genérico tiraría a la basura lo único que explica qué pasó.
    */
    throw errorCon(
      respuesta.status === 429 ? "muy-seguido" : "fallo",
      datos.error || "No pudimos enviar el mail. Probá de nuevo en un rato.",
    );
  }

  return datos;
};
