// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import TablaPedidos from "@/pages/Admin/TablaPedidos";

/*
  CANCELAR Y ELIMINAR SIN ENTRAR A GESTIONAR.

  Cuando ya sabés que un pedido se cayó, abrir la pantalla entera para
  mover un select es un viaje de ida y vuelta por cada uno.

  Son dos cosas distintas y por eso son dos botones: CANCELADO es una venta
  que no se concretó y hay que poder mirarla después —cuántas se caen, de
  quién—, y ELIMINAR borra, que no se deshace.
*/
const PEDIDO = {
  id: "ORD-1",
  date: "2026-11-16T12:00:00.000Z",
  estado: "nuevo",
  total: 20000,
  buyer: { name: "Ana", email: "a@t.com", telefono: "1123456789" },
  envio: { direccion: "San Martín 742", ciudad: "Córdoba" },
  items: [{ codigo: "A12", nombre: "Torta", unidad: "unitario", cantidad: 1 }],
};

const onCancelar = vi.fn();
const onEliminar = vi.fn();

const montar = (pedido = PEDIDO, props = {}) =>
  render(
    <MemoryRouter>
      <TablaPedidos
        pedidos={[pedido]}
        productos={[]}
        onCancelar={onCancelar}
        onEliminar={onEliminar}
        {...props}
      />
    </MemoryRouter>,
  );

beforeEach(() => {
  onCancelar.mockReset();
  onEliminar.mockReset();
});

describe("TablaPedidos: acciones de la fila", () => {
  it("se puede cancelar sin entrar a gestionar", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(screen.getByRole("button", { name: /cancelar/i }));

    expect(onCancelar).toHaveBeenCalledWith(PEDIDO);
  });

  it("y eliminar", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(screen.getByRole("button", { name: /eliminar/i }));

    expect(onEliminar).toHaveBeenCalledWith(PEDIDO);
  });

  it("un pedido ya cancelado no se vuelve a cancelar", async () => {
    // El botón no tiene nada que hacer y ocupa lugar en la fila.
    montar({ ...PEDIDO, estado: "cancelado" });
    expect(screen.queryByRole("button", { name: /cancelar/i })).toBeNull();
  });

  it("pero sí se puede eliminar", async () => {
    montar({ ...PEDIDO, estado: "cancelado" });
    expect(
      screen.getByRole("button", { name: /eliminar/i }),
    ).toBeInTheDocument();
  });

  it("gestionar sigue estando, y lleva al pedido", () => {
    montar();
    expect(screen.getByRole("link", { name: /gestionar/i })).toHaveAttribute(
      "href",
      "/admin/pedido/ORD-1",
    );
  });

  it("sin los callbacks no aparecen los botones", () => {
    /*
      La tabla se usa en más de un lado. Un botón de borrar que no borra
      nada es peor que no tenerlo.
    */
    montar(PEDIDO, { onCancelar: undefined, onEliminar: undefined });
    expect(screen.queryByRole("button", { name: /cancelar/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /eliminar/i })).toBeNull();
  });

  it("los tres conviven en la misma celda", async () => {
    montar();
    const celda = screen.getByRole("link", { name: /gestionar/i }).closest("td");
    expect(within(celda).getByRole("button", { name: /cancelar/i })).toBeInTheDocument();
    expect(within(celda).getByRole("button", { name: /eliminar/i })).toBeInTheDocument();
  });
});
