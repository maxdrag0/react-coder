// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BuscadorProducto from "@/pages/Admin/BuscadorProducto";

/*
  ESCRIBIR Y ELEGIR, no desplegar una lista de trescientos.

  Antes era un `select`: para agregar un producto había que abrir la lista
  entera y bajar hasta encontrarlo. Con un catálogo de trescientos eso no
  se puede usar, y menos con alguien esperando del otro lado del teléfono.

  Ahora se escribe, la lista se filtra mientras tanto, y elegir ya lo
  agrega: el botón de "Agregar" sobraba, porque elegir el producto ES
  agregarlo.
*/
const CATALOGO = [
  { codigo: "A12", nombre: "Artemisa 100 tiros" },
  { codigo: "C3", nombre: "Candela romana" },
  { codigo: "B7", nombre: "Bengala de humo" },
  { codigo: "C9", nombre: "Caña voladora" },
];

const onElegir = vi.fn();

const montar = (props = {}) =>
  render(
    <BuscadorProducto productos={CATALOGO} onElegir={onElegir} {...props} />,
  );

const campo = () => screen.getByRole("combobox");
const opciones = () => screen.queryAllByRole("option");

beforeEach(() => {
  onElegir.mockReset();
});

describe("BuscadorProducto: escribir y filtrar", () => {
  it("sin escribir nada no tapa la pantalla con la lista", async () => {
    // Trescientos productos desplegados al entrar no ayudan a nadie.
    montar();
    expect(opciones()).toHaveLength(0);
  });

  it("al escribir muestra lo que coincide", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "cand");

    expect(opciones()).toHaveLength(1);
    expect(opciones()[0]).toHaveTextContent(/candela/i);
  });

  it("busca en cualquier parte del nombre, no solo al principio", async () => {
    // "romana" está en el medio: exigir el principio obliga a saber cómo
    // empieza cada producto.
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "romana");

    expect(opciones()).toHaveLength(1);
  });

  it("busca por código, que es lo que dicta el proveedor", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "B7");

    expect(opciones()[0]).toHaveTextContent(/bengala/i);
  });

  it("ignora mayúsculas y acentos", async () => {
    /*
      "Caña" con ñ y "cana" sin ella: nadie escribe los acentos cuando está
      apurado, y el producto tiene que aparecer igual.
    */
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "CANA");

    expect(opciones()[0]).toHaveTextContent(/caña/i);
  });

  it("cuando no coincide nada lo dice", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "zzz");

    expect(screen.getByText(/no encontramos/i)).toBeInTheDocument();
  });

  it("no muestra más de ocho: la lista es para elegir, no para leer", async () => {
    const muchos = Array.from({ length: 50 }, (_, i) => ({
      codigo: `P${i}`,
      nombre: `Petardo ${i}`,
    }));
    const usuario = userEvent.setup();
    montar({ productos: muchos });

    await usuario.type(campo(), "petardo");

    expect(opciones()).toHaveLength(8);
  });
});

describe("BuscadorProducto: elegir", () => {
  it("al hacer clic lo agrega", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "cand");
    await usuario.click(opciones()[0]);

    expect(onElegir).toHaveBeenCalledWith(
      expect.objectContaining({ codigo: "C3" }),
    );
  });

  it("y el campo queda limpio para el siguiente", async () => {
    // Lo próximo que se agregue es casi siempre otra cosa.
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "cand");
    await usuario.click(opciones()[0]);

    expect(campo()).toHaveValue("");
    expect(opciones()).toHaveLength(0);
  });

  it("con Enter agrega el resaltado, sin tocar el mouse", async () => {
    /*
      Se carga un pedido dictado por teléfono: soltar el teclado para
      buscar el mouse en cada renglón es lo que hace lento todo esto.
    */
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "c");
    await usuario.keyboard("{ArrowDown}{Enter}");

    expect(onElegir).toHaveBeenCalled();
  });

  it("las flechas se mueven por la lista", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "c");
    await usuario.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    // "Candela romana" y "Caña voladora" coinciden con "c"; la segunda.
    expect(onElegir).toHaveBeenCalledWith(
      expect.objectContaining({ codigo: "C9" }),
    );
  });

  it("Enter sin nada resaltado no agrega cualquier cosa", async () => {
    // Agregar un producto que no se eligió es peor que no agregar ninguno.
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "zzz");
    await usuario.keyboard("{Enter}");

    expect(onElegir).not.toHaveBeenCalled();
  });

  it("Escape cierra la lista sin agregar nada", async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.type(campo(), "cand");
    await usuario.keyboard("{Escape}");

    expect(opciones()).toHaveLength(0);
    expect(onElegir).not.toHaveBeenCalled();
  });

  it("sin catálogo todavía cargado no rompe", async () => {
    const usuario = userEvent.setup();
    montar({ productos: undefined });

    await usuario.type(campo(), "cand");

    expect(screen.getByText(/no encontramos/i)).toBeInTheDocument();
  });
});
