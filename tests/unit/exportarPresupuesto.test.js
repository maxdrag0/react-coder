import { describe, it, expect } from "vitest";
import {
  aCsvPresupuesto,
  nombreDePresupuesto,
} from "@/pages/Admin/exportarPresupuesto";

/*
  EL PRESUPUESTO ES EL ÚNICO ARCHIVO QUE SALE DE ACÁ HACIA EL CLIENTE.

  Todo lo demás que exporta el panel lo lee Max. Esto se lo manda a una
  persona, así que no puede llevar ni el costo ni el porcentaje: el precio
  de página y nada más. Si alguna vez se filtran, se filtran por acá.

  Una fila por producto —es lo que la persona quiere revisar— y el total
  abajo, que es lo que va a mirar primero.
*/
const ITEMS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    unidad: "unitario",
    modelo: null,
    modeloEtiqueta: null,
    cantidad: 2,
    precioUnidad: 14000,
    subtotal: 28000,
  },
  {
    codigo: "B7",
    nombre: "Bengala de humo",
    unidad: "display",
    modelo: "rojo",
    modeloEtiqueta: "Rojo",
    cantidad: 3,
    precioUnidad: 16200,
    subtotal: 48600,
  },
];

const PEDIDO = {
  id: "ORD-1",
  date: "2026-11-16T12:00:00.000Z",
  presupuesto: true,
  buyer: { name: "Ana Pérez", email: "ana@mail.com", telefono: "1123456789" },
  envio: { direccion: "San Martín 742", ciudad: "Córdoba" },
};

const lineas = (csv) => csv.replace(new RegExp("^\uFEFF"), "").trim().split("\n");
const columnas = (linea) => linea.split(";");

describe("aCsvPresupuesto", () => {
  it("una fila por producto", () => {
    const filas = lineas(aCsvPresupuesto(PEDIDO, ITEMS));
    // Encabezado del documento, la fila de títulos, dos productos, el total.
    expect(filas.filter((l) => l.startsWith("Artemisa"))).toHaveLength(1);
    expect(filas.filter((l) => l.includes("Bengala"))).toHaveLength(1);
  });

  it("lleva producto, precio, cantidad y el total del renglón", () => {
    const csv = aCsvPresupuesto(PEDIDO, ITEMS);
    const fila = lineas(csv).find((l) => l.startsWith("Artemisa"));
    expect(columnas(fila)).toEqual(["Artemisa (Unidad)", "14000", "2", "28000"]);
  });

  it("el modelo entra en el nombre, que es lo que distingue el renglón", () => {
    const csv = aCsvPresupuesto(PEDIDO, ITEMS);
    const fila = lineas(csv).find((l) => l.includes("Bengala"));
    expect(columnas(fila)[0]).toBe("Bengala de humo (Rojo, Display)");
  });

  it("recalcula el total del renglón y no copia el guardado", () => {
    /*
      El guardado puede estar viejo: la pantalla edita cantidad y precio, y
      un presupuesto que no coincide consigo mismo es peor que no mandarlo.
    */
    const desfasado = [{ ...ITEMS[0], subtotal: 999 }];
    const fila = lineas(aCsvPresupuesto(PEDIDO, desfasado)).find((l) =>
      l.startsWith("Artemisa"),
    );
    expect(columnas(fila)[3]).toBe("28000");
  });

  it("la suma total va abajo", () => {
    // 28.000 + 48.600 = 76.600
    const filas = lineas(aCsvPresupuesto(PEDIDO, ITEMS));
    expect(filas[filas.length - 1]).toBe("TOTAL;;;76600");
  });

  it("los números van pelados, para que Excel sume la columna", () => {
    // Con "$ 14.000" Excel lo lee como texto y la columna no suma.
    const csv = aCsvPresupuesto(PEDIDO, ITEMS);
    expect(csv).not.toMatch(/\$/);
    expect(csv).not.toMatch(/14\.000/);
  });

  it("empieza con el BOM, o Excel rompe los acentos", () => {
    // Sin él, "Córdoba" se abre como "CÃ³rdoba".
    expect(aCsvPresupuesto(PEDIDO, ITEMS).charCodeAt(0)).toBe(0xfeff);
  });

  it("dice de quién es y de cuándo", () => {
    // Un archivo sin encabezado no se puede mandar: no dice qué es.
    const csv = aCsvPresupuesto(PEDIDO, ITEMS);
    expect(csv).toMatch(/Presupuesto/);
    expect(csv).toMatch(/ORD-1/);
    expect(csv).toMatch(/Ana Pérez/);
  });

  it("NO lleva el costo ni el porcentaje", () => {
    /*
      Lo que importa de todo este archivo. Los renglones pueden traer
      campos de más —vienen del pedido— y acá se eligen uno por uno en vez
      de volcar el objeto.
    */
    const conCosto = [{ ...ITEMS[0], costo: 10000, recargo: 40, margen: 40 }];
    const csv = aCsvPresupuesto(PEDIDO, conCosto);
    expect(csv).not.toMatch(/10000/);
    expect(csv).not.toMatch(/costo/i);
    expect(csv).not.toMatch(/recargo|margen/i);
  });

  it("un renglón sin precio no inventa un número", () => {
    // Pasa en un presupuesto que entró sin precios y todavía no se cotizó.
    const sinPrecio = [{ ...ITEMS[0], precioUnidad: undefined }];
    const fila = lineas(aCsvPresupuesto(PEDIDO, sinPrecio)).find((l) =>
      l.startsWith("Artemisa"),
    );
    expect(columnas(fila)[1]).toBe("");
    expect(columnas(fila)[3]).toBe("");
  });

  it("y entonces el total avisa que está incompleto", () => {
    const sinPrecio = [ITEMS[0], { ...ITEMS[1], precioUnidad: undefined }];
    const csv = aCsvPresupuesto(PEDIDO, sinPrecio);
    expect(csv).toMatch(/falta cotizar/i);
  });

  it("sin renglones no rompe", () => {
    expect(() => aCsvPresupuesto(PEDIDO, [])).not.toThrow();
    expect(aCsvPresupuesto(PEDIDO, [])).toMatch(/TOTAL;;;0/);
  });
});

