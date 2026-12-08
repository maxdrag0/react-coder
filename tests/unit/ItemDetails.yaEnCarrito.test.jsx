// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartContext } from "@/contexts/cart/CartContext";
import ItemDetails from "@/components/ItemDetails/ItemDetails";

const SIMPLE = {
  codigo: "A12",
  nombre: "Torta 100 tiros",
  presentaciones: {
    unitario: { precio: 8000 },
    display: { precio: 15000, unidades: 5 },
  },
};

const montar = (cartList) =>
  render(
    <MemoryRouter>
      <CartContext.Provider value={{ addToCart: vi.fn(), cartList }}>
        <ItemDetails item={SIMPLE} />
      </CartContext.Provider>
    </MemoryRouter>,
  );

const renglon = (cantidad, unidad, modeloEtiqueta = null) => ({
  clave: `A12__${modeloEtiqueta ?? ""}__${unidad}`,
  codigo: "A12",
  cantidad,
  unidad,
  modeloEtiqueta,
});

describe("ItemDetails: lo que ya hay en el carrito", () => {
  it("avisa cuántas hay de este producto", () => {
    montar([renglon(2, "unitario")]);
    expect(screen.getByText(/ya tenés/i).textContent).toContain("2");
  });

  it("con un solo renglón no desglosa nada", () => {
    montar([renglon(2, "unitario")]);
    expect(screen.queryByRole("list", { name: /carrito/i })).toBeNull();
  });

  it("con varios renglones dice de qué es cada uno", () => {
    /*
      Dos displays y tres unidades son cinco renglones de pedido distintos:
      un "5" solo haría agregar de más o de menos.
    */
    montar([renglon(3, "unitario"), renglon(2, "display")]);

    const lista = screen.getByRole("list", { name: /carrito/i });
    expect(lista.textContent).toMatch(/3.*unidad/i);
    expect(lista.textContent).toMatch(/2.*display/i);
  });

  it("nombra el modelo cuando lo hay", () => {
    montar([renglon(1, "unitario", "Rojo"), renglon(4, "unitario", "Verde")]);
    const lista = screen.getByRole("list", { name: /carrito/i });
    expect(lista.textContent).toContain("Rojo");
    expect(lista.textContent).toContain("Verde");
  });

  it("deja ir al carrito desde ahí", () => {
    montar([renglon(2, "unitario")]);
    expect(screen.getByRole("link", { name: /ver el carrito/i })).toHaveAttribute(
      "href",
      "/carrito",
    );
  });

  it("con el carrito vacío no dice nada", () => {
    montar([]);
    expect(screen.queryByText(/ya tenés/i)).toBeNull();
  });

  it("no cuenta otros productos", () => {
    montar([{ clave: "B7__", codigo: "B7", cantidad: 9, unidad: "unitario" }]);
    expect(screen.queryByText(/ya tenés/i)).toBeNull();
  });
});
