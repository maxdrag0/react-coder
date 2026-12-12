import { describe, it, expect } from "vitest";
import {
  loQueFaltaCotizar,
  confirmarPresupuesto,
} from "@/pages/Admin/confirmarPresupuesto";

/*
  DE PRESUPUESTO A PEDIDO: UN SOLO DOCUMENTO, NO DOS.

  La alternativa era crear un pedido nuevo al confirmar y dejar el
  presupuesto como estaba. Se descartó: serían dos ids para la misma venta,
  dos historiales que pueden divergir, y en "Mis pedidos" del cliente
  aparecerían los dos. Si el cliente pide un cambio después, hay que
  adivinar cuál de los dos es el que vale.

  Lo que de verdad cambia al confirmar es OTRA COSA: un presupuesto flota
  con los precios de hoy —ese es el punto, se cotiza al momento de
  contactar— y un pedido tiene un precio ACORDADO que no se puede mover
  solo. Así que confirmar es congelar los precios en los renglones.

  Después de eso, el pedido deja de recalcularse y lo que se acordó queda
  escrito.
*/
const CATALOGO = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    presentaciones: { unitario: { precio: 14000 } },
  },
  {
    codigo: "B7",
    nombre: "Bengala",
    presentaciones: { display: { precio: 16200 } },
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

describe("loQueFaltaCotizar", () => {
  it("con todo cotizable no falta nada", () => {
    expect(loQueFaltaCotizar([renglon()], CATALOGO)).toEqual([]);
  });

  it("nombra el renglón cuyo producto ya no está", () => {
    /*
      Confirmar con un renglón sin precio lo congelaría en cero: un producto
      regalado, escrito y acordado. Mejor no confirmar y decir cuál es.
    */
    const faltan = loQueFaltaCotizar(
      [renglon(), renglon({ codigo: "BORRADO", nombre: "Ya no está" })],
      CATALOGO,
    );
    expect(faltan).toEqual(["Ya no está"]);
  });

  it("un renglón con precio escrito a mano no falta, aunque no esté en el catálogo", () => {
    // Ya tiene precio: no necesita el catálogo para nada.
    const faltan = loQueFaltaCotizar(
      [renglon({ codigo: "BORRADO", precioUnidad: 9000 })],
      CATALOGO,
    );
    expect(faltan).toEqual([]);
  });
});

describe("confirmarPresupuesto", () => {
  it("congela el precio de cada renglón", () => {
    // Después de esto el pedido deja de seguir al catálogo.
    const { items } = confirmarPresupuesto([renglon()], CATALOGO, 0);
    expect(items[0].precioUnidad).toBe(14000);
  });

  it("y su subtotal", () => {
    const { items } = confirmarPresupuesto([renglon()], CATALOGO, 0);
    expect(items[0].subtotal).toBe(28000);
  });

  it("respeta el precio que ya estaba escrito a mano", () => {
    // Es lo que se le dijo al cliente: el catálogo no lo pisa.
    const { items } = confirmarPresupuesto(
      [renglon({ precioUnidad: 12000 })],
      CATALOGO,
      0,
    );
    expect(items[0].precioUnidad).toBe(12000);
  });

  it("el total es la suma de los renglones", () => {
    const dos = [
      renglon(),
      renglon({ codigo: "B7", unidad: "display", cantidad: 1 }),
    ];
    // 2 x 14.000 + 16.200 = 44.200
    expect(confirmarPresupuesto(dos, CATALOGO, 0).total).toBe(44200);
  });

  it("con descuento, el total es el descontado", () => {
    // 28.000 - 10% = 25.200. Es lo que la persona va a pagar.
    expect(confirmarPresupuesto([renglon()], CATALOGO, 10).total).toBe(25200);
  });

  it("el descuento NO se reparte entre los renglones", () => {
    /*
      Queda como un renglón aparte del pedido. Repartirlo ensuciaría los
      precios unitarios con números que no son los de la lista, y el día que
      el cliente pregunte "cuánto sale uno" no habría qué contestarle.
    */
    const { items } = confirmarPresupuesto([renglon()], CATALOGO, 10);
    expect(items[0].precioUnidad).toBe(14000);
  });

  it("deja de ser presupuesto", () => {
    expect(confirmarPresupuesto([renglon()], CATALOGO, 0).presupuesto).toBe(
      false,
    );
  });

  it("y pasa a confirmado", () => {
    // El estado que existe justamente para esto, entre contactado y pagado.
    expect(confirmarPresupuesto([renglon()], CATALOGO, 0).estado).toBe(
      "confirmado",
    );
  });

  it("guarda cuándo se confirmó", () => {
    // El tope del descuento entró como cuarto parámetro: la fecha pasó a
    // ser el quinto.
    const cuando = new Date("2026-12-02T18:00:00.000Z");
    expect(
      confirmarPresupuesto([renglon()], CATALOGO, 0, 0, cuando).confirmadoEn,
    ).toBe("2026-12-02T18:00:00.000Z");
  });

  it("guarda el descuento acordado", () => {
    // Tiene que quedar escrito: es parte de lo que se acordó.
    expect(confirmarPresupuesto([renglon()], CATALOGO, 10).descuento).toBe(10);
  });

  it("no confirma si falta cotizar un renglón", () => {
    const sinPrecio = [renglon({ codigo: "BORRADO", nombre: "Ya no está" })];
    expect(() => confirmarPresupuesto(sinPrecio, CATALOGO, 0)).toThrow();
  });

  it("ni un pedido vacío: no hay nada que confirmar", () => {
    expect(() => confirmarPresupuesto([], CATALOGO, 0)).toThrow();
  });
});
