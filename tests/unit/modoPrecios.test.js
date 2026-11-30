import { describe, it, expect } from "vitest";
import {
  SIN_PRECIOS_POR_DEFECTO,
  sinPreciosValido,
} from "@/constants/modoPrecios";

/*
  El modo presupuesto: fuera de temporada no hay precios fijos, así que la
  tienda no muestra ninguno y lo que entra es una solicitud de presupuesto.

  Es UN booleano para todo el catálogo, guardado al lado del recargo.
*/
describe("sinPreciosValido", () => {
  it("por defecto la tienda muestra precios", () => {
    // Lo normal es tener precios: el modo presupuesto es la excepción.
    expect(SIN_PRECIOS_POR_DEFECTO).toBe(false);
  });

  it("solo el booleano true prende el modo", () => {
    expect(sinPreciosValido(true)).toBe(true);
  });

  it("un texto 'true' no lo prende", () => {
    // Firestore devuelve lo que se escribió. Si alguna vez entra un texto,
    // tratarlo como verdadero prendería el modo sin que nadie lo pida.
    expect(sinPreciosValido("true")).toBe(false);
    expect(sinPreciosValido("1")).toBe(false);
  });

  it("ni un número ni la ausencia del campo", () => {
    expect(sinPreciosValido(1)).toBe(false);
    expect(sinPreciosValido(undefined)).toBe(false);
    expect(sinPreciosValido(null)).toBe(false);
  });

  it("false es false", () => {
    expect(sinPreciosValido(false)).toBe(false);
  });
});
