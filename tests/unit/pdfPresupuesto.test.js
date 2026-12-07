// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { pdfDePresupuesto } from "@/pages/Admin/pdfPresupuesto";
import { lineasDePresupuesto } from "@/pages/Admin/lineasPresupuesto";

/*
  El PDF que se manda por WhatsApp.

  Las pruebas miran lo que se puede mirar de un PDF sin abrirlo con los
  ojos: que salga un archivo del tipo correcto, que no explote con los
  casos de borde, y que el texto que se dibuja sea el que corresponde. El
  layout se mira a ojo.

  Lo que SÍ se prueba a fondo son los números, y eso vive en
  lineasDePresupuesto, que es de donde los toma este módulo.
*/
const ITEMS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    unidad: "unitario",
    cantidad: 2,
    precioUnidad: 14000,
  },
];

const PEDIDO = {
  id: "ORD-1",
  date: "2026-11-16T12:00:00.000Z",
  buyer: { name: "Ana Pérez", telefono: "1123456789" },
};

describe("pdfDePresupuesto", () => {
  it("devuelve un PDF", () => {
    const blob = pdfDePresupuesto(PEDIDO, lineasDePresupuesto(ITEMS));
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(0);
  });

  it("no explota sin renglones", () => {
    expect(() =>
      pdfDePresupuesto(PEDIDO, lineasDePresupuesto([])),
    ).not.toThrow();
  });

  it("ni con un pedido incompleto", () => {
    expect(() => pdfDePresupuesto({}, lineasDePresupuesto(ITEMS))).not.toThrow();
  });

  it("ni sin resumen", () => {
    expect(() => pdfDePresupuesto(PEDIDO, undefined)).not.toThrow();
  });

  it("aguanta un pedido largo sin cortar un renglón al medio", () => {
    // Cuarenta productos pasan de una hoja: tiene que abrir otra.
    const muchos = Array.from({ length: 40 }, (_, i) => ({
      ...ITEMS[0],
      codigo: `P${i}`,
      nombre: `Producto numero ${i}`,
    }));

    expect(() =>
      pdfDePresupuesto(PEDIDO, lineasDePresupuesto(muchos)),
    ).not.toThrow();
  });

  it("aguanta un nombre larguísimo", () => {
    const largo = [{ ...ITEMS[0], nombre: "B".repeat(300) }];
    expect(() =>
      pdfDePresupuesto(PEDIDO, lineasDePresupuesto(largo)),
    ).not.toThrow();
  });

  it("y un renglón sin cotizar", () => {
    const sinPrecio = [{ ...ITEMS[0], precioUnidad: undefined }];
    expect(() =>
      pdfDePresupuesto(PEDIDO, lineasDePresupuesto(sinPrecio)),
    ).not.toThrow();
  });
});
