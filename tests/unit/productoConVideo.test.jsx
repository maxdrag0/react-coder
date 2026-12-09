// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  waitForElementToBeRemoved,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { CartContext } from "@/contexts/cart/CartContext";

/*
  EL PRODUCTO CON VIDEO TIENE QUE ABRIRSE.

  Max cargó un video de YouTube en "MINI SHOW BETA" y la ficha dejó de
  abrirse: desde el catálogo volvía al catálogo. Este archivo usa el
  documento REAL, leído de producción, y no uno inventado: el producto tiene
  `modelos: []` vacío, `bulto` y `display` en null y una url de YouTube con
  parámetros de más, y cualquiera de esas tres cosas podía ser la causa.
*/

const PRODUCTO = {
  codigo: "2551",
  nombre: 'MINI SHOW "BETA"',
  estado: "activo",
  categoria: "Tortas",
  subcategoria: "100 tiros",
  marca: "Punto Austral",
  duracion: 52,
  descripcion: "Torta de 100 tiros",
  videoUrl:
    "https://www.youtube.com/watch?v=aoO64bYVjN4&embeds_referring_euri=https%3A%2F%2Fpuntoaustralsrl.com.ar%2F",
  // Vacío, no ausente: así lo dejó el panel al guardar.
  modelos: [],
  fotos: ["https://firebasestorage.googleapis.com/foto.jpg"],
  fotoUrl: "https://firebasestorage.googleapis.com/foto.jpg",
  presentaciones: {
    unitario: { precio: 151200 },
    bulto: null,
    display: null,
  },
  compras: 0,
};

const obtenerProductosPorCodigo = vi.fn();

vi.mock("@/services/index.js", () => ({
  services: {
    firebase: {
      obtenerProductosPorCodigo: (...a) => obtenerProductosPorCodigo(...a),
    },
  },
}));

const { default: ProductDetails } = await import(
  "@/pages/ProductDetails/ProductDetails"
);

function Sonda() {
  const { pathname } = useLocation();
  return <output data-testid="url">{pathname}</output>;
}

const montar = () =>
  render(
    <MemoryRouter initialEntries={["/product/2551"]}>
      <Sonda />
      <CartContext.Provider value={{ addToCart: vi.fn(), cartList: [] }}>
        <Routes>
          <Route path="/product/:codigo" element={<ProductDetails />} />
          <Route path="/products" element={<p>Catálogo</p>} />
          <Route path="*" element={<p>Esta página no existe</p>} />
        </Routes>
      </CartContext.Provider>
    </MemoryRouter>,
  );

const url = () => screen.getByTestId("url").textContent;

const terminaDeCargar = () =>
  waitForElementToBeRemoved(() => screen.queryByText(/cargando el producto/i));

beforeEach(() => {
  obtenerProductosPorCodigo.mockReset().mockResolvedValue(PRODUCTO);
});

describe("La ficha de un producto con video", () => {
  it("se abre y muestra el producto", async () => {
    montar();
    expect(await screen.findByText('MINI SHOW "BETA"')).toBeInTheDocument();
  });

  it("no se va a ningún lado", async () => {
    montar();
    await screen.findByText('MINI SHOW "BETA"');
    expect(url()).toBe("/product/2551");
  });

  it("muestra el precio y deja comprar", async () => {
    montar();
    expect(
      await screen.findByRole("button", { name: /agregar al carrito/i }),
    ).toBeInTheDocument();
    // El importe aparece más de una vez —en la forma de venta y en el
    // subtotal—, así que alcanza con que esté.
    expect(screen.getAllByText(/151\.200/).length).toBeGreaterThan(0);
  });
});

describe("Cuando el producto no se puede leer", () => {
  it("se queda en la ficha y lo dice, en vez de mandar a otra página", async () => {
    /*
      ERA EL BUG DE FONDO. El hook navegaba a /not-found ante cualquier
      falla, así que la persona terminaba en otra pantalla sin saber por
      qué —y la propia ficha ya tenía escrito el cartel de "no encontramos
      ese producto", que nunca llegaba a verse.

      Quedarse acá además deja el error a la vista para poder arreglarlo.
    */
    obtenerProductosPorCodigo.mockResolvedValue(null);
    montar();

    // Esperar a que termine de cargar y no al cartel: la navegación vieja
    // salía del mismo turno, así que mirar antes la daría por buena.
    await terminaDeCargar();

    expect(screen.getByText(/no encontramos ese producto/i)).toBeInTheDocument();
    expect(url()).toBe("/product/2551");
  });

  it("y con un error de red también, diciendo cuál fue", async () => {
    /*
      El mensaje del error va a la vista a propósito. Un cartel genérico
      obliga a pedirle a quien lo sufre que abra la consola; con el motivo
      escrito —"permission-denied", "unavailable"— se arregla de una.
    */
    obtenerProductosPorCodigo.mockRejectedValue(new Error("permission-denied"));
    montar();
    await terminaDeCargar();

    expect(screen.getByText(/permission-denied/)).toBeInTheDocument();
    expect(url()).toBe("/product/2551");
  });
});
