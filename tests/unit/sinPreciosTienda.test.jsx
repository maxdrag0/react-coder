// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartContext } from "@/contexts/cart/CartContext";

/*
  Con el modo presupuesto prendido, la tienda no muestra NINGÚN importe. Pero
  sigue mostrando el producto entero y sigue dejando elegir cómo se compra:
  hay que saber qué piden, aunque no haya precio.

  Tres estados, no dos: `null` es "todavía no se sabe", y ahí no se dibuja ni
  el precio ni "Consultar precio". Mostrar un precio durante medio segundo y
  después esconderlo es justo lo que el modo viene a evitar.
*/
const usePreciosMock = vi.fn();
vi.mock("@/contexts/precios/usePrecios", () => ({
  usePrecios: () => usePreciosMock(),
}));

vi.mock("@/contexts/cart/useCart", () => ({
  useCart: () => ({
    addItem: vi.fn(),
    cartList: [],
    total: 0,
    removeList: vi.fn(),
    actualizarPrecio: vi.fn(),
    deleteItem: vi.fn(),
    cantidadItems: 0,
  }),
}));

const { default: Item } = await import("@/components/Item/Item");
const { default: ItemDetails } = await import(
  "@/components/ItemDetails/ItemDetails"
);
const { default: CarritoCard } = await import(
  "@/components/CarritoCard/CarritoCard"
);
const { default: FiltrosProductos } = await import(
  "@/components/FiltrosProductos/FiltrosProductos"
);

const PRODUCTO = {
  codigo: "A1",
  nombre: "Torta 100 tiros",
  categoria: "Tortas",
  estado: "activo",
  fotoUrl: "https://example.com/a.jpg",
  presentaciones: {
    unitario: { precio: 18000 },
    display: { precio: 95000, unidades: 6 },
  },
};

const sinPrecios = (valor) => usePreciosMock.mockReturnValue({ sinPrecios: valor });

const enRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => usePreciosMock.mockReset());

describe("La tarjeta del catálogo", () => {
  it("con el modo prendido dice Consultar precio y ningún número", () => {
    sinPrecios(true);
    enRouter(<Item item={PRODUCTO} />);

    expect(screen.getByText(/consultar precio/i)).toBeInTheDocument();
    expect(screen.queryByText(/18\.000/)).toBeNull();
    expect(screen.queryByText(/95\.000/)).toBeNull();
  });

  it("sigue mostrando el producto", () => {
    // El catálogo se mira igual: lo que falta es el importe, no el producto.
    sinPrecios(true);
    enRouter(<Item item={PRODUCTO} />);
    expect(screen.getByText("Torta 100 tiros")).toBeInTheDocument();
  });

  it("mientras no se sabe, no dibuja ni el precio ni el cartel", () => {
    sinPrecios(null);
    const { container } = enRouter(<Item item={PRODUCTO} />);

    expect(screen.queryByText(/consultar precio/i)).toBeNull();
    expect(container.querySelector(".precio")).toBeNull();
  });

  it("con el modo apagado muestra el precio como siempre", () => {
    sinPrecios(false);
    enRouter(<Item item={PRODUCTO} />);
    expect(screen.getByText(/18\.000/)).toBeInTheDocument();
  });
});

describe("La ficha del producto", () => {
  it("no muestra el precio de cada forma de venta", () => {
    sinPrecios(true);
    enRouter(<ItemDetails item={PRODUCTO} />);

    expect(screen.queryByText(/18\.000/)).toBeNull();
    expect(screen.queryByText(/95\.000/)).toBeNull();
  });

  it("pero deja elegir unidad o display igual", () => {
    // Es lo que hace útil al presupuesto: saber QUÉ te piden.
    sinPrecios(true);
    enRouter(<ItemDetails item={PRODUCTO} />);

    // Por rol y no por nombre: "Display · trae 6 unidades" tambien dice
    // "unidades", asi que buscar /unidad/i encuentra los dos.
    const opciones = screen.getAllByRole("radio");
    expect(opciones).toHaveLength(2);
    expect(opciones.map((o) => o.value)).toEqual(["unitario", "display"]);
  });

  it("y deja agregar al carrito", () => {
    sinPrecios(true);
    enRouter(<ItemDetails item={PRODUCTO} />);
    expect(
      screen.getByRole("button", { name: /agregar al carrito/i }),
    ).toBeInTheDocument();
  });

  it("no muestra el subtotal", () => {
    sinPrecios(true);
    enRouter(<ItemDetails item={PRODUCTO} />);
    expect(screen.queryByText(/subtotal/i)).toBeNull();
  });
});

describe("El renglón del carrito", () => {
  const ITEM = {
    clave: "A1__unitario",
    codigo: "A1",
    nombre: "Torta 100 tiros",
    unidad: "unitario",
    precioElegido: 18000,
    cantidad: 2,
  };

  it("no muestra el precio por unidad ni el subtotal", () => {
    // El carrito vive en el navegador y guarda el precio que se vio. Si no
    // se esconde acá, el modo presupuesto se filtra por la puerta de atrás.
    sinPrecios(true);
    enRouter(<CarritoCard item={ITEM} />);

    expect(screen.queryByText(/18\.000/)).toBeNull();
    expect(screen.queryByText(/36\.000/)).toBeNull();
  });

  it("sigue diciendo qué es y cuánto", () => {
    sinPrecios(true);
    enRouter(<CarritoCard item={ITEM} />);
    expect(screen.getByText(/Torta 100 tiros/)).toBeInTheDocument();
  });
});

describe("El panel de filtros", () => {
  const props = {
    categorias: ["Tortas"],
    categoria: null,
    onCategoria: vi.fn(),
    marcas: [],
    marcasElegidas: [],
    onMarca: vi.fn(),
    conteoMarcas: {},
    precioMin: 0,
    precioMax: 95000,
    rango: [0, 95000],
    onRango: vi.fn(),
    cantidad: 1,
    onLimpiar: vi.fn(),
  };

  it("sin precios no ofrece filtrar por precio", () => {
    // Filtrar por algo que no se ve no es un filtro.
    sinPrecios(true);
    render(<FiltrosProductos {...props} />);
    expect(screen.queryByText("Precio")).toBeNull();
  });

  it("con precios lo ofrece como siempre", () => {
    sinPrecios(false);
    render(<FiltrosProductos {...props} />);
    expect(screen.getByText("Precio")).toBeInTheDocument();
  });
});
