// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { act } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link, useLocation } from "react-router-dom";

/*
  BUSCAR UN PRODUCTO Y ENTRAR A SU FICHA.

  EL BUG: buscar "mini", tocar la card y volver a aparecer en /products,
  una y otra vez. No había manera de abrir la ficha de un producto al que
  se llegó por el buscador —y llegar por el buscador es como se llega a un
  producto en un catálogo de cien—. Scrolleando hasta encontrarlo sí
  abría, que es lo que lo hacía parecer cosa del producto.

  Por qué pasaba: el campo del buscador se sincroniza con ?search= de la
  URL. Al entrar a /product/2551 la URL ya no trae ?search=, así que el
  campo se vaciaba; pero el valor con retraso —el del debounce— todavía
  decía "mini", y el efecto que navega lo leía como "alguien acaba de
  escribir mini" y mandaba a /products?search=mini.

  O sea: el efecto no podía distinguir entre "la persona escribió" y "la
  URL cambió sola". Ahora eso es un dato explícito y no algo que se
  deduce comparando valores que corren a distinta velocidad.
*/

vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => ({ user: null, isAdmin: false, loading: false }),
}));

vi.mock("@/components/NavBar/CartMenu/CartMenu", () => ({
  default: () => null,
}));
vi.mock("@/components/NavBar/Logo/Logo", () => ({ default: () => null }));

const { default: NavBar } = await import("@/components/NavBar/NavBar");

function Sonda() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{`${pathname}${search}`}</output>;
}

function montar(ruta = "/products") {
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <NavBar />
      <Sonda />
      <Routes>
        <Route
          path="/products"
          element={<Link to="/product/2551">MINI SHOW BETA</Link>}
        />
        <Route path="/product/:codigo" element={<p>ficha del producto</p>} />
        <Route path="/" element={<p>pantalla de inicio</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const url = () => screen.getByTestId("url").textContent;
const campo = () => screen.getByRole("searchbox", { name: "Buscar productos" });

// Más que los 250 ms del debounce: lo que se prueba es que DESPUÉS de que
// el buscador tuvo su chance, la ficha siga en pie.
const pasaElDebounce = () => act(() => new Promise((r) => setTimeout(r, 400)));

describe("Entrar a una ficha desde el buscador", () => {
  it("se queda en la ficha", async () => {
    const usuario = userEvent.setup();
    montar("/products");

    await usuario.type(campo(), "mini");
    await waitFor(() => expect(url()).toBe("/products?search=mini"));

    await usuario.click(screen.getByRole("link", { name: /MINI SHOW BETA/ }));
    await pasaElDebounce();

    expect(url()).toBe("/product/2551");
    expect(screen.getByText("ficha del producto")).toBeInTheDocument();
  });

  it("también cuando se llega con la búsqueda ya puesta en la URL", async () => {
    // Un link compartido por WhatsApp: /products?search=mini
    const usuario = userEvent.setup();
    montar("/products?search=mini");

    await usuario.click(screen.getByRole("link", { name: /MINI SHOW BETA/ }));
    await pasaElDebounce();

    expect(url()).toBe("/product/2551");
  });

  it("el campo refleja que ya no se está filtrando", async () => {
    const usuario = userEvent.setup();
    montar("/products?search=mini");
    expect(campo()).toHaveValue("mini");

    await usuario.click(screen.getByRole("link", { name: /MINI SHOW BETA/ }));
    await pasaElDebounce();

    expect(campo()).toHaveValue("");
  });
});

describe("Y el buscador sigue funcionando", () => {
  it("escribir desde la ficha lleva al catálogo filtrado", async () => {
    const usuario = userEvent.setup();
    montar("/product/2551");

    await usuario.type(campo(), "torta");

    await waitFor(() => expect(url()).toBe("/products?search=torta"));
  });

  it("borrar el campo saca el filtro", async () => {
    const usuario = userEvent.setup();
    montar("/products?search=mini");

    await usuario.clear(campo());

    await waitFor(() => expect(url()).toBe("/products"));
  });

  it("buscar de nuevo después de haber entrado a una ficha", async () => {
    /*
      La vuelta completa: buscar, entrar, volver a buscar. Si el arreglo
      dejara el campo marcado como "no escrito" para siempre, la segunda
      búsqueda no navegaría y el buscador quedaría muerto.
    */
    const usuario = userEvent.setup();
    montar("/products");

    await usuario.type(campo(), "mini");
    await waitFor(() => expect(url()).toBe("/products?search=mini"));

    await usuario.click(screen.getByRole("link", { name: /MINI SHOW BETA/ }));
    await pasaElDebounce();
    expect(url()).toBe("/product/2551");

    await usuario.type(campo(), "cohete");
    await waitFor(() => expect(url()).toBe("/products?search=cohete"));
  });
});
