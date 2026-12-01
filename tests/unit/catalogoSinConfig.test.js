import { describe, it, expect, vi, beforeEach } from "vitest";

/*
  EL CATÁLOGO NO DEPENDE DE NINGUNA CONFIGURACIÓN.

  Antes sí: la fachada leía el recargo en `config/precios` y se lo sumaba a
  cada precio. Eso ataba la tienda entera a una lectura —si fallaba, no
  había precios— y, peor, obligaba al porcentaje a viajar al navegador del
  cliente, que con el precio final a la vista revela el costo: es una
  división.

  Ahora el precio guardado en el producto YA es el que paga el cliente. La
  cuenta con el margen se hace al guardar, en el panel. Así que esta prueba
  cuida dos cosas a la vez: que un `config/*` denegado no pueda vaciar el
  catálogo, y que la fachada no lo lea para empezar.
*/

const getDoc = vi.fn();
const obtenerProductos = vi.fn();
const obtenerProductosPorCodigo = vi.fn();

vi.mock("firebase/firestore", () => ({
  doc: (...a) => ({ ruta: a.slice(1).join("/") }),
  getDoc: (...a) => getDoc(...a),
  setDoc: vi.fn(),
}));

vi.mock("../../src/utils/firebase", () => ({ db: {} }));

vi.mock("../../src/services/firebase/productosFirebase", () => ({
  obtenerProductos: (...a) => obtenerProductos(...a),
  obtenerProductosPorCodigo: (...a) => obtenerProductosPorCodigo(...a),
  crearProducto: vi.fn(),
}));

vi.mock("../../src/services/firebase/comprasFirebase", () => ({
  obtenerTodasLasCompras: vi.fn(),
}));

vi.mock("../../src/services/firebase/contactoFirebase", () => ({
  crearContacto: vi.fn(),
  obtenerMensajes: vi.fn(),
  marcarMensajeComoLeido: vi.fn(),
  eliminarMensaje: vi.fn(),
}));

// El precio publicado: es el final, el que ve y paga el cliente.
const PRODUCTO = {
  codigo: "A12",
  nombre: "Torta 100 tiros",
  presentaciones: { unitario: { precio: 8000 } },
};

const negado = () => {
  const e = new Error("Missing or insufficient permissions.");
  e.code = "permission-denied";
  return e;
};

beforeEach(() => {
  vi.resetModules();
  getDoc.mockReset().mockRejectedValue(negado());
  obtenerProductos
    .mockReset()
    .mockResolvedValue({ items: [PRODUCTO], lastVisibleDoc: null });
  obtenerProductosPorCodigo.mockReset().mockResolvedValue(PRODUCTO);
});

describe("la fachada de la tienda y la configuración", () => {
  it("no lee ningún documento de configuración", async () => {
    // Una lectura de más acá es una lectura por barrido de catálogo y por
    // ficha de producto, y un punto donde la tienda se puede caer.
    const { firebase } = await import("../../src/services/firebase/index.js");

    await firebase.obtenerProductos(null, null, 100);
    await firebase.obtenerProductosPorCodigo("A12");

    expect(getDoc).not.toHaveBeenCalled();
  });
});

describe("el catálogo sobrevive a un config ilegible", () => {
  it("el listado devuelve los productos con el precio publicado", async () => {
    const { firebase } = await import("../../src/services/firebase/index.js");

    const pagina = await firebase.obtenerProductos(null, null, 100);
    expect(pagina.items).toHaveLength(1);
    expect(pagina.items[0].presentaciones.unitario.precio).toBe(8000);
  });

  it("el detalle devuelve el producto", async () => {
    const { firebase } = await import("../../src/services/firebase/index.js");

    const p = await firebase.obtenerProductosPorCodigo("A12");
    expect(p.nombre).toBe("Torta 100 tiros");
  });

  it("conserva lastVisibleDoc, que es lo que pagina", async () => {
    // Sin esto el catálogo trae la primera página y se queda ahí.
    obtenerProductos.mockResolvedValue({
      items: [PRODUCTO],
      lastVisibleDoc: { marca: "cursor" },
    });
    const { firebase } = await import("../../src/services/firebase/index.js");

    const pagina = await firebase.obtenerProductos(null, null, 100);
    expect(pagina.lastVisibleDoc).toEqual({ marca: "cursor" });
  });

  it("una página vacía no rompe", async () => {
    obtenerProductos.mockResolvedValue({ items: [], lastVisibleDoc: null });
    const { firebase } = await import("../../src/services/firebase/index.js");

    await expect(firebase.obtenerProductos(null, null, 100)).resolves.toEqual({
      items: [],
      lastVisibleDoc: null,
    });
  });
});
