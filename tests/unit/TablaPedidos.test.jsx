// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TablaPedidos from "@/pages/Admin/TablaPedidos";

const PEDIDO = {
  id: "ORD-1",
  date: "2026-10-07T12:00:00.000Z",
  total: 5000,
  buyer: { name: "Cliente", email: "c@test.com", telefono: "1123456789" },
  items: [{ cantidad: 2, nombre: "Torta 100 tiros", unidad: "display" }],
};

const montar = (pedidos) =>
  render(
    <MemoryRouter>
      <TablaPedidos pedidos={pedidos} />
    </MemoryRouter>,
  );

/*
  La tabla es para MIRAR: el estado se lee de un vistazo y lo que hay que
  hacer se hace en Gestionar. Antes cada fila traia un select y un textarea
  —dos controles por pedido— que en celular convertian cada tarjeta en un
  formulario.
*/
describe("TablaPedidos: estado", () => {
  it("un pedido sin el campo se muestra como Nuevo", () => {
    montar([PEDIDO]);
    expect(screen.getByText("Nuevo")).toBeInTheDocument();
  });

  it("ya no se edita desde la tabla", () => {
    montar([PEDIDO]);
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("marca la fila de un pedido nuevo para que salte a la vista", () => {
    const { container } = montar([PEDIDO]);
    expect(
      container.querySelector("tr.admin-pedido-nuevo"),
    ).toBeInTheDocument();
  });
});

describe("TablaPedidos: gestionar", () => {
  it("lleva a la pantalla del pedido", () => {
    montar([PEDIDO]);
    expect(screen.getByRole("link", { name: /gestionar/i })).toHaveAttribute(
      "href",
      "/admin/pedido/ORD-1",
    );
  });

  it("la nota se ve pero no se escribe acá", () => {
    montar([{ ...PEDIDO, nota: "transfirió el 50%" }]);
    expect(screen.getByText(/transfirió el 50%/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("TablaPedidos: contacto", () => {
  it("el teléfono es un link de WhatsApp con el número normalizado", () => {
    // El link lleva ademas el mensaje del pedido (?text=...), que se prueba
    // en TablaPedidos.envio.test.jsx. Aca lo que importa es el numero.
    montar([PEDIDO]);
    expect(screen.getByRole("link", { name: /1123456789/ })).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/5491123456789"),
    );
  });

  it("marca los pedidos viejos sin teléfono, que no se pueden atender", () => {
    // Los pedidos hechos antes de que el teléfono fuera obligatorio.
    montar([{ ...PEDIDO, buyer: { name: "Viejo", email: "v@test.com" } }]);
    expect(screen.getByText(/sin tel[eé]fono/i)).toBeInTheDocument();
  });

  it("muestra el número sin link si no se puede armar el de WhatsApp", () => {
    // Por el nombre: desde que cada fila tiene el link de Gestionar, "no hay
    // ningun link" dejo de significar "no hay link de WhatsApp".
    montar([{ ...PEDIDO, buyer: { ...PEDIDO.buyer, telefono: "123" } }]);
    expect(screen.queryByRole("link", { name: /123/ })).toBeNull();
    expect(screen.getByText("123")).toBeInTheDocument();
  });
});

describe("TablaPedidos: vacío", () => {
  it("lo dice en vez de mostrar una tabla pelada", () => {
    montar([]);
    expect(screen.getByText(/no hay pedidos/i)).toBeInTheDocument();
  });
});

describe("TablaPedidos: el renglon distingue un modelo de otro", () => {
  /*
    Max pidió tres bengalas de colores distintos y en el panel le salieron
    tres "1x Bengala de humo" idénticos: no había forma de saber qué preparar.
  */
  const CON_MODELOS = {
    ...PEDIDO,
    items: [
      {
        cantidad: 1,
        nombre: "Bengala de humo",
        unidad: "unitario",
        modeloEtiqueta: "Rojo",
      },
      {
        cantidad: 1,
        nombre: "Bengala de humo",
        unidad: "unitario",
        modeloEtiqueta: "Azul",
      },
    ],
  };

  it("nombra el modelo de cada renglon", () => {
    montar([CON_MODELOS]);
    expect(
      screen.getByText("1x Bengala de humo (Rojo, Unidad)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1x Bengala de humo (Azul, Unidad)"),
    ).toBeInTheDocument();
  });

  it("no deja dos renglones iguales cuando los modelos son distintos", () => {
    montar([CON_MODELOS]);
    expect(screen.queryAllByText("1x Bengala de humo (Unidad)")).toHaveLength(
      0,
    );
  });

  it("sigue nombrando la unidad de un producto sin modelos", () => {
    montar([PEDIDO]);
    expect(
      screen.getByText("2x Torta 100 tiros (Display)"),
    ).toBeInTheDocument();
  });
});
