// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  invalidarCatalogo,
  guardarCatalogo,
} from "@/services/firebase/cacheCatalogo";
import { PreciosContext } from "@/contexts/precios/PreciosContext";

/*
  CUANDO MAX CAMBIA EL PORCENTAJE, EL CLIENTE TIENE QUE VERLO.

  El catálogo cacheado vive en el sessionStorage de cada visitante, dura
  media hora y sobrevive a la recarga. `invalidarCatalogo()` solo limpia el
  navegador donde corre, que es el del admin: del otro lado, los precios
  viejos se quedaban hasta media hora y recargar no servía de nada.

  La tienda lee el sello de `config/tienda` —una lectura de un documento— y
  el catálogo guardado dice con qué sello se armó. Si no coinciden, lo que
  está guardado no sirve y se vuelve a preguntar.
*/
const VIEJO = [{ codigo: "1", nombre: "Torta", precio: 1000 }];
const NUEVO = [{ codigo: "1", nombre: "Torta", precio: 1500 }];

const obtenerProductos = vi.fn(async () => ({
  items: NUEVO,
  lastVisibleDoc: null,
}));

vi.mock("@/services/index.js", () => ({
  services: {
    firebase: { obtenerProductos: (...a) => obtenerProductos(...a) },
  },
}));

const { useProducts } = await import("@/hooks/useProducts");

/*
  El sello sale del contexto y no de un parámetro: así ninguna pantalla que
  usa el catálogo tiene que enterarse de que esto existe.

  Vive en una variable del módulo para poder cambiarlo entre renders, que es
  exactamente lo que pasa en la app: el contexto arranca sin sello y lo
  consigue cuando vuelve la lectura de la config.
*/
let selloActual;

const Envoltorio = ({ children }) => (
  <PreciosContext.Provider value={{ sinPrecios: false, sello: selloActual }}>
    {children}
  </PreciosContext.Provider>
);

const montar = (sello) => {
  selloActual = sello;
  return renderHook(() => useProducts(undefined, { traerTodo: true }), {
    wrapper: Envoltorio,
  });
};

beforeEach(() => {
  sessionStorage.clear();
  invalidarCatalogo();
  obtenerProductos.mockClear();
});

describe("el precio nuevo llega al visitante", () => {
  it("con un sello nuevo, lo cacheado no se usa", async () => {
    // El visitante tiene el catálogo de antes del cambio de precio.
    guardarCatalogo(null, VIEJO, "v1");

    const { result } = montar("v2");

    await waitFor(() => expect(result.current.items).toEqual(NUEVO));
    expect(obtenerProductos).toHaveBeenCalled();
  });

  it("con el mismo sello, no se consulta de nuevo", async () => {
    // Es lo que hace que el caché siga valiendo la pena: sin cambios, cero
    // lecturas del catálogo.
    guardarCatalogo(null, VIEJO, "v1");

    const { result } = montar("v1");

    await waitFor(() => expect(result.current.items).toEqual(VIEJO));
    expect(obtenerProductos).not.toHaveBeenCalled();
  });

  it("lo que trae queda guardado CON el sello de hoy", async () => {
    // Si no, la próxima navegación lo descarta y vuelve a barrer todo.
    const { result } = montar("v2");
    await waitFor(() => expect(result.current.loading).toBe(false));

    const guardado = JSON.parse(sessionStorage.getItem("catalogo:__todas__"));
    expect(guardado.sello).toBe("v2");
  });

  it("no consulta hasta saber el sello", async () => {
    /*
      `undefined` es "la config todavía no llegó". Consultar ahí serían DOS
      barridos del catálogo en cada primera visita: uno a ciegas y otro
      cuando llega el sello. Son trescientas lecturas al doble.
    */
    montar(undefined);

    await new Promise((listo) => setTimeout(listo, 20));
    expect(obtenerProductos).not.toHaveBeenCalled();
  });

  it("y consulta en cuanto el sello llega", async () => {
    const { rerender, result } = montar(undefined);
    expect(obtenerProductos).not.toHaveBeenCalled();

    selloActual = "v2";
    rerender();

    await waitFor(() => expect(result.current.items).toEqual(NUEVO));
  });

  it("si no se pudo leer la config, la tienda igual carga", async () => {
    /*
      `null` es "no hay sello" o "falló la lectura". Dejar la tienda sin
      catálogo por el campo menos importante del documento sería apagarla
      por lo de menos.
    */
    const { result } = montar(null);
    await waitFor(() => expect(result.current.items).toEqual(NUEVO));
  });
});
