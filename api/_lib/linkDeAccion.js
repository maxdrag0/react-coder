/*
  El link que va adentro del mail, apuntado a NUESTRA pantalla.

  POR QUÉ EXISTE ESTE ARCHIVO. Firebase no deja cambiar la "action URL" de
  sus mails: la consola manda un PATCH a
  `notification.sendEmail.callbackUri` y el backend contesta 400. Es un
  candado del lado de Google —puesto contra el phishing—, no algo que se
  arregle configurando este proyecto. Tampoco sirve apuntarla a
  `/__/auth/action` en el dominio propio: esa ruta está reservada.

  Pero el link no hay que pedírselo a nadie. `generateEmailVerificationLink`
  del Admin SDK devuelve uno armado contra la página de Firebase, y lo
  único que vale de ese link es el `oobCode`: un código de un solo uso que
  el servidor de Firebase valida cuando la tienda se lo presenta. Sacamos
  ese código y armamos la dirección nosotros, contra /auth/accion, que es
  nuestra pantalla —en español, con la marca y con vuelta a la tienda—.

  La action URL del proyecto queda como está. No se toca.
*/

/**
 * @param {string} linkDeFirebase el que devuelve el Admin SDK
 * @param {string} sitio la base pública, p. ej. https://www.piromad.com
 * @returns {string|null} null si el link no trae código: mandar un mail con
 *   un link que no verifica nada es peor que no mandarlo.
 */
export const nuestroLink = (linkDeFirebase, sitio) => {
  let original;
  try {
    original = new URL(linkDeFirebase);
  } catch {
    return null;
  }

  const oobCode = original.searchParams.get("oobCode");
  if (!oobCode) return null;

  // Este archivo solo se usa para verificar; el modo viaja igual porque la
  // pantalla lo lee, y el mismo armado sirve para recuperar la contraseña.
  const modo = original.searchParams.get("mode") || "verifyEmail";

  // Sin apiKey: la pantalla usa la del bundle para hablar con Firebase, y
  // arrastrarla sería una clave más dando vueltas en el cuerpo de un mail
  // que se reenvía y se archiva.
  const base = String(sitio ?? "").replace(/\/+$/, "");
  const parametros = new URLSearchParams({ mode: modo, oobCode });

  return `${base}/auth/accion?${parametros}`;
};
