import { describe, it, expect, vi, beforeEach } from "vitest";

/*
  DOS DOCUMENTOS, no uno.

  `config/tienda` es publico: la tienda necesita saber si esta en modo
  presupuesto antes de que nadie inicie sesion.

  `config/margen` es del negocio y solo lo lee el admin. Con el precio final
  a la vista, el porcentaje revela el costo —es una division—, asi que no
  puede viajar al navegador del cliente.

  Antes los dos vivian juntos en un documento publico, y con el precio de
  lista adentro del producto cualquiera despejaba el costo del negocio.
*/
const getDoc = vi.fn();
const setDoc = vi.fn();

vi.mock("firebase/firestore", () => ({
  doc: (...a) => ({ ruta: a.slice(1).join("/") }),
  getDoc: (...a) => getDoc(...a),
  setDoc: (...a) => setDoc(...a),
}));

vi.mock("../../src/utils/firebase", () => ({ db: {} }));

const {
  obtenerConfigTienda,
  obtenerMargen,
  guardarMargen,
  guardarSinPrecios,
  leerConfigPrecios,
  invalidarConfigPrecios,
} = await import("../../src/services/firebase/configFirebase");

const documento = (datos) => ({ exists: () => true, data: () => datos });
const rutaDe = (llamada) => llamada[0]?.ruta;

beforeEach(() => {
  getDoc.mockReset();
  setDoc.mockReset().mockResolvedValue(undefined);
  invalidarConfigPrecios();
});

describe("obtenerConfigTienda", () => {
  it("lee el documento publico y no el del margen", async () => {
    // Si leyera el del margen, un visitante recibiria un error de permisos
    // y la tienda escondería todos los precios.
    getDoc.mockResolvedValue(documento({ sinPrecios: true }));
    await obtenerConfigTienda();
    expect(rutaDe(getDoc.mock.calls[0])).toBe("config/tienda");
  });

  it("devuelve si la tienda esta en modo presupuesto", async () => {
    getDoc.mockResolvedValue(documento({ sinPrecios: true }));
    expect(await obtenerConfigTienda()).toEqual({ sinPrecios: true });
  });

  it("NO devuelve el margen: eso no sale del panel", async () => {
    getDoc.mockResolvedValue(documento({ sinPrecios: false, recargo: 40 }));
    expect(await obtenerConfigTienda().then(Object.keys)).toEqual([
      "sinPrecios",
    ]);
  });

  it("no vuelve a leer mientras el cache esta vigente", async () => {
    // Es una lectura por barrido de catalogo y por ficha de producto.
    getDoc.mockResolvedValue(documento({ sinPrecios: false }));
    await obtenerConfigTienda();
    await obtenerConfigTienda();
    expect(getDoc).toHaveBeenCalledTimes(1);
  });

  it("sin documento, la tienda muestra precios", async () => {
    getDoc.mockResolvedValue({ exists: () => false });
    expect(await obtenerConfigTienda()).toEqual({ sinPrecios: false });
  });

  it("si la lectura falla, NO se muestran precios", async () => {
    // La direccion segura: esconder de mas se arregla solo cuando vuelve la
    // lectura; mostrar un precio que el dueño apago hay que arreglarlo
    // hablando con una persona.
    getDoc.mockRejectedValue(new Error("sin permiso"));
    expect(await obtenerConfigTienda()).toEqual({ sinPrecios: true });
  });
});

describe("obtenerMargen", () => {
  it("lee el documento del negocio", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40 }));
    await obtenerMargen();
    expect(rutaDe(getDoc.mock.calls[0])).toBe("config/margen");
  });

  it("devuelve el porcentaje", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40 }));
    expect(await obtenerMargen()).toBe(40);
  });

  it("sin documento no hay margen", async () => {
    getDoc.mockResolvedValue({ exists: () => false });
    expect(await obtenerMargen()).toBe(0);
  });

  it("si falla la lectura devuelve cero", async () => {
    /*
      Cero publica el costo tal cual: un precio BAJO. Un error de lectura no
      puede terminar en un cliente pagando de mas.
    */
    getDoc.mockRejectedValue(new Error("sin permiso"));
    expect(await obtenerMargen()).toBe(0);
  });

  it("no se cachea: un margen viejo publicaria precios equivocados", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40 }));
    await obtenerMargen();
    await obtenerMargen();
    expect(getDoc).toHaveBeenCalledTimes(2);
  });
});

describe("guardar", () => {
  it("el margen va a su documento", async () => {
    await guardarMargen(40);
    expect(rutaDe(setDoc.mock.calls[0])).toBe("config/margen");
    expect(setDoc.mock.calls[0][1]).toEqual({ recargo: 40 });
  });

  it("el modo presupuesto va al documento publico", async () => {
    await guardarSinPrecios(true);
    expect(rutaDe(setDoc.mock.calls[0])).toBe("config/tienda");
    expect(setDoc.mock.calls[0][1]).toEqual({ sinPrecios: true });
  });

  it("guardar el modo deja el cache al dia sin volver a leer", async () => {
    getDoc.mockResolvedValue(documento({ sinPrecios: false }));
    await obtenerConfigTienda();
    await guardarSinPrecios(true);
    expect((await obtenerConfigTienda()).sinPrecios).toBe(true);
    expect(getDoc).toHaveBeenCalledTimes(1);
  });

  it("normaliza lo que recibe", async () => {
    await guardarSinPrecios("si");
    expect(setDoc.mock.calls[0][1]).toEqual({ sinPrecios: false });
  });
});

describe("leerConfigPrecios: para el panel", () => {
  it("trae los dos valores, de los dos documentos", async () => {
    getDoc
      .mockResolvedValueOnce(documento({ sinPrecios: true }))
      .mockResolvedValueOnce(documento({ recargo: 40 }));

    expect(await leerConfigPrecios()).toEqual({
      sinPrecios: true,
      recargo: 40,
    });
  });

  it("lee sin cache, porque el panel edita", async () => {
    getDoc.mockResolvedValue(documento({ sinPrecios: false, recargo: 40 }));
    await leerConfigPrecios();
    await leerConfigPrecios();
    expect(getDoc).toHaveBeenCalledTimes(4);
  });
});
