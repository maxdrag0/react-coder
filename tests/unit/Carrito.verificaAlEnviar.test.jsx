// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

/*
  EL PEDIDO QUE VOLVIA CON 403 DESPUES DE VERIFICAR.

  Quien verifica el mail lo hace en OTRA pestaña, con el link del correo.
  El token que tiene la pestaña de la tienda es el de cuando inicio sesion,
  y ahi el mail figura sin verificar: el servidor lo rechazaba aunque
  estuviera verificado de verdad. Cerrar sesion y volver a entrar lo
  arreglaba —eso pide un token nuevo—, que es justo lo que no se le puede
  pedir a alguien con el carrito lleno.

  Por eso antes de mandar se vuelve a preguntar.
*/
const enviarOrden = vi.fn();
const refrescarVerificacion = vi.fn();
let verificado = false;

vi.mock("@/services/api/ordenes", () => ({
  enviarOrden: (...a) => enviarOrden(...a),
}));

vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => ({
    user: { uid: "ana", email: "ana@mail.com", displayName: "Ana" },
    verificado,
    refrescarVerificacion: (...a) => refrescarVerificacion(...a),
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

vi.mock("@/contexts/precios/usePrecios", () => ({
  usePrecios: () => ({ sinPrecios: false }),
}));

const ITEM = {
  clave: "A12____unitario",
  codigo: "A12",
  nombre: "Artemisa",
  unidad: "unitario",
  modelo: null,
  cantidad: 1,
  precioElegido: 14000,
};

vi.mock("@/contexts/cart/useCart", () => ({
  useCart: () => ({
    cartList: [ITEM],
    total: 14000,
    removeList: vi.fn(),
    actualizarPrecio: vi.fn(),
    deleteItem: vi.fn(),
  }),
}));

const { default: Carrito } = await import("@/pages/Carrito/Carrito");

const montar = () =>
  render(
    <MemoryRouter>
      <Carrito />
    </MemoryRouter>,
  );

const botonEnviar = () =>
  screen.getByRole("button", { name: /enviar pedido|pedir presupuesto/i });

beforeEach(() => {
  enviarOrden.mockReset().mockResolvedValue({ id: "ORD-1" });
  refrescarVerificacion.mockReset().mockResolvedValue(false);
  verificado = false;
});

describe("antes de mandar el pedido", () => {
  it("si ya figura verificado, no molesta a Firebase", async () => {
    // Una consulta de más por cada pedido, para nada.
    verificado = true;
    const usuario = userEvent.setup();
    montar();

    await usuario.click(botonEnviar());

    await waitFor(() => expect(enviarOrden).toHaveBeenCalled());
    expect(refrescarVerificacion).not.toHaveBeenCalled();
  });

  it("si figura sin verificar, vuelve a preguntar", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(botonEnviar());

    await waitFor(() => expect(refrescarVerificacion).toHaveBeenCalled());
  });

  it("y si ya estaba verificado, el pedido SALE", async () => {
    /*
      ES EL CASO QUE FALLABA: verificaste hace un minuto, la pantalla
      todavía no se enteró, y el pedido tiene que entrar igual.
    */
    refrescarVerificacion.mockResolvedValue(true);
    const usuario = userEvent.setup();
    montar();

    await usuario.click(botonEnviar());

    await waitFor(() => expect(enviarOrden).toHaveBeenCalled());
  });

  it("si de verdad falta verificar, no se manda y se explica", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(botonEnviar());

    await waitFor(() =>
      expect(screen.getByText(/no pudimos confirmar tu email/i)).toBeInTheDocument(),
    );
    expect(enviarOrden).not.toHaveBeenCalled();
  });

  it("y el botón vuelve a quedar usable", async () => {
    // Sin esto queda en "Procesando..." para siempre y hay que recargar.
    const usuario = userEvent.setup();
    montar();

    await usuario.click(botonEnviar());

    await waitFor(() => expect(botonEnviar()).toBeEnabled());
  });
});
