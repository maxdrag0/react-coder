// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/*
  CAMBIAR EL PORCENTAJE TIENE QUE CAMBIAR LOS PRECIOS, SOLO, Y EN TODAS
  LAS PANTALLAS.

  Antes el margen se aplicaba en el navegador de cada visitante, así que
  cambiarlo alcanzaba. Ahora el precio publicado está calculado de antemano
  —tiene que estarlo, o el porcentaje viajaría al cliente y con el precio
  final a la vista revelaría el costo—, así que cambiar el porcentaje es
  tres cosas:

    1. guardar el margen,
    2. volver a escribir TODOS los precios publicados, en un solo lote,
    3. sellar el catálogo, que es lo que le avisa al navegador de un
       visitante que lo que tiene cacheado ya no sirve.

  Sin el punto 3 el cambio no se ve del otro lado hasta media hora, y
  recargar no alcanza porque el caché vive en sessionStorage.
*/
const guardarMargen = vi.fn();
const leerConfigPrecios = vi.fn();
const marcarCatalogoCambiado = vi.fn();
const actualizarPreciosEnLote = vi.fn();
const invalidarCatalogo = vi.fn();

vi.mock("../../src/services/firebase/configFirebase", () => ({
  leerConfigPrecios: (...a) => leerConfigPrecios(...a),
  guardarMargen: (...a) => guardarMargen(...a),
  marcarCatalogoCambiado: (...a) => marcarCatalogoCambiado(...a),
}));

vi.mock("../../src/services/firebase/productosFirebase", () => ({
  actualizarPreciosEnLote: (...a) => actualizarPreciosEnLote(...a),
}));

vi.mock("../../src/services/firebase/cacheCatalogo", () => ({
  invalidarCatalogo: (...a) => invalidarCatalogo(...a),
}));

const { default: RecargoEditor } = await import(
  "../../src/pages/Admin/RecargoEditor"
);

// Dos productos con costo guardado: son los que se pueden republicar.
const COSTOS = new Map([
  ["A12", { presentaciones: { unitario: { precio: 10000 } }, modelos: null }],
  ["B7", { presentaciones: { display: { precio: 2000 } }, modelos: null }],
]);

const PUBLICADOS = [
  { codigo: "A12", nombre: "Artemisa", presentaciones: { unitario: { precio: 13500 } } },
  { codigo: "B7", nombre: "Bengala", presentaciones: { display: { precio: 2700 } } },
];

const montar = (props = {}) =>
  render(
    <RecargoEditor costos={COSTOS} publicados={PUBLICADOS} {...props} />,
  );

const campo = () => screen.getByLabelText(/recargo/i);
const boton = () => screen.getByRole("button");

const montarCargado = async () => {
  montar();
  await waitFor(() => expect(campo()).toBeInTheDocument());
};

const ponerPorcentaje = async (valor) => {
  const usuario = userEvent.setup();
  await montarCargado();
  await usuario.clear(campo());
  await usuario.type(campo(), valor);
  return usuario;
};

beforeEach(() => {
  leerConfigPrecios.mockReset().mockResolvedValue({
    recargo: 35,
    sinPrecios: false,
  });
  guardarMargen.mockReset().mockImplementation(async (v) => Number(v));
  marcarCatalogoCambiado.mockReset().mockResolvedValue("sello-nuevo");
  actualizarPreciosEnLote.mockReset().mockResolvedValue(undefined);
  invalidarCatalogo.mockReset();
});

