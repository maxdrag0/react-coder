import { describe, it, expect } from "vitest";
import { enElCarrito } from "@/components/ItemDetails/enElCarrito";

/*
  CUÁNTO DE ESTE PRODUCTO HAY YA EN EL CARRITO.

  Un pedido de pirotecnia se arma en varias vueltas, y el catálogo se
  recorre más de una vez. Sin este dato, volver a un producto no dice si ya
  se agregó, y el resultado es el mismo producto dos veces en el pedido.

  Un mismo producto puede estar en varios renglones a la vez —dos displays
  y tres unidades, o dos colores distintos—, así que no alcanza con un
  número: hay que poder decir de qué.
*/

const RENGLONES = [
  {
    clave: "A12__",
    codigo: "A12",
    cantidad: 2,
    unidad: "unitario",
    modeloEtiqueta: null,
  },
  {
    clave: "A12__display",
    codigo: "A12",
    cantidad: 1,
    unidad: "display",
    modeloEtiqueta: null,
  },
  {
    clave: "B7__rojo",
    codigo: "B7",
    cantidad: 5,
    unidad: "unitario",
    modeloEtiqueta: "Rojo",
  },
];

describe("enElCarrito", () => {
  it("suma todos los renglones de ese producto", () => {
    expect(enElCarrito(RENGLONES, "A12").total).toBe(3);
  });

  it("no cuenta los de otro producto", () => {
    expect(enElCarrito(RENGLONES, "B7").total).toBe(5);
  });

  it("devuelve los renglones, para poder decir de qué son", () => {
    const { renglones } = enElCarrito(RENGLONES, "A12");
    expect(renglones).toHaveLength(2);
    expect(renglones.map((r) => r.unidad)).toEqual(["unitario", "display"]);
  });

  it("un producto que no está da cero y nada", () => {
    const { total, renglones } = enElCarrito(RENGLONES, "NADA");
    expect(total).toBe(0);
    expect(renglones).toEqual([]);
  });

  it("sin carrito tampoco se cae", () => {
    // El componente se monta antes de que el carrito termine de cargar, y
    // en algún test suelto el contexto viene con lo mínimo.
    expect(enElCarrito(undefined, "A12").total).toBe(0);
    expect(enElCarrito(null, "A12").total).toBe(0);
  });

  it("una cantidad rara no contagia NaN al total", () => {
    const sucio = [{ codigo: "A12", cantidad: undefined }];
    expect(enElCarrito(sucio, "A12").total).toBe(0);
  });
});
