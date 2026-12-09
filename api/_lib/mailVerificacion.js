/*
  EL MAIL DE "VERIFICÁ TU DIRECCIÓN", HECHO POR NOSOTROS.

  Antes lo mandaba Firebase: en inglés, sin marca, desde
  noreply@react-coder-6377b.firebaseapp.com y con un link a una página de
  Google. Las tres cosas se arreglan juntas mandándolo nosotros, porque la
  consola de Firebase NO deja cambiar ni el remitente ni la action URL
  —contesta 400 a cualquier intento, ver linkDeAccion.js—.

  POR QUÉ SE VERIFICA. No es un trámite: el pedido viaja sin pago, y el
  mail es la única forma de contactar a quien lo hizo. Una dirección mal
  escrita es un pedido que nadie puede atender. Eso es lo que el mail
  tiene que explicar, porque "verificá tu cuenta" a secas no dice nada.
*/

const escapar = (valor) =>
  String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Solo el nombre de pila: "Hola Ana Perez" suena a formulario. */
const nombreDePila = (nombre) =>
  String(nombre ?? "").trim().split(/\s+/)[0] || "";

export const ASUNTO = "Confirmá tu email — PiroMAD";

/**
 * @param {string} link la dirección de /auth/accion con el código adentro
 * @param {string} nombre como se llama, si lo sabemos
 * @returns {{html: string, texto: string}} las dos versiones: hay clientes
 *   de correo que no muestran HTML, y el texto plano también pesa en si el
 *   mail cae en spam
 */
export const cuerpoDeVerificacion = (link, nombre = "") => {
  const pila = nombreDePila(nombre);
  const saludo = pila ? `Hola ${pila}!` : "Hola!";

  const texto = [
    saludo,
    "",
    "Confirmá tu email para poder enviar pedidos en PiroMAD.",
    "",
    link,
    "",
    "Te lo pedimos por una razón: en PiroMAD no se paga por la página, así",
    "que después de tu pedido te escribimos para coordinar el pago y la",
    "entrega. Si la dirección está mal escrita, no hay forma de hacerlo.",
    "",
    "El link sirve una sola vez. Si vence, pedí uno nuevo desde tu perfil.",
    "",
    "Si no fuiste vos, podés ignorar este mail: sin confirmar, la cuenta no",
    "puede hacer pedidos.",
    "",
    "PiroMAD",
  ].join("\n");

  const html = `
<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;margin:0 auto;color:#111">
  <h1 style="font-size:18px;margin:0 0 4px">Confirmá tu email</h1>
  <p style="margin:0 0 20px;color:#555;font-size:13px">PiroMAD</p>

  <p style="font-size:15px;margin:0 0 16px">${escapar(saludo)}</p>

  <p style="font-size:15px;margin:0 0 24px">
    Tocá el botón para confirmar tu dirección y poder enviar pedidos.
  </p>

  <a href="${escapar(link)}"
     style="display:inline-block;padding:12px 20px;background:#111;color:#fff;
            text-decoration:none;border-radius:6px;font-weight:600">
    Confirmar mi email
  </a>

  <p style="font-size:13px;color:#555;margin:24px 0 0;line-height:1.5">
    Te lo pedimos por una razón: en PiroMAD no se paga por la página, así que
    después de tu pedido te escribimos para coordinar el pago y la entrega.
    Si la dirección está mal escrita, no hay forma de hacerlo.
  </p>

  <p style="font-size:13px;color:#555;margin:12px 0 0;line-height:1.5">
    El link sirve una sola vez. Si vence, pedí uno nuevo desde tu perfil.
    Si no fuiste vos, podés ignorar este mail: sin confirmar, la cuenta no
    puede hacer pedidos.
  </p>

  <p style="font-size:12px;color:#888;margin:24px 0 0;word-break:break-all">
    Si el botón no funciona, copiá esta dirección:<br>${escapar(link)}
  </p>
</div>`.trim();

  return { html, texto };
};
