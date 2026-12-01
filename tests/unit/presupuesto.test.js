import { describe, it, expect } from "vitest";
import {
  precioDeHoy,
  estimadoDeHoy,
  esPresupuesto,
} from "@/pages/Admin/presupuesto";

/*
  El panel presupuesta con los precios DE HOY, no con los del día del pedido.

  Es el flujo real: entra un presupuesto, Max actualiza la lista del
  proveedor, y RECIÉN DESPUÉS contacta. Un precio congelado del día del
  pedido sería justo el que ya no vale.

  El precio sale del catálogo PUBLICADO, que ya trae el margen adentro: el
  costo vive en su propia colección y no pasa por acá.
*/
const CATALOGO = [
  {
    codigo: "A12",
    nombre: "Torta 100 tiros",
    presentaciones: { unitario: { precio: 10000 }, display: { precio: 50000 } },
  },
  {
    codigo: "B7",
    nombre: "Bengala de humo",
    modelos: [
      {
        id: "rojo",
        etiqueta: "Rojo",
        presentaciones: { display: { precio: 12000 } },
      },
    ],
  },
];

const renglon = (extra = {}) => ({
  codigo: "A12",
  unidad: "unitario",
  modelo: null,
  cantidad: 2,
  ...extra,
});

describe("esPresupuesto", () => {
  it("lo es cuando el pedido lo dice", () => {
    expect(esPresupuesto({ presupuesto: true })).toBe(true);
  });

  it("un pedido viejo, de antes del modo, no lo es", () => {
    expect(esPresupuesto({ total: 45000 })).toBe(false);
    expect(esPresupuesto({})).toBe(false);
  });
});

describe("precioDeHoy", () => {
  it("devuelve el precio publicado de hoy", () => {
    expect(precioDeHoy(renglon(), CATALOGO)).toBe(10000);
  });

  it("respeta la forma de venta que pidieron", () => {
    expect(precioDeHoy(renglon({ unidad: "display" }), CATALOGO)).toBe(50000);
  });

  it("y el modelo", () => {
    expect(
      precioDeHoy(
        renglon({ codigo: "B7", unidad: "display", modelo: "rojo" }),
        CATALOGO,
        0,
      ),
    ).toBe(12000);
  });

  it("devuelve null si el producto ya no está en el catálogo", () => {
    // Pasa: se presupuesta algo que después se borra. No puede romper la fila.
    expect(precioDeHoy(renglon({ codigo: "NADA" }), CATALOGO)).toBeNull();
  });

  it("devuelve null si esa forma de venta ya no tiene precio", () => {
    expect(precioDeHoy(renglon({ unidad: "bulto" }), CATALOGO)).toBeNull();
  });
});

describe("estimadoDeHoy", () => {
  const pedido = (items) => ({ presupuesto: true, items });

  it("suma el precio de hoy por la cantidad", () => {
    // 2 x 10.000 = 20.000
    expect(estimadoDeHoy(pedido([renglon()]), CATALOGO)).toEqual({
      total: 20000,
      completo: true,
    });
  });

  it("suma varios renglones", () => {
    const dos = [
      renglon(),
      renglon({ codigo: "B7", unidad: "display", modelo: "rojo", cantidad: 1 }),
    ];
    expect(estimadoDeHoy(pedido(dos), CATALOGO).total).toBe(32000);
  });

  it("avisa que está incompleto si falta un precio", () => {
    // Un total que silenciosamente deja afuera un renglón es peor que no
    // dar ninguno: se cotiza de menos sin saberlo.
    const dos = [renglon(), renglon({ codigo: "NADA" })];
    expect(estimadoDeHoy(pedido(dos), CATALOGO)).toEqual({
      total: 20000,
      completo: false,
    });
  });

  it("sin renglones no inventa un total", () => {
    expect(estimadoDeHoy(pedido([]), CATALOGO)).toEqual({
      total: null,
      completo: true,
    });
  });

  it("no explota con un pedido sin items", () => {
    expect(estimadoDeHoy({ presupuesto: true }, CATALOGO).total).toBeNull();
  });
});
