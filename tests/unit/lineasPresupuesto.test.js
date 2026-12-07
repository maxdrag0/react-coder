import { describe, it, expect } from "vitest";
import { lineasDePresupuesto } from "@/pages/Admin/lineasPresupuesto";

/*
  UN SOLO LUGAR DONDE SE ARMA EL PRESUPUESTO.

  El mismo documento sale en tres formas —el Excel, la hoja imprimible y el
  PDF que se manda por WhatsApp— y las tres tienen que decir exactamente lo
  mismo. Con la cuenta repetida en cada una, alcanza con tocar una para que
  el cliente reciba dos totales distintos del mismo pedido.

  Acá se arman los renglones y los totales; cada formato se ocupa nada más
  de dibujarlos.
*/
const ITEMS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    unidad: "unitario",
    modeloEtiqueta: null,
    cantidad: 2,
    precioUnidad: 14000,
  },
  {
    codigo: "B7",
    nombre: "Bengala",
    unidad: "display",
    modeloEtiqueta: "Rojo",
    cantidad: 3,
    precioUnidad: 16200,
  },
];

describe("lineasDePresupuesto", () => {
  it("una línea por renglón, con el nombre completo", () => {
    const { lineas } = lineasDePresupuesto(ITEMS);
    expect(lineas).toHaveLength(2);
    expect(lineas[0].nombre).toBe("Artemisa (Unidad)");
    expect(lineas[1].nombre).toBe("Bengala (Rojo, Display)");
  });

  it("calcula el total de cada renglón", () => {
    const { lineas } = lineasDePresupuesto(ITEMS);
    expect(lineas[0].subtotal).toBe(28000);
    expect(lineas[1].subtotal).toBe(48600);
  });

  it("el subtotal sale de la cantidad por el precio, no de lo guardado", () => {
    /*
      El guardado puede estar viejo: la pantalla edita cantidad y precio, y
      un presupuesto que no coincide consigo mismo es peor que no mandarlo.
    */
    const { lineas } = lineasDePresupuesto([{ ...ITEMS[0], subtotal: 999 }]);
    expect(lineas[0].subtotal).toBe(28000);
  });

  it("suma el bruto", () => {
    // 28.000 + 48.600
    expect(lineasDePresupuesto(ITEMS).bruto).toBe(76600);
  });

  it("sin descuento, el total es el bruto", () => {
    const r = lineasDePresupuesto(ITEMS);
    expect(r.total).toBe(76600);
    expect(r.hayDescuento).toBe(false);
  });

  it("con descuento, el total es el descontado", () => {
    // 76.600 - 10% = 68.940
    const r = lineasDePresupuesto(ITEMS, 10);
    expect(r.total).toBe(68940);
    expect(r.descuento).toBe(10);
    expect(r.hayDescuento).toBe(true);
  });

  it("y dice cuánto se cedió, que es el número que mira el cliente", () => {
    expect(lineasDePresupuesto(ITEMS, 10).cedido).toBe(7660);
  });

  it("un descuento inválido no se inventa", () => {
    const r = lineasDePresupuesto(ITEMS, "diez");
    expect(r.hayDescuento).toBe(false);
    expect(r.total).toBe(76600);
  });

  it("un renglón sin precio no suma, y queda marcado", () => {
    /*
      Pasa con un presupuesto que entró sin precios. Un total que lo deja
      afuera en silencio cotiza de menos.
    */
    const r = lineasDePresupuesto([
      ITEMS[0],
      { ...ITEMS[1], precioUnidad: undefined },
    ]);
    expect(r.lineas[1].precio).toBeNull();
    expect(r.lineas[1].subtotal).toBeNull();
    expect(r.bruto).toBe(28000);
    expect(r.faltaCotizar).toBe(true);
  });

  it("con todo cotizado no falta nada", () => {
    expect(lineasDePresupuesto(ITEMS).faltaCotizar).toBe(false);
  });

  it("un precio en cero es un precio: puede ser un regalo", () => {
    const r = lineasDePresupuesto([{ ...ITEMS[0], precioUnidad: 0 }]);
    expect(r.faltaCotizar).toBe(false);
    expect(r.lineas[0].subtotal).toBe(0);
  });

  it("sin renglones no inventa nada", () => {
    const r = lineasDePresupuesto([]);
    expect(r.lineas).toEqual([]);
    expect(r.total).toBe(0);
  });

  it("no explota sin argumentos", () => {
    expect(() => lineasDePresupuesto()).not.toThrow();
  });
});