describe("RecargoEditor: cambiar el porcentaje", () => {
  it("guarda el margen nuevo", async () => {
    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() => expect(guardarMargen).toHaveBeenCalledWith("50"));
  });

  it("republica TODOS los precios en un solo lote", async () => {
    /*
      En un lote y no de a uno: son treinta y una escrituras, y a mitad de
      camino la tienda tendría una parte con el precio nuevo y otra con el
      viejo. Un lote entra entero o no entra.
    */
    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() => expect(actualizarPreciosEnLote).toHaveBeenCalledTimes(1));
    const cambios = actualizarPreciosEnLote.mock.calls[0][0];
    expect(cambios).toHaveLength(2);
  });

  it("y los calcula desde el COSTO, no desde el precio publicado", async () => {
    // 10.000 + 50% = 15.000. Sobre el publicado (13.500) daría 20.300: el
    // margen aplicado dos veces.
    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() => expect(actualizarPreciosEnLote).toHaveBeenCalled());
    const [cambios] = actualizarPreciosEnLote.mock.calls[0];
    const artemisa = cambios.find((c) => c.codigo === "A12");
    expect(artemisa.presentaciones.unitario.precio).toBe(15000);
  });

  it("sella el catálogo, que es lo que lo hace visible en la tienda", async () => {
    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() => expect(marcarCatalogoCambiado).toHaveBeenCalled());
  });

  it("sella DESPUÉS de escribir los precios", async () => {
    /*
      Al revés, un corte entre el sello y los precios dejaría a los
      visitantes volviendo a pedir un catálogo que todavía tiene los
      precios viejos: una tanda de lecturas para nada, y el cambio
      invisible igual.
    */
    const orden = [];
    actualizarPreciosEnLote.mockImplementation(async () => orden.push("precios"));
    marcarCatalogoCambiado.mockImplementation(async () => {
      orden.push("sello");
      return "s";
    });

    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() => expect(orden).toEqual(["precios", "sello"]));
  });

  it("limpia el caché del propio panel", async () => {
    // Si no, Max cambia el porcentaje y su tienda sigue mostrando lo viejo.
    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() => expect(invalidarCatalogo).toHaveBeenCalled());
  });

  it("avisa cuántos precios va a tocar antes de tocarlos", async () => {
    await ponerPorcentaje("50");
    expect(boton()).toHaveTextContent(/2 precios/i);
  });

  it("sin cambio de porcentaje y con todo al día, el botón está apagado", async () => {
    // Con el 35 guardado, los dos publicados ya son costo + 35%.
    await montarCargado();
    expect(boton()).toBeDisabled();
  });

  it("con un precio desalineado se puede apretar, sin tocar el porcentaje", async () => {
    /*
      ES EL CASO QUE IMPORTA. Un producto guardado desde un panel viejo
      quedó publicando su costo. El porcentaje es el correcto, así que
      exigir que cambie dejaba el botón apagado justo cuando más hacía
      falta, y la única salida era un script.
    */
    const fugado = [
      { codigo: "A12", nombre: "Artemisa", presentaciones: { unitario: { precio: 10000 } } },
    ];
    montar({ publicados: fugado });
    await waitFor(() => expect(campo()).toBeInTheDocument());

    expect(boton()).toBeEnabled();
    expect(boton()).toHaveTextContent(/1 precio/i);
  });

  it("y al apretarlo lo republica", async () => {
    const usuario = userEvent.setup();
    const fugado = [
      { codigo: "A12", nombre: "Artemisa", presentaciones: { unitario: { precio: 10000 } } },
    ];
    montar({ publicados: fugado });
    await waitFor(() => expect(campo()).toBeInTheDocument());

    await usuario.click(boton());

    await waitFor(() => expect(actualizarPreciosEnLote).toHaveBeenCalled());
    const [cambios] = actualizarPreciosEnLote.mock.calls[0];
    // 10.000 + el 35% guardado = 13.500.
    expect(cambios[0].presentaciones.unitario.precio).toBe(13500);
    expect(marcarCatalogoCambiado).toHaveBeenCalled();
  });

  it("si falla la escritura lo dice, y no sella", async () => {
    actualizarPreciosEnLote.mockRejectedValue(new Error("sin permiso"));

    const usuario = await ponerPorcentaje("50");
    await usuario.click(boton());

    await waitFor(() =>
      expect(screen.getByText(/no se pudo terminar/i)).toBeInTheDocument(),
    );
    expect(marcarCatalogoCambiado).not.toHaveBeenCalled();
  });
});
