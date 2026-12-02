import { describe, it, expect } from "vitest";
import {
  SIN_DESCUENTO,
  descuentoValido,
  hayDescuento,
  aplicarDescuento,
} from "@/constants/descuento";

/*
  EL DESCUENTO DE UN PRESUPUESTO.

  Los precios de la página ya tienen el margen adentro. Pero cerrar una
  venta grande a veces pide ceder algo, y ese algo es por PRESUPUESTO y no
  por producto: un porcentaje sobre el total, decidido en el momento.

  Vive en el pedido y no en el catálogo: es un acuerdo con una persona, no un
  precio nuevo para todos.

  Cero significa "sin descuento", y es lo mismo que no haber puesto nada: el
  documento que recibe el cliente no menciona un descuento del cero por
  ciento, porque no hay ninguno.
*/

describe("descuentoValido", () => {
  it("deja pasar un porcentaje normal", () => {
    expect(descuentoValido(10)).toBe(10);
    expect(descuentoValido("15")).toBe(15);
  });

  it("lo que no es un número es cero", () => {
    // Un descuento inventado cobra de menos sin que nadie se entere.
    expect(descuentoValido("diez")).toBe(SIN_DESCUENTO);
    expect(descuentoValido(undefined)).toBe(SIN_DESCUENTO);
    expect(descuentoValido(null)).toBe(SIN_DESCUENTO);
    expect(descuentoValido(NaN)).toBe(SIN_DESCUENTO);
  });

  it("un negativo es cero y no un recargo encubierto", () => {
    expect(descuentoValido(-20)).toBe(SIN_DESCUENTO);
  });

  it("no pasa del cien: más que eso es pagar por vender", () => {
    expect(descuentoValido(150)).toBe(100);
  });

  it("acepta el cien, que es regalarlo", () => {
    // Pasa: una muestra, un reemplazo por algo que falló.
    expect(descuentoValido(100)).toBe(100);
  });

  it("redondea a entero: no hay medio punto de descuento", () => {
    expect(descuentoValido(12.6)).toBe(13);
  });
});

describe("hayDescuento", () => {
  it("con cero no hay", () => {
    // Es lo que decide si el documento lo menciona o lo omite.
    expect(hayDescuento(0)).toBe(false);
    expect(hayDescuento(undefined)).toBe(false);
  });

  it("con un porcentaje sí", () => {
    expect(hayDescuento(10)).toBe(true);
  });

  it("con algo inválido tampoco", () => {
    expect(hayDescuento("diez")).toBe(false);
  });
});

describe("aplicarDescuento", () => {
  it("resta el porcentaje del total", () => {
    expect(aplicarDescuento(100000, 10)).toBe(90000);
  });

  it("sin descuento devuelve el total tal cual", () => {
    expect(aplicarDescuento(100000, 0)).toBe(100000);
  });

  it("redondea al peso: no se factura con centavos", () => {
    // 76.600 - 15% = 65.110
    expect(aplicarDescuento(76600, 15)).toBe(65110);
    expect(Number.isInteger(aplicarDescuento(12345, 7))).toBe(true);
  });

  it("con cien da cero", () => {
    expect(aplicarDescuento(50000, 100)).toBe(0);
  });

  it("un total nulo no se convierte en cero", () => {
    /*
      null es "todavía no se cotizó". Devolver cero ahí diría que el
      presupuesto es gratis.
    */
    expect(aplicarDescuento(null, 10)).toBeNull();
    expect(aplicarDescuento(undefined, 10)).toBeNull();
  });
});
