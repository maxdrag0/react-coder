import { describe, it, expect } from "vitest";
import { mensajeDeError } from "@/utils/errorFirestore";

/*
  QUE DIGA QUE PASO.

  El panel mostraba "No se pudo guardar. Probá de nuevo" para todo, y "de
  nuevo" es exactamente lo que no hay que hacer cuando el problema es que
  faltan desplegar las reglas: el segundo intento falla igual, y el tercero.

  Los dos casos que pasan de verdad en este proyecto:

  - PERMISSION_DENIED: se agregó una colección nueva al código y las reglas
    todavía no se desplegaron. Firestore niega por defecto lo que no tiene
    regla, así que la colección entera está cerrada.
  - la conexión bloqueada: un bloqueador de anuncios cortando los canales
    de Firestore. En la consola se ve ERR_BLOCKED_BY_CLIENT y no se parece
    en nada a un problema de permisos.
*/

const conCodigo = (code) => Object.assign(new Error("firebase"), { code });

describe("mensajeDeError", () => {
  it("un permiso denegado dice que faltan las reglas", () => {
    const mensaje = mensajeDeError(conCodigo("permission-denied"));
    expect(mensaje).toMatch(/regla/i);
    expect(mensaje).toMatch(/npm run rules/);
  });

  it("y no dice 'probá de nuevo', porque de nuevo falla igual", () => {
    expect(mensajeDeError(conCodigo("permission-denied"))).not.toMatch(
      /de nuevo/i,
    );
  });

  it("una conexión cortada menciona el bloqueador", () => {
    // Es lo que se ve en la consola como ERR_BLOCKED_BY_CLIENT.
    expect(mensajeDeError(conCodigo("unavailable"))).toMatch(/bloquea/i);
  });

  it("también cuando el código viene con el prefijo del SDK", () => {
    // Firebase devuelve "firestore/permission-denied" en algunos caminos.
    expect(mensajeDeError(conCodigo("firestore/permission-denied"))).toMatch(
      /regla/i,
    );
  });

  it("cualquier otra cosa cae en el mensaje de siempre", () => {
    expect(mensajeDeError(conCodigo("algo-raro"))).toMatch(/de nuevo/i);
  });

  it("sin error tampoco rompe", () => {
    expect(typeof mensajeDeError(undefined)).toBe("string");
    expect(typeof mensajeDeError(null)).toBe("string");
  });

  it("acepta un prefijo propio, para decir qué se estaba guardando", () => {
    const mensaje = mensajeDeError(conCodigo("algo-raro"), "No se pudo borrar");
    expect(mensaje).toMatch(/^No se pudo borrar/);
  });
});
