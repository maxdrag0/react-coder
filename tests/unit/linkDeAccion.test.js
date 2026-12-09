import { describe, it, expect } from "vitest";
import { nuestroLink } from "../../api/_lib/linkDeAccion.js";

/*
  LA VUELTA AL BLOQUEO DE LA CONSOLA DE FIREBASE.

  Firebase no deja cambiar la "action URL" de los mails: la consola manda
  un PATCH a notification.sendEmail.callbackUri y el backend lo rechaza con
  400. Es un candado del lado de Google, no algo de este proyecto, así que
  no hay configuración que lo arregle.

  Pero el link no hace falta pedírselo a nadie. El Admin SDK devuelve uno
  armado contra la página de Firebase, y lo único que importa de ese link
  es el `oobCode`: un código de un solo uso que el servidor de Firebase
  valida cuando la tienda lo presenta. Sacamos ese código y armamos
  nosotros la dirección, apuntada a /auth/accion, que es nuestra pantalla
  —en español, con nuestra marca y con camino de vuelta a la tienda—.

  La action URL del proyecto queda como está. No la tocamos.
*/

const DE_FIREBASE =
  "https://react-coder-6377b.firebaseapp.com/__/auth/action" +
  "?mode=verifyEmail&oobCode=ABC123xyz&apiKey=AIzaSyFake&lang=en";

const SITIO = "https://www.piromad.com";

describe("nuestroLink", () => {
  it("apunta a nuestra pantalla y no a la de Firebase", () => {
    const url = new URL(nuestroLink(DE_FIREBASE, SITIO));
    expect(url.origin).toBe(SITIO);
    expect(url.pathname).toBe("/auth/accion");
  });

  it("se lleva el código de un solo uso, que es lo único que vale", () => {
    const url = new URL(nuestroLink(DE_FIREBASE, SITIO));
    expect(url.searchParams.get("oobCode")).toBe("ABC123xyz");
    expect(url.searchParams.get("mode")).toBe("verifyEmail");
  });

  it("NO se lleva la apiKey", () => {
    /*
      No hace falta: la pantalla usa la del bundle para hablar con
      Firebase. Arrastrarla sería una clave más dando vueltas en el cuerpo
      de un mail que se reenvía y se archiva.
    */
    expect(nuestroLink(DE_FIREBASE, SITIO)).not.toContain("apiKey");
  });

  it("respeta el modo del link original", () => {
    // El mismo armado sirve para recuperar la contraseña, que usa
    // resetPassword y la misma pantalla.
    const reset = DE_FIREBASE.replace("verifyEmail", "resetPassword");
    const url = new URL(nuestroLink(reset, SITIO));
    expect(url.searchParams.get("mode")).toBe("resetPassword");
  });

  it("sin barra de más cuando el sitio viene con una", () => {
    // SITIO_URL se configura a mano en Vercel y es fácil que termine en /.
    expect(nuestroLink(DE_FIREBASE, "https://www.piromad.com/")).toContain(
      "https://www.piromad.com/auth/accion?",
    );
  });

  it("un código con caracteres raros viaja escapado", () => {
    const raro = DE_FIREBASE.replace("ABC123xyz", "a%2Bb%2Fc%3D");
    const url = new URL(nuestroLink(raro, SITIO));
    expect(url.searchParams.get("oobCode")).toBe("a+b/c=");
  });

  it("sin código no inventa un link", () => {
    /*
      Mandar un mail con un link que no verifica nada es peor que no
      mandarlo: la persona hace clic, falla, y no sabe si el problema es
      suyo.
    */
    expect(
      nuestroLink("https://react-coder-6377b.firebaseapp.com/__/auth/action", SITIO),
    ).toBeNull();
    expect(nuestroLink("", SITIO)).toBeNull();
    expect(nuestroLink(null, SITIO)).toBeNull();
    expect(nuestroLink("no es una url", SITIO)).toBeNull();
  });

  it("sin modo cae en verificar, que es para lo que se usa", () => {
    const sinModo =
      "https://react-coder-6377b.firebaseapp.com/__/auth/action?oobCode=ABC123xyz";
    const url = new URL(nuestroLink(sinModo, SITIO));
    expect(url.searchParams.get("mode")).toBe("verifyEmail");
  });
});
