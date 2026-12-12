import { describe, it, expect } from "vitest";
import {
  SIN_DESCUENTO,
  SIN_TOPE,
  descuentoValido,
  topeValido,
  hayDescuento,
  aplicarDescuento,
  cedidoDe,
  topeMuerde,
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

/*
  EL TOPE DEL DESCUENTO.

  Nace de una promoción concreta: "10% en la primera compra, hasta
  $20.000". Sin tope, un pedido de $500.000 se lleva $50.000 cedidos, que
  es tres veces lo que Max quiso prometer.

  El tope es OPCIONAL y vacío significa "sin límite": el descuento común
  de una negociación no tiene techo, y obligar a poner uno haría escribir
  un número inventado en cada presupuesto.
*/

describe("topeValido", () => {
  it("un monto normal sirve", () => {
    expect(topeValido(20000)).toBe(20000);
  });

  it("vacío es SIN TOPE, que es lo que corresponde a un descuento común", () => {
    expect(topeValido("")).toBe(SIN_TOPE);
    expect(topeValido(null)).toBe(SIN_TOPE);
    expect(topeValido(undefined)).toBe(SIN_TOPE);
  });

  it("cero y negativos también: un tope de cero sería no descontar nada", () => {
    expect(topeValido(0)).toBe(SIN_TOPE);
    expect(topeValido(-5000)).toBe(SIN_TOPE);
  });

  it("cualquier cosa rara cae en sin tope, nunca en un número inventado", () => {
    expect(topeValido("veinte mil")).toBe(SIN_TOPE);
    expect(topeValido(Infinity)).toBe(SIN_TOPE);
  });

  it("redondea al peso: no se factura con centavos", () => {
    expect(topeValido(20000.6)).toBe(20001);
  });
});

describe("aplicarDescuento con tope", () => {
  it("sin tope descuenta el porcentaje entero", () => {
    // El caso de Max: 200.000 al 50% son 100.000 cedidos.
    expect(aplicarDescuento(200000, 50)).toBe(100000);
  });

  it("CON TOPE descuenta el tope y no el porcentaje", () => {
    // 50% de 200.000 serían 100.000, pero el tope dice 30.000.
    expect(aplicarDescuento(200000, 50, 30000)).toBe(170000);
  });

  it("si el porcentaje queda por debajo del tope, manda el porcentaje", () => {
    // La promo: 10% de 150.000 son 15.000, que no llega al tope de 20.000.
    expect(aplicarDescuento(150000, 10, 20000)).toBe(135000);
  });

  it("justo en el límite no cambia nada", () => {
    expect(aplicarDescuento(200000, 10, 20000)).toBe(180000);
  });

  it("un tope más grande que el total no regala el pedido", () => {
    expect(aplicarDescuento(50000, 10, 999999)).toBe(45000);
  });

  it("sin descuento, el tope no hace nada", () => {
    expect(aplicarDescuento(200000, 0, 20000)).toBe(200000);
  });
});

describe("cedidoDe", () => {
  it("dice cuánto se cede de verdad, que es el número que mira el cliente", () => {
    expect(cedidoDe(200000, 50, 30000)).toBe(30000);
    expect(cedidoDe(200000, 50)).toBe(100000);
  });

  it("sin descuento no se cede nada", () => {
    expect(cedidoDe(200000, 0)).toBe(0);
  });

  it("un total que no es número no inventa una cifra", () => {
    expect(cedidoDe(null, 10)).toBe(0);
  });
});

describe("topeMuerde", () => {
  it("avisa cuando lo que manda es el tope y no el porcentaje", () => {
    /*
      Es lo que decide si el presupuesto dice "Descuento 50%" —que sería
      mentira— o "Descuento 50% (tope $30.000)".
    */
    expect(topeMuerde(200000, 50, 30000)).toBe(true);
  });

  it("y cuando no", () => {
    expect(topeMuerde(150000, 10, 20000)).toBe(false);
    expect(topeMuerde(200000, 50)).toBe(false);
    expect(topeMuerde(200000, 0, 20000)).toBe(false);
  });
});
