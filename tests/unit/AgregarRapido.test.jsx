// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CartContext } from "@/contexts/cart/CartContext";
import Item from "@/components/Item/Item";

/*
  AGREGAR DESDE LA GRILLA, SIN ENTRAR AL PRODUCTO.

  Quien compra pirotecnia arma un pedido de muchas cosas chicas. Entrar al
  detalle, elegir, agregar y volver —por cada producto— es el camino largo
  para una decisión que casi siempre ya está tomada al ver la card.

  Pero el atajo solo existe cuando no hay NADA que elegir. Un producto con
  modelos no se puede agregar desde acá: habría que adivinar el color, y un
  pedido con el color equivocado es peor que un click de más.
*/

const addToCart = vi.fn();

const SIMPLE = {
  codigo: "A12",
  nombre: "Torta 100 tiros",
  presentaciones: {
    unitario: { precio: 8000 },
    display: { precio: 15000, unidades: 5 },
  },
};

const SOLO_DISPLAY = {
  codigo: "H02",
  nombre: "Bengala de humo",
  presentaciones: { display: { precio: 15250, unidades: 6 } },
};

const CON_MODELOS = {
  codigo: "M100",
  nombre: "Mortero",
  modelos: [
    {
      id: "tres",
      etiqueta: "3 pulgadas",
      presentaciones: { unitario: { precio: 8000 } },
    },
    {
      id: "cinco",
      etiqueta: "5 pulgadas",
      presentaciones: { unitario: { precio: 20000 } },
    },
  ],
};

const UN_MODELO = {
  codigo: "M50",
  nombre: "Mortero chico",
  modelos: [
    {
      id: "tres",
      etiqueta: "3 pulgadas",
      presentaciones: { unitario: { precio: 8000 } },
    },
  ],
};

const SIN_PRECIO = { codigo: "X1", nombre: "Sin precio cargado" };

const montar = (item) =>
  render(
    <MemoryRouter>
      <CartContext.Provider value={{ addToCart, cartList: [] }}>
        <Item item={item} />
      </CartContext.Provider>
    </MemoryRouter>,
  );

// "Agregar" pasa a "Agregado" al confirmar: el prefijo comun los toma a
// los dos, y ni "+" ni "-" lo contienen.
const botonAgregar = () => screen.getByRole("button", { name: /agrega/i });
const mas = () => screen.getByRole("button", { name: "+" });
const menos = () => screen.getByRole("button", { name: "-" });

beforeEach(() => addToCart.mockReset());

describe("AgregarRapido: agrega sin entrar al producto", () => {
  it("un click agrega una unidad", async () => {
    const usuario = userEvent.setup();
    montar(SIMPLE);

    await usuario.click(botonAgregar());

    expect(addToCart).toHaveBeenCalledWith(SIMPLE, 1, "unitario", null);
  });

  it("la cantidad se elige en la card", async () => {
    const usuario = userEvent.setup();
    montar(SIMPLE);

    await usuario.click(mas());
    await usuario.click(mas());
    await usuario.click(botonAgregar());

    expect(addToCart).toHaveBeenCalledWith(SIMPLE, 3, "unitario", null);
  });

  it("nunca baja de uno: agregar cero no es agregar", async () => {
    const usuario = userEvent.setup();
    montar(SIMPLE);

    await usuario.click(menos());
    await usuario.click(menos());
    await usuario.click(botonAgregar());

    expect(addToCart).toHaveBeenCalledWith(SIMPLE, 1, "unitario", null);
  });

  it("la cantidad vuelve a uno después de agregar", async () => {
    /*
      Si quedara en 3, el próximo click en el mismo botón agregaría otros 3
      sin que nadie lo pidiera. La card no tiene espacio para un cartel que
      lo explique, así que el estado se reinicia.
    */
    const usuario = userEvent.setup();
    montar(SIMPLE);

    await usuario.click(mas());
    await usuario.click(botonAgregar());
    await usuario.click(botonAgregar());

    expect(addToCart).toHaveBeenLastCalledWith(SIMPLE, 1, "unitario", null);
  });

  it("confirma en el botón que se agregó", async () => {
    // El contador del carrito en la barra sube, pero está lejos del dedo:
    // la confirmación tiene que estar donde pasó la acción.
    const usuario = userEvent.setup();
    montar(SIMPLE);

    await usuario.click(botonAgregar());

    expect(screen.getByText(/agregado/i)).toBeInTheDocument();
  });
});

describe("AgregarRapido: qué presentación agrega", () => {
  it("la primera disponible, que es la unidad cuando la hay", async () => {
    const usuario = userEvent.setup();
    montar(SIMPLE);
    await usuario.click(botonAgregar());
    expect(addToCart.mock.calls[0][2]).toBe("unitario");
  });

  it("un producto que se vende solo por display agrega el display", async () => {
    const usuario = userEvent.setup();
    montar(SOLO_DISPLAY);
    await usuario.click(botonAgregar());
    expect(addToCart).toHaveBeenCalledWith(SOLO_DISPLAY, 1, "display", null);
  });

  it("y lo DICE, porque el número de la card no es el de una unidad", () => {
    montar(SOLO_DISPLAY);
    expect(botonAgregar()).toHaveAccessibleName(/display/i);
  });

  it("con un solo modelo agrega ese modelo, con su etiqueta", async () => {
    /*
      Un modelo solo no es una elección: el detalle tampoco muestra el
      selector. Pero el renglón del carrito tiene que decir "3 pulgadas",
      así que el modelo viaja igual.
    */
    const usuario = userEvent.setup();
    montar(UN_MODELO);
    await usuario.click(botonAgregar());

    expect(addToCart).toHaveBeenCalledWith(
      UN_MODELO,
      1,
      "unitario",
      expect.objectContaining({ id: "tres", etiqueta: "3 pulgadas" }),
    );
  });
});

describe("AgregarRapido: cuándo NO aparece", () => {
  it("con varios modelos no aparece: hay que elegir uno", () => {
    montar(CON_MODELOS);
    expect(screen.queryByRole("button", { name: /agrega/i })).toBeNull();
  });

  it("sin stock no aparece", () => {
    montar({ ...SIMPLE, estado: "sin_stock" });
    expect(screen.queryByRole("button", { name: /agrega/i })).toBeNull();
  });

  it("sin precio cargado no aparece: no se sabe qué se estaría pidiendo", () => {
    montar(SIN_PRECIO);
    expect(screen.queryByRole("button", { name: /agrega/i })).toBeNull();
  });
});

describe("AgregarRapido: no rompe el link al detalle", () => {
  it("el botón queda AFUERA del link", () => {
    /*
      Un <button> adentro de un <a> es HTML inválido: el click dispara los
      dos, así que agregar al carrito también navegaba al detalle.
    */
    montar(SIMPLE);
    const link = screen.getByRole("link", { name: /Torta 100 tiros/ });
    expect(link.querySelector("button")).toBeNull();
  });

  it("y el link sigue llevando al producto", () => {
    montar(SIMPLE);
    expect(
      screen.getByRole("link", { name: /Torta 100 tiros/ }),
    ).toHaveAttribute("href", "/product/A12");
  });
});
