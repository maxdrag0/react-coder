// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PreciosContext } from "@/contexts/precios/PreciosContext";
import { CartContext } from "@/contexts/cart/CartContext";

/*
  EL AVISO DE QUE LOS PRECIOS PUEDEN CAMBIAR.

  En pirotecnia la lista del proveedor se mueve durante la temporada, y el
  pedido se arma SIN PAGAR —Max contacta después para coordinar—. Entre
  que alguien manda el pedido y se cierra la venta, el precio puede no ser
  el mismo. Eso hay que decirlo donde se ve el precio, antes, y no por
  teléfono.

  Va en los dos lugares donde hay precios a la vista: la grilla del
  catálogo y la ficha del producto.
*/

const PRODUCTO = {
  codigo: "A12",
  nombre: "Torta 100 tiros",
  estado: "activo",
  presentaciones: { unitario: { precio: 8000 } },
};

vi.mock("@/hooks/useProducts", () => ({
  useProducts: () => ({ items: [PRODUCTO], loading: false }),
}));

vi.mock("@/components/ItemListContainer/ItemListContainer", () => ({
  default: () => <p>la grilla</p>,
}));

const { default: AvisoPrecios } = await import(
  "@/components/common/AvisoPrecios/AvisoPrecios"
);
const { default: Products } = await import("@/pages/Products/Products");
const { default: ItemDetails } = await import(
  "@/components/ItemDetails/ItemDetails"
);

const conPrecios = (sinPrecios, ui) =>
  render(
    <MemoryRouter>
      <PreciosContext.Provider value={{ sinPrecios, sello: null }}>
        <CartContext.Provider value={{ addToCart: vi.fn(), cartList: [] }}>
          {ui}
        </CartContext.Provider>
      </PreciosContext.Provider>
    </MemoryRouter>,
  );

const aviso = () => screen.queryByText(/pueden sufrir modificaciones/i);

describe("AvisoPrecios", () => {
  it("avisa que los precios pueden cambiar", () => {
    conPrecios(false, <AvisoPrecios />);
    expect(aviso()).toBeInTheDocument();
  });

  it("no grita: va en minúscula", () => {
    /*
      Max lo escribió en mayúsculas, como viene en las listas del
      proveedor. En una pantalla eso se lee como un grito y hay lectores
      de pantalla que lo deletrean. El aviso tiene que estar, no imponerse
      sobre el producto.
    */
    conPrecios(false, <AvisoPrecios />);
    const texto = aviso().textContent;
    expect(texto).not.toBe(texto.toUpperCase());
  });

  it("con el modo presupuesto NO aparece", () => {
    // No hay ningún precio a la vista sobre el que avisar.
    conPrecios(true, <AvisoPrecios />);
    expect(aviso()).toBeNull();
  });

  it("mientras no se sabe si hay precios, tampoco", () => {
    // null es "la config todavía no llegó": mostrar el aviso y después
    // esconderlo es lo que el modo presupuesto viene a evitar.
    conPrecios(null, <AvisoPrecios />);
    expect(aviso()).toBeNull();
  });
});

describe("El aviso en la ficha del producto", () => {
  it("está, junto al precio", () => {
    conPrecios(false, <ItemDetails item={PRODUCTO} />);
    expect(aviso()).toBeInTheDocument();
  });

  it("y no cuando la tienda no muestra precios", () => {
    conPrecios(true, <ItemDetails item={PRODUCTO} />);
    expect(aviso()).toBeNull();
  });
});

describe("El aviso en el catálogo", () => {
  it("está arriba de la grilla, donde se ven todos los precios", () => {
    conPrecios(false, <Products />);
    expect(aviso()).toBeInTheDocument();
  });

  it("y tampoco está en modo presupuesto", () => {
    conPrecios(true, <Products />);
    expect(aviso()).toBeNull();
  });
});
