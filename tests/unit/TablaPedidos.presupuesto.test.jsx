// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TablaPedidos from "@/pages/Admin/TablaPedidos";

/*
  El panel es donde se cotiza. Un presupuesto tiene que distinguirse de un
  pedido y mostrar los precios DE HOY: el flujo es actualizar la lista y
  recién después contactar.
*/
const CATALOGO = [
  {
    codigo: "A12",
    nombre: "Torta 100 tiros",
    presentaciones: { unitario: { precio: 10000 } },
  },
];

const PRESUPUESTO = {
  id: "ORD-1",
  date: "2026-11-16T12:00:00.000Z",
  total: null,
  presupuesto: true,
  estado: "nuevo",
  buyer: { name: "Ana", email: "a@t.com", telefono: "1123456789" },
  envio: { direccion: "San Martín 742", ciudad: "Córdoba" },
  items: [
    {
      codigo: "A12",
      nombre: "Torta 100 tiros",
      unidad: "unitario",
      cantidad: 2,
    },
  ],
};

const PEDIDO = {
  ...PRESUPUESTO,
  id: "ORD-2",
  presupuesto: false,
  total: 20000,
  items: [{ ...PRESUPUESTO.items[0], precioUnidad: 10000, subtotal: 20000 }],
};

const montar = (pedido, { productos = CATALOGO, recargo = 40 } = {}) =>
  render(
    <MemoryRouter>
      <TablaPedidos
        pedidos={[pedido]}
        productos={productos}
        recargo={recargo}
      />
    </MemoryRouter>,
  );

describe("TablaPedidos: un presupuesto", () => {
  it("se distingue de un pedido", () => {
    montar(PRESUPUESTO);
    expect(screen.getByText(/presupuesto/i)).toBeInTheDocument();
  });

  it("muestra el precio de HOY por renglón, con el recargo", () => {
    // 10.000 de lista + 40% = 14.000. El pedido no guardó ningún precio.
    montar(PRESUPUESTO);
    expect(screen.getByText(/14\.000/)).toBeInTheDocument();
  });

  it("muestra el total estimado y dice que es de hoy", () => {
    // 2 x 14.000 = 28.000
    montar(PRESUPUESTO);
    expect(screen.getByText(/28\.000/)).toBeInTheDocument();
    expect(screen.getByText(/hoy/i)).toBeInTheDocument();
  });

  it("avisa cuando falta cotizar un renglón", () => {
    // Un total que deja afuera un renglón en silencio cotiza de menos.
    montar({
      ...PRESUPUESTO,
      items: [
        ...PRESUPUESTO.items,
        {
          codigo: "BORRADO",
          nombre: "Ya no está",
          unidad: "unitario",
          cantidad: 1,
        },
      ],
    });
    expect(screen.getByText(/falta/i)).toBeInTheDocument();
  });

  it("no rompe la fila si el producto ya no está", () => {
    montar(PRESUPUESTO, { productos: [] });
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("sin catálogo todavía cargado tampoco rompe", () => {
    montar(PRESUPUESTO, { productos: undefined });
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });
});

describe("TablaPedidos: un pedido normal", () => {
  it("no dice presupuesto", () => {
    montar(PEDIDO);
    expect(screen.queryByText(/presupuesto/i)).toBeNull();
  });

  it("muestra su total, el que se guardó", () => {
    montar(PEDIDO);
    expect(screen.getByText(/20\.000/)).toBeInTheDocument();
  });

  it("y no lo recalcula con los precios de hoy", () => {
    // Un pedido cerrado tiene su precio. Recalcularlo cambiaría lo que se
    // acordó con el cliente.
    montar(PEDIDO);
    expect(screen.queryByText(/28\.000/)).toBeNull();
  });
});
