import { describe, it, expect } from "vitest";
import { costoDe, paginaDe, cuentaDe } from "@/pages/Admin/cuentaPedido";

/*
  La cuenta de un pedido: qué te costó contra qué cobrás, y la diferencia.

  El COSTO es el precio de lista del catálogo, que es lo que carga el
  proveedor. No se guarda en el pedido: es dato interno y cambia con cada
  lista nueva, así que se lee del catálogo cada vez.

  La PÁGINA es lo que el cliente paga. Si el renglón ya lo tiene —el pedido
  entró con precios— ese manda, porque es lo que se acordó. Si no —un
  presupuesto— se calcula con el precio de hoy más el recargo.
*/
const CATALOGO = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    presentaciones: { unitario: { precio: 10000 } },
  },
  {
    codigo: "B7",
    nombre: "Bengala",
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
  nombre: "Artemisa",
  unidad: "unitario",
  modelo: null,
  cantidad: 2,
  ...extra,
});

describe("costoDe", () => {
  it("es el precio de lista, sin recargo", () => {
    expect(costoDe(renglon(), CATALOGO)).toBe(10000);
  });

  it("respeta el modelo y la forma de venta", () => {
    expect(
      costoDe(
        renglon({ codigo: "B7", unidad: "display", modelo: "rojo" }),
        CATALOGO,
      ),
    ).toBe(12000);
  });

  it("es null si el producto ya no está", () => {
    expect(costoDe(renglon({ codigo: "NADA" }), CATALOGO)).toBeNull();
  });
});

describe("paginaDe", () => {
  it("usa el precio del pedido cuando lo tiene", () => {
    // Es lo que se le dijo al cliente: no se recalcula.
    expect(paginaDe(renglon({ precioUnidad: 13500 }), CATALOGO, 40)).toBe(
      13500,
    );
  });

  it("sin precio en el pedido, usa el de hoy con recargo", () => {
    // Un presupuesto entró sin precios.
    expect(paginaDe(renglon(), CATALOGO, 40)).toBe(14000);
  });

  it("es null si no se puede saber", () => {
    expect(paginaDe(renglon({ codigo: "NADA" }), CATALOGO, 40)).toBeNull();
  });
});

describe("cuentaDe", () => {
  const pedido = (items) => ({ items });

  it("suma costo y página por cantidad", () => {
    // costo 2x10.000 = 20.000; pagina 2x13.500 = 27.000
    const cuenta = cuentaDe(
      pedido([renglon({ precioUnidad: 13500 })]),
      CATALOGO,
      40,
    );
    expect(cuenta.costo).toBe(20000);
    expect(cuenta.pagina).toBe(27000);
  });

  it("la diferencia es lo que te queda", () => {
    const cuenta = cuentaDe(
      pedido([renglon({ precioUnidad: 13500 })]),
      CATALOGO,
      40,
    );
    expect(cuenta.diferencia).toBe(7000);
  });

  it("el porcentaje es la diferencia sobre el costo", () => {
    // 7.000 sobre 20.000 = 35%
    const cuenta = cuentaDe(
      pedido([renglon({ precioUnidad: 13500 })]),
      CATALOGO,
      40,
    );
    expect(cuenta.porcentaje).toBe(35);
  });

  it("con costo cero no divide por cero", () => {
    const sinCosto = [{ ...renglon({ codigo: "NADA", precioUnidad: 5000 }) }];
    expect(cuentaDe(pedido(sinCosto), CATALOGO, 40).porcentaje).toBeNull();
  });

  it("avisa cuando falta un costo", () => {
    // Una diferencia calculada sobre un costo incompleto miente a favor.
    const dos = [renglon(), renglon({ codigo: "NADA" })];
    expect(cuentaDe(pedido(dos), CATALOGO, 40).completo).toBe(false);
  });

  it("sin renglones no inventa números", () => {
    expect(cuentaDe(pedido([]), CATALOGO, 40)).toMatchObject({
      costo: 0,
      pagina: 0,
      diferencia: 0,
      porcentaje: null,
    });
  });

  it("no explota con un pedido vacío", () => {
    expect(cuentaDe(undefined, CATALOGO, 40).costo).toBe(0);
  });
});