describe("aCsvPresupuesto con descuento", () => {
  /*
    Si hay descuento, el documento lo DICE: tres renglones al pie —subtotal,
    descuento, total—, porque un total más bajo sin explicación obliga a la
    persona a rehacer la cuenta para entender qué pasó.

    Si no hay, no se menciona. Un "Descuento: 0%" al pie de un presupuesto
    es una pregunta que nadie hizo.
  */
  const conDescuento = (pct) => aCsvPresupuesto({ ...PEDIDO, descuento: pct }, ITEMS);

  it("muestra el subtotal antes de descontar", () => {
    expect(lineas(conDescuento(10)).some((l) => l.startsWith("Subtotal"))).toBe(
      true,
    );
  });

  it("dice qué porcentaje se descontó", () => {
    expect(conDescuento(10)).toMatch(/Descuento.*10/);
  });

  it("y el total ya descontado va al final", () => {
    // 76.600 - 10% = 68.940
    const filas = lineas(conDescuento(10));
    expect(filas[filas.length - 1]).toBe("TOTAL;;;68940");
  });

  it("el renglón del descuento lleva el monto cedido", () => {
    // 76.600 - 68.940 = 7.660
    expect(conDescuento(10)).toMatch(/7660/);
  });

  it("SIN descuento no lo menciona", () => {
    const csv = aCsvPresupuesto(PEDIDO, ITEMS);
    expect(csv).not.toMatch(/descuento/i);
    expect(csv).not.toMatch(/subtotal/i);
  });

  it("un descuento en cero es lo mismo que no tener", () => {
    expect(conDescuento(0)).not.toMatch(/descuento/i);
  });

  it("un descuento inválido no se inventa", () => {
    // Lo que no es un número es cero: cobrar de menos no se nota hasta
    // cerrar la caja.
    expect(conDescuento("diez")).not.toMatch(/descuento/i);
  });
});

describe("nombreDePresupuesto", () => {
  it("lleva el número de pedido y la fecha", () => {
    const nombre = nombreDePresupuesto(PEDIDO, new Date("2026-12-02T10:00:00"));
    expect(nombre).toBe("presupuesto-ORD-1-2026-12-02.csv");
  });

  it("un id con caracteres raros no arma un nombre inválido", () => {
    const nombre = nombreDePresupuesto(
      { id: "a/b c" },
      new Date("2026-12-02T10:00:00"),
    );
    expect(nombre).toBe("presupuesto-a-b-c-2026-12-02.csv");
  });
});
