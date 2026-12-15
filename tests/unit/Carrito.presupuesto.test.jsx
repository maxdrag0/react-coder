// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { CartContext } from "@/contexts/cart/CartContext";

/*
  Con el modo presupuesto no hay total que mostrar, y el botón no manda un
  pedido: pide un precio. Decir "Enviar pedido" cuando lo que entra es una
  consulta promete algo que no está pasando.
*/
const usePreciosMock = vi.fn();
vi.mock("@/contexts/precios/usePrecios", () => ({
  usePrecios: () => usePreciosMock(),
}));

vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => ({
    user: {
      uid: "u1",
      email: "c@test.com",
      displayName: "Cliente",
      emailVerified: true,
    },
    isAdmin: false,
    verificado: true,
    refrescarVerificacion: async () => true,
    loading: false,
  }),
}));

vi.mock("@/hooks/usePerfil", () => ({
  usePerfil: () => ({
    perfil: {
      telefono: "1123456789",
      direccion: "San Martín 742",
      ciudad: "Córdoba",
    },
    cargando: false,
    guardar: vi.fn(),
  }),
}));

vi.mock("@/services/api/ordenes", () => ({ enviarOrden: vi.fn() }));

vi.mock("@/components/CarritoCard/CarritoCard", () => ({
  default: ({ item }) => <li>{item.nombre}</li>,
}));

const { default: Carrito } = await import("@/pages/Carrito/Carrito");

const ITEM = {
  clave: "A1__unitario",
  codigo: "A1",
  nombre: "Torta 100 tiros",
  unidad: "unitario",
  modelo: null,
  precioElegido: 18000,
  cantidad: 2,
};

const montar = (sinPrecios) => {
  usePreciosMock.mockReturnValue({ sinPrecios });
  render(
    <MemoryRouter>
      <CartContext.Provider
        value={{
          cartList: [ITEM],
          total: 36000,
          removeList: vi.fn(),
          cantidadItems: 2,
          actualizarPrecio: vi.fn(),
          deleteItem: vi.fn(),
        }}
      >
        <Carrito />
      </CartContext.Provider>
    </MemoryRouter>,
  );
};

beforeEach(() => usePreciosMock.mockReset());

describe("El carrito en modo presupuesto", () => {
  it("no muestra el total", () => {
    montar(true);
    expect(screen.queryByText(/36\.000/)).toBeNull();
    expect(screen.queryByText("Total")).toBeNull();
  });

  it("el botón pide presupuesto, no manda un pedido", () => {
    montar(true);
    expect(
      screen.getByRole("button", { name: /pedir presupuesto/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /enviar pedido/i })).toBeNull();
  });

  it("explica qué va a pasar después", () => {
    // Nadie manda un carrito sin precios sin preguntarse qué sigue. El
    // aviso ahora arranca diciendo que el envío no está incluido, así que
    // lo que se busca es la segunda mitad: el próximo paso.
    montar(true);
    expect(
      screen.getByText(/te lo pasamos y coordinamos/i),
    ).toBeInTheDocument();
  });

  it("con precios funciona como siempre", () => {
    montar(false);
    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /enviar pedido/i }),
    ).toBeInTheDocument();
  });
});

describe("la app le pasa el modo a toda la tienda", () => {
  it("PreciosProvider envuelve la aplicación", () => {
    // Sin esto cada pantalla preguntaría por su cuenta, o peor: ninguna.
    const main = readFileSync("src/main.jsx", "utf8");
    expect(main).toMatch(/<PreciosProvider>/);
  });
});
