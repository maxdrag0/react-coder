// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
  Link,
} from "react-router-dom";

/*
  LOS FILTROS VIVEN EN LA URL.

  Antes eran estado local del componente. Eso alcanzaba mientras nadie se
  fuera de la página: entrar a un producto y volver con el botón del
  navegador devolvía el catálogo entero, y había que tildar todo otra vez.

  En la URL, volver es volver a la misma pantalla, y de paso el filtro se
  puede compartir por WhatsApp. El contrato de Max tiene las dos puntas:
  volver desde un producto conserva los filtros, pero entrar por el menú
  PRODUCTOS —que es un link a /products sin nada— los limpia.
*/

const CATALOGO = [
  {
    codigo: "1",
    nombre: "Cohete Alfa",
    marca: "Punto Austral",
    categoria: "Cohetes",
    precioUnitario: 100,
  },
  {
    codigo: "2",
    nombre: "Cohete Beta",
    marca: "Punto Austral",
    categoria: "Cohetes",
    precioUnitario: 200,
  },
  {
    codigo: "3",
    nombre: "Torta Gamma",
    marca: "Cienfuegos",
    categoria: "Tortas",
    precioUnitario: 300,
  },
  {
    codigo: "4",
    nombre: "Petardo Delta",
    categoria: "Petardos",
    precioUnitario: 400,
  },
];

vi.mock("@/hooks/useProducts", () => ({
  useProducts: () => ({ items: CATALOGO, loading: false }),
}));

vi.mock("@/components/ItemListContainer/ItemListContainer", () => ({
  default: ({ items }) => <p>{items.length} en la grilla</p>,
}));

const { default: Products } = await import("@/pages/Products/Products");

// La URL de verdad, para poder afirmar sobre ella.
function Sonda() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{`${pathname}${search}`}</output>;
}

function montar(ruta = "/products") {
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <Sonda />
      {/* El mismo link del menú: /products a secas. */}
      <Link to="/products">Productos</Link>
      <Routes>
        <Route path="/products" element={<Products />} />
        <Route path="/products/:category" element={<Products />} />
      </Routes>
    </MemoryRouter>,
  );
}

const url = () => screen.getByTestId("url").textContent;
const enLaGrilla = () => screen.getByText(/en la grilla/).textContent;
const casillaDe = (marca) =>
  screen.getByRole("checkbox", { name: new RegExp(marca) });

describe("Products: la marca elegida queda en la URL", () => {
  it("tildar una marca la escribe en la URL", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(casillaDe("Cienfuegos"));

    expect(url()).toContain("marcas=Cienfuegos");
  });

  it("destildarla la saca", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(casillaDe("Cienfuegos"));
    await usuario.click(casillaDe("Cienfuegos"));

    expect(url()).not.toContain("marcas");
  });

  it("dos marcas van separadas por coma", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(casillaDe("Cienfuegos"));
    await usuario.click(casillaDe("Punto Austral"));

    expect(url()).toContain("marcas=Cienfuegos%2CPunto+Austral");
  });
});

describe("Products: entrar con filtros en la URL los aplica", () => {
  it("una marca", () => {
    montar("/products?marcas=Cienfuegos");

    expect(enLaGrilla()).toBe("1 en la grilla");
    expect(casillaDe("Cienfuegos")).toBeChecked();
  });

  it("dos marcas", () => {
    montar("/products?marcas=Cienfuegos,Punto%20Austral");
    expect(enLaGrilla()).toBe("3 en la grilla");
  });

  it("el tope de precio", () => {
    montar("/products?hasta=200");
    expect(enLaGrilla()).toBe("2 en la grilla");
  });

  it("un tope que no es un número no filtra nada", () => {
    // Una URL editada a mano no tiene que dejar el catálogo vacío.
    montar("/products?hasta=cualquiera");
    expect(enLaGrilla()).toBe("4 en la grilla");
  });

  it("una marca que ya no existe en el catálogo cae en el cartel de vacío", () => {
    /*
      Filtra, porque es lo que pide la URL, y la pantalla lo explica con su
      salida en vez de mostrar una grilla vacía sin motivo. Pasa con un link
      viejo compartido por WhatsApp después de borrar una marca.
    */
    montar("/products?marcas=MarcaQueNoExiste");

    expect(screen.getByText(/no encontramos nada/i)).toBeInTheDocument();
    expect(screen.getByText("0 productos")).toBeInTheDocument();
  });
});

describe("Products: entrar por el menú PRODUCTOS limpia los filtros", () => {
  it("el link del menú deja el catálogo completo", async () => {
    /*
      ES EL PEDIDO EXPLÍCITO. Volver desde un producto conserva los
      filtros; entrar por el menú los tira. Con los filtros en la URL las
      dos cosas salen del mismo lugar: el menú apunta a /products pelado.
    */
    const usuario = userEvent.setup();
    montar("/products?marcas=Cienfuegos");
    expect(enLaGrilla()).toBe("1 en la grilla");

    await usuario.click(screen.getByRole("link", { name: "Productos" }));

    expect(url()).toBe("/products");
    expect(enLaGrilla()).toBe("4 en la grilla");
  });

  it("'Limpiar' hace lo mismo", async () => {
    const usuario = userEvent.setup();
    montar("/products?marcas=Cienfuegos&search=Torta");

    await usuario.click(screen.getByRole("button", { name: /limpiar/i }));

    expect(url()).toBe("/products");
  });
});

describe("Products: cambiar de categoría", () => {
  it("se lleva la búsqueda y deja las marcas", async () => {
    /*
      Las marcas de una categoría no son las de otra: arrastrarlas deja la
      grilla en cero sin que se entienda por qué. La búsqueda sí viaja: el
      campo está en la barra de arriba y sigue a la vista.
    */
    const usuario = userEvent.setup();
    montar("/products?marcas=Punto%20Austral&search=Cohete");

    await usuario.click(screen.getByRole("button", { name: /Tortas/ }));

    expect(url()).toBe("/products/Tortas?search=Cohete");
  });
});
