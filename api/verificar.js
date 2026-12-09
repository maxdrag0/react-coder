import { auth, db } from "./_lib/firebaseAdmin.js";
import { nuestroLink } from "./_lib/linkDeAccion.js";
import { ASUNTO, cuerpoDeVerificacion } from "./_lib/mailVerificacion.js";

/*
  MANDA EL MAIL DE "CONFIRMÁ TU EMAIL".

  Reemplaza al `sendEmailVerification` del cliente, que mandaba el mail de
  Firebase: en inglés, sin marca, desde un remitente de Google y con un
  link a una página de Google. Nada de eso se puede configurar: la consola
  contesta 400 a cualquier cambio de la action URL (ver linkDeAccion.js).

  Acá el mail lo arma y lo manda la tienda, y de Firebase solo se usa el
  `oobCode`, que es la parte que no se puede falsificar.

  EL DESTINATARIO SALE DEL TOKEN Y NUNCA DEL CUERPO. Sin eso, cualquiera
  con una cuenta podría mandar mails con el dominio de PiroMAD a la
  dirección que se le ocurra, y la reputación del dominio es lo que hace
  que los mails de pedido no caigan en spam.
*/

const API_RESEND = "https://api.resend.com/emails";

const REMITENTE = "PiroMAD <pedidos@piromad.com>";

// Entre un mail y el siguiente. Corto: es contra el doble click y contra un
// script, no contra alguien que de verdad no recibió el primero.
const ESPERA_MS = 60 * 1000;

const tokenDe = (req) => {
  const cabecera = req.headers?.authorization ?? "";
  return cabecera.startsWith("Bearer ") ? cabecera.slice(7) : null;
};

/*
  Cuándo se mandó el último. Una fecha ilegible cuenta como "nunca": mejor
  mandar uno de más que dejar a alguien sin poder verificar jamás.
*/
const mandadoReciencito = (guardado) => {
  const cuando = Date.parse(guardado ?? "");
  if (!Number.isFinite(cuando)) return false;
  return Date.now() - cuando < ESPERA_MS;
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Solo POST." });
  }

  const token = tokenDe(req);
  if (!token) return res.status(401).json({ error: "Falta la sesión." });

  let usuario;
  try {
    usuario = await auth.verifyIdToken(token);
  } catch {
    return res.status(401).json({ error: "La sesión no es válida." });
  }

  // Ya está: pasa al tocar "reenviar" en una pestaña vieja después de
  // haber verificado en otra. No es un error, pero tampoco manda nada.
  if (usuario.email_verified) {
    return res.status(200).json({ enviado: false, yaVerificado: true });
  }

  const destino = usuario.email;
  if (!destino) {
    return res
      .status(400)
      .json({ error: "Esta cuenta no tiene un email para verificar." });
  }

  const ficha = db.collection("users").doc(usuario.uid);

  /*
    El freno. Si la lectura falla se sigue: quedarse sin verificar porque
    Firestore tuvo un mal momento es peor que un mail repetido.
  */
  try {
    const guardada = await ficha.get();
    if (mandadoReciencito(guardada.data()?.ultimoMailVerificacion)) {
      return res.status(429).json({
        error: "Recién te mandamos uno. Esperá un minuto y revisá tu correo.",
      });
    }
  } catch (error) {
    console.error("No se pudo leer el último envío de verificación:", error);
  }

  const sitio = process.env.SITIO_URL || "https://www.piromad.com";

  let link;
  try {
    const deFirebase = await auth.generateEmailVerificationLink(destino, {
      // El continueUrl: a dónde ofrece seguir Firebase. La pantalla propia
      // no lo usa, pero el dominio tiene que estar autorizado igual.
      url: `${sitio.replace(/\/+$/, "")}/login`,
    });
    link = nuestroLink(deFirebase, sitio);
  } catch (error) {
    console.error("Firebase no generó el link de verificación:", error);
    return res
      .status(500)
      .json({ error: "No pudimos generar el link. Probá de nuevo en un rato." });
  }

  // Sin código no hay nada que verificar, y un mail con un link muerto es
  // peor que ningún mail: la persona hace clic, falla, y no sabe por qué.
  if (!link) {
    console.error("El link de Firebase vino sin oobCode.");
    return res
      .status(500)
      .json({ error: "No pudimos generar el link. Probá de nuevo en un rato." });
  }

  const clave = process.env.RESEND_API_KEY;
  if (!clave) {
    console.error("Falta RESEND_API_KEY: no se mandó el mail de verificación.");
    return res
      .status(500)
      .json({ error: "No pudimos enviar el mail. Escribinos y lo resolvemos." });
  }

  /*
    El nombre no siempre viaja en el token, y en el caso que más importa
    —el registro— no viaja NUNCA: se guarda con updateProfile después de
    crear la cuenta, y el token que llega acá se emitió antes. Así que si
    falta se busca en la cuenta. Que falle esa consulta no vale un mail
    sin mandar: se saluda sin nombre y listo.
  */
  let nombre = usuario.name;
  if (!nombre) {
    try {
      nombre = (await auth.getUser(usuario.uid))?.displayName ?? "";
    } catch (error) {
      console.error("No se pudo leer el nombre de la cuenta:", error);
    }
  }

  const { html, texto } = cuerpoDeVerificacion(link, nombre);

  let ok = false;
  try {
    const respuesta = await fetch(API_RESEND, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: REMITENTE,
        to: [destino],
        subject: ASUNTO,
        html,
        text: texto,
      }),
    });

    ok = respuesta.ok;
    if (!ok) {
      // El detalle importa: casi siempre es el dominio sin verificar o la
      // clave vencida, y sin el cuerpo no se sabe cuál.
      const detalle = await respuesta.text().catch(() => "");
      console.error(
        `Resend rechazó la verificación (${respuesta.status}):`,
        detalle.slice(0, 300),
      );
    }
  } catch (error) {
    console.error("No se pudo enviar el mail de verificación:", error);
  }

  /*
    Decir "listo, fijate en tu correo" cuando el mail no salió deja a la
    persona esperando algo que no va a llegar.
  */
  if (!ok) {
    return res
      .status(502)
      .json({ error: "No pudimos enviar el mail. Probá de nuevo en un rato." });
  }

  // Se anota DESPUÉS de que salió: si falla, el próximo intento no tiene
  // que chocar contra el freno.
  try {
    await ficha.set(
      { ultimoMailVerificacion: new Date().toISOString() },
      { merge: true },
    );
  } catch (error) {
    console.error("No se pudo anotar el envío de verificación:", error);
  }

  return res.status(200).json({ enviado: true });
}
