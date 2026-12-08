import { describe, it, expect, vi, beforeEach } from "vitest";
import { paraGuardar } from "@/pages/Admin/conCosto";

/*
  SUBIR LA LISTA DEL PROVEEDOR TIENE QUE PUBLICAR CON MARGEN.

  EL BUG: `ListaPreciosPanel` nunca le pasaba el margen al hook, así que
  el hook usaba su valor por defecto —cero— y `paraGuardar(datos, 0)`
  devuelve el producto TAL CUAL. Resultado: cada subida de lista
  publicaba el costo del negocio como precio de venta, en todo el
  catálogo, sin un solo error a la vista.

  Se descubrió midiendo: 84 de 103 productos publicando su costo después
  de una subida.

  Estas pruebas cuidan las dos puntas: que la cuenta se haga, y que
  publicar al costo no pueda pasar en silencio.
*/

describe("paraGuardar: la cuenta que hace la subida de lista", () => {
  const COSTO = { presentaciones: { unitario: { precio: 10000 } } };

  it("publica el costo MAS el margen", () => {
    const { publico } = paraGuardar(COSTO, 35);
    // 10.000 + 35% = 13.500
    expect(publico.presentaciones.unitario.precio).toBe(13500);
  });

  it("y guarda el costo sin tocar", () => {
    const { costo } = paraGuardar(COSTO, 35);
    expect(costo.presentaciones.unitario.precio).toBe(10000);
  });

  it("CON MARGEN CERO PUBLICA EL COSTO: por eso nadie puede llamarla con cero por accidente", () => {
    /*
      No es un error de esta función —cero por ciento es, literalmente, el
      costo— sino de quien la llama sin pasar el margen. Queda escrito
      acá para que se vea el tamaño del agujero.
    */
    const { publico } = paraGuardar(COSTO, 0);
    expect(publico.presentaciones.unitario.precio).toBe(10000);
  });
});

/*
  Y el hook: que reciba el margen de verdad y que no publique al costo
  sin avisar.
*/
const guardarCosto = vi.fn();
const crearProducto = vi.fn();
const actualizarProducto = vi.fn();

vi.mock("@/services/firebase/costosFirebase", () => ({
  guardarCosto: (...a) => guardarCosto(...a),
  borrarCosto: vi.fn(),
}));

vi.mock("@/services/firebase/productosFirebase", () => ({
  crearProducto: (...a) => crearProducto(...a),
  actualizarProducto: (...a) => actualizarProducto(...a),
  eliminarProducto: vi.fn(),
  renombrarProducto: vi.fn(),
}));

const { margenValidoParaPublicar } = await import(
  "@/pages/Admin/ListaPrecios/useListaPrecios"
);

beforeEach(() => {
  guardarCosto.mockReset();
  crearProducto.mockReset();
  actualizarProducto.mockReset();
});

describe("margenValidoParaPublicar", () => {
  it("un margen normal sirve", () => {
    expect(margenValidoParaPublicar(35)).toBe(true);
  });

  it("CERO NO SIRVE: publicaría el costo del negocio", () => {
    /*
      Es la protección contra el bug. Cero puede llegar de dos lados: de
      un componente que se olvidó de pasar el margen, o de una lectura de
      `config/margen` que falló. Los dos terminan igual de mal.
    */
    expect(margenValidoParaPublicar(0)).toBe(false);
  });

  it("tampoco nada, ni una cosa rara", () => {
    expect(margenValidoParaPublicar(undefined)).toBe(false);
    expect(margenValidoParaPublicar(null)).toBe(false);
    expect(margenValidoParaPublicar("treinta")).toBe(false);
    expect(margenValidoParaPublicar(-10)).toBe(false);
  });
});
