// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useSearchParams } from "react-router-dom";

/*
  UN SOLO BUSCADOR, Y LA URL COMO FUENTE DE VERDAD.

  Habia dos campos que buscaban lo mismo: el de la barra de arriba y otro
  adentro de la pagina de productos. Escribir en el de arriba llenaba el de
  abajo, y eso se lee como si la pagina se escribiera sola.

  Peor: la sincronizacion era de ida nomas. Limpiar los filtros desde la
  pagina borraba la busqueda de la URL, pero el campo de la barra se
  quedaba con el texto puesto, diciendo que estabas buscando algo que ya
  no estabas buscando.

  Ahora el termino vive en la URL y la barra lo refleja. Un solo lugar
  donde escribir, un solo lugar donde esta la verdad.
*/
vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => ({ user: null, isAdmin: false, loading: false }),
}));

vi.mock("@/components/NavBar/CartMenu/CartMenu", () => ({
  default: () => null,
}));
vi.mock("@/components/NavBar/Logo/Logo", () => ({ default: () => null }));

const { default: NavBar } = await import("@/components/NavBar/NavBar");

const campo = () => screen.getByRole("searchbox", { name: /buscar/i });

// Una pantalla de mentira que muestra el termino de la URL y lo puede
// borrar, como hace el boton de limpiar filtros de la pagina real.
const Pantalla = () => {
  const [params, setParams] = useSearchParams();
  return (
    <div>
      <span data-testid="en-la-url">{params.get("search") ?? ""}</span>
      <button type="button" onClick={() => setParams({}, { replace: true })}>
        limpiar
      </button>
    </div>
  );
};

const montar = (ruta = "/") =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <NavBar />
      <Routes>
        <Route path="/" element={<p>inicio</p>} />
        <Route path="/products" element={<Pantalla />} />
      </Routes>
    </MemoryRouter>,
  );

const enLaUrl = () => screen.getByTestId("en-la-url").textContent;

describe("el buscador de la barra", () => {
  it("lleva lo escrito a la URL de productos", async () => {
    const usuario = userEvent.setup();
    montar("/");

    await usuario.type(campo(), "torta");

    await waitFor(() => expect(enLaUrl()).toBe("torta"));
  });

  it("al entrar con una busqueda en la URL, la muestra", async () => {
    /*
      Pasa con un link compartido o al recargar: el campo vacio mientras
      la lista esta filtrada hace parecer que faltan productos.
    */
    montar("/products?search=bengala");

    await waitFor(() => expect(campo()).toHaveValue("bengala"));
  });

  it("si la pagina limpia la busqueda, el campo se vacia", async () => {
    /*
      ERA EL BUG. La sincronizacion iba de ida nomas: limpiar los filtros
      borraba el termino de la URL y la barra seguia mostrandolo.
    */
    const usuario = userEvent.setup();
    montar("/products?search=bengala");
    await waitFor(() => expect(campo()).toHaveValue("bengala"));

    await usuario.click(screen.getByRole("button", { name: "limpiar" }));

    await waitFor(() => expect(campo()).toHaveValue(""));
  });

  it("borrar el campo saca la busqueda de la URL", async () => {
    const usuario = userEvent.setup();
    montar("/products?search=bengala");
    await waitFor(() => expect(campo()).toHaveValue("bengala"));

    await usuario.clear(campo());

    await waitFor(() => expect(enLaUrl()).toBe(""));
  });

  it("no se queda en un ida y vuelta consigo mismo", async () => {
    /*
      La barra escribe la URL y la URL escribe la barra: sin un corte, eso
      es un bucle. Se prueba que despues de escribir, el texto queda
      quieto.
    */
    const usuario = userEvent.setup();
    montar("/");

    await usuario.type(campo(), "torta");
    await waitFor(() => expect(enLaUrl()).toBe("torta"));

    await new Promise((listo) => setTimeout(listo, 400));
    expect(campo()).toHaveValue("torta");
    expect(enLaUrl()).toBe("torta");
  });
});
