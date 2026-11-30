import { describe, it, expect, vi, beforeEach } from "vitest";

/*
  La configuración de precios vive en UN documento, `config/precios`, con dos
  cosas adentro: el recargo que se le suma a todo, y el interruptor del modo
  presupuesto. Las dos se leen juntas porque son una sola lectura de
  Firestore, y esa lectura la hace cada barrido del catálogo.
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
  obtenerConfigPrecios,
  leerConfigPrecios,
  obtenerRecargo,
  guardarSinPrecios,
  guardarRecargo,
  invalidarConfigPrecios,
} = await import("../../src/services/firebase/configFirebase");

const documento = (datos) => ({ exists: () => true, data: () => datos });

beforeEach(() => {
  getDoc.mockReset();
  setDoc.mockReset().mockResolvedValue(undefined);
  invalidarConfigPrecios();
});

describe("obtenerConfigPrecios", () => {
  it("devuelve el recargo y el modo en una sola lectura", () => {
    getDoc.mockResolvedValue(documento({ recargo: 40, sinPrecios: true }));
    return obtenerConfigPrecios().then((config) => {
      expect(config).toEqual({ recargo: 40, sinPrecios: true });
      expect(getDoc).toHaveBeenCalledTimes(1);
    });
  });

  it("no vuelve a leer mientras el caché está vigente", async () => {
    // Es una lectura por barrido de catálogo y por ficha de producto: sin
    // caché, cada visita a la tienda la paga.
    getDoc.mockResolvedValue(documento({ recargo: 40, sinPrecios: false }));
    await obtenerConfigPrecios();
    await obtenerConfigPrecios();
    expect(getDoc).toHaveBeenCalledTimes(1);
  });

  it("sin documento, hay precios y no hay recargo", async () => {
    // Es el estado de una tienda que nunca tocó el panel.
    getDoc.mockResolvedValue({ exists: () => false });
    expect(await obtenerConfigPrecios()).toEqual({
      recargo: 0,
      sinPrecios: false,
    });
  });

  it("si la lectura falla, NO se muestran precios", async () => {
    /*
      La dirección segura. Mostrar un precio que el dueño apagó es un cliente
      esperando un número que no vale; esconderlos de más es una tienda que
      por un rato pide presupuesto. Lo segundo se arregla solo.
    */
    getDoc.mockRejectedValue(new Error("sin permiso"));
    expect(await obtenerConfigPrecios()).toEqual({
      recargo: 0,
      sinPrecios: true,
    });
  });

  it("un sinPrecios que no es booleano no prende el modo", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 0, sinPrecios: "true" }));
    expect((await obtenerConfigPrecios()).sinPrecios).toBe(false);
  });
});

describe("obtenerRecargo: lo que ya usaba la tienda", () => {
  it("sigue devolviendo el número", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40 }));
    expect(await obtenerRecargo()).toBe(40);
  });

  it("comparte el caché con obtenerConfigPrecios", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40, sinPrecios: true }));
    await obtenerConfigPrecios();
    await obtenerRecargo();
    expect(getDoc).toHaveBeenCalledTimes(1);
  });
});

describe("guardar", () => {
  it("guardarSinPrecios escribe con merge y no pisa el recargo", async () => {
    await guardarSinPrecios(true);
    expect(setDoc).toHaveBeenCalledWith(
      expect.anything(),
      { sinPrecios: true },
      { merge: true },
    );
  });

  it("guardarSinPrecios normaliza lo que recibe", async () => {
    await guardarSinPrecios("si");
    expect(setDoc.mock.calls[0][1]).toEqual({ sinPrecios: false });
  });

  it("guardarRecargo sigue sin pisar el modo", async () => {
    await guardarRecargo(40);
    expect(setDoc).toHaveBeenCalledWith(
      expect.anything(),
      { recargo: 40 },
      { merge: true },
    );
  });

  it("guardar deja el caché al día sin volver a leer", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40, sinPrecios: false }));
    await obtenerConfigPrecios();
    await guardarSinPrecios(true);
    expect((await obtenerConfigPrecios()).sinPrecios).toBe(true);
    expect(getDoc).toHaveBeenCalledTimes(1);
  });
});

describe("leerConfigPrecios: para el panel", () => {
  it("lee sin caché, porque el panel edita", async () => {
    getDoc.mockResolvedValue(documento({ recargo: 40, sinPrecios: true }));
    await leerConfigPrecios();
    await leerConfigPrecios();
    expect(getDoc).toHaveBeenCalledTimes(2);
  });
});
