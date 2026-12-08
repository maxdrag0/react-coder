import { describe, it, expect } from "vitest";
import { idDePedido } from "@/constants/idPedido";

/*
  EL NÚMERO DE ORDEN.

  Era un UUID: `3f2a9c14-8b7e-4d21-9a05-1c6e5f8b2d47`. Sirve para que dos
  pedidos nunca choquen, pero es ilegible: no se dicta por teléfono, no se
  reconoce de un vistazo en la tabla y no entra en el asunto de un mail.

  Ahora: `P-20261208-K3M9QX`. La fecha adelante para que los del mismo día
  queden juntos al ordenar, y una cola al azar porque el id es el nombre
  del documento: dos iguales serían el segundo pedido escribiendo encima
  del primero, sin aviso.

  Los pedidos viejos conservan el suyo. Un id no se cambia: está escrito
  en el pedido, en los mails que ya salieron y en lo que el cliente anotó.
*/
const CUANDO = new Date("2026-12-08T15:30:00.000Z");

describe("idDePedido", () => {
  it("arranca con el prefijo que se le pide", () => {
    // "P" los de la web, "MAN" los cargados a mano: se distinguen en la
    // tabla sin abrir nada.
    expect(idDePedido("P", CUANDO, "abc123")).toMatch(/^P-/);
    expect(idDePedido("MAN", CUANDO, "abc123")).toMatch(/^MAN-/);
  });

  it("lleva la fecha, para que los del mismo día queden juntos", () => {
    expect(idDePedido("P", CUANDO, "abc123")).toContain("20261208");
  });

  it("es corto: se dicta por teléfono sin pedir que lo repitan", () => {
    // El UUID anterior tenía 36 caracteres.
    expect(idDePedido("P", CUANDO, "abc123").length).toBeLessThan(20);
  });

  it("dos del mismo día no se pisan", () => {
    /*
      El id es el nombre del documento: dos iguales serían el segundo
      pedido escribiendo encima del primero, sin aviso.
    */
    expect(idDePedido("P", CUANDO, "aaa")).not.toBe(idDePedido("P", CUANDO, "bbb"));
  });

  it("sin cola, la inventa", () => {
    const uno = idDePedido("P", CUANDO);
    const otro = idDePedido("P", CUANDO);
    expect(uno).not.toBe(otro);
  });

  it("en mayúsculas: se lee mejor dictado y no confunde al escribirlo", () => {
    expect(idDePedido("P", CUANDO, "abc123")).toBe(
      idDePedido("P", CUANDO, "abc123").toUpperCase(),
    );
  });

  it("solo letras, números y guiones", () => {
    /*
      Es una ruta de documento en Firestore: una barra la partiría en dos
      segmentos y la escritura tiraría.
    */
    expect(idDePedido("P", CUANDO, "a/b c")).toMatch(/^[A-Z0-9-]+$/);
  });

  it("no se repite en mil vueltas", () => {
    const vistos = new Set();
    for (let i = 0; i < 1000; i++) vistos.add(idDePedido("P", CUANDO));
    expect(vistos.size).toBe(1000);
  });
});
