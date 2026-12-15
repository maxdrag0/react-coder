// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartContext } from "@/contexts/cart/CartContext";
import { PreciosContext } from "@/contexts/precios/PreciosContext";

/*
  EL ENVÍO NO ESTÁ ADENTRO DEL TOTAL, y hay que decirlo ANTES de enviar.

  Es la única sorpresa posible de esta pantalla: alguien suma los
  productos, ve el mismo número abajo y da por hecho que eso es todo lo
  que va a pagar. Enterarse después —por teléfono, con el pedido ya
  hecho— es la peor forma de enterarse, y es la que hace que una venta se
  caiga sobre el final.

  También dice "envío o retiro": no todos quieren que se lo manden, y
  nombrar las dos opciones evita la pregunta.
*/

vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => ({ user: null, verificado: false, loading: false }),
}));

const { default: Carrito } = await import("@/pages/Carrito/Carrito");

const ITEM = {
  clave: "A12__unitario",
  codigo: "A12",
  nombre: "Torta 100 tiros",
  cantidad: 1,
  unidad: "unitario",
  precioElegido: 8000,
};

const montar = (sinPrecios = false) =>
  render(
    <MemoryRouter>
      <PreciosContext.Provider value={{ sinPrecios, sello: null }}>
        <CartContext.Provider
          value={{
            cartList: [ITEM],
            total: 8000,
            cantidadItems: 1,
            updateQuantity: vi.fn(),
            deleteItem: vi.fn(),
            removeList: vi.fn(),
            actualizarPrecio: vi.fn(),
          }}
        >
          <Carrito />
        </CartContext.Provider>
      </PreciosContext.Provider>
    </MemoryRouter>,
  );

describe("El carrito avisa que el envío no está incluido", () => {
  it("lo dice con el precio a la vista", () => {
    montar(false);
    expect(screen.getByText(/el precio no incluye el envío/i)).toBeInTheDocument();
  });

  it("y en modo presupuesto lo dice del presupuesto", () => {
    montar(true);
    expect(
      screen.getByText(/el presupuesto no incluye el envío/i),
    ).toBeInTheDocument();
  });

  it("ofrece envío O RETIRO, que no todos quieren que se lo manden", () => {
    montar(false);
    expect(screen.getByText(/env[íi]o o retiro/i)).toBeInTheDocument();
  });

  it("y sigue diciendo que lo vamos a contactar", () => {
    // Sin eso, alguien manda el pedido y se queda esperando una pantalla
    // de pago que no existe.
    montar(false);
    expect(screen.getByText(/te contactamos/i)).toBeInTheDocument();
  });
});
