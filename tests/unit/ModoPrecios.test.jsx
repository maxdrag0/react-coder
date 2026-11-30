// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";

const leerConfigPrecios = vi.fn();
const guardarSinPrecios = vi.fn();

vi.mock("@/services/firebase/configFirebase", () => ({
  leerConfigPrecios: (...a) => leerConfigPrecios(...a),
  guardarSinPrecios: (...a) => guardarSinPrecios(...a),
}));

const { default: ModoPrecios } = await import("@/pages/Admin/ModoPrecios");

const casilla = () => screen.getByRole("checkbox");

const montar = async ({ sinPrecios = false } = {}) => {
  leerConfigPrecios.mockResolvedValue({ recargo: 40, sinPrecios });
  render(<ModoPrecios />);
  await waitFor(() => expect(casilla()).toBeEnabled());
};

beforeEach(() => {
  leerConfigPrecios.mockReset();
  guardarSinPrecios.mockReset().mockImplementation(async (v) => v === true);
});

/*
  El interruptor de la temporada baja. Es un solo tilde, pero apaga los
  precios de toda la tienda: tiene que decir con todas las letras qué pasa
  cuando está prendido.
*/
describe("ModoPrecios", () => {
  it("muestra apagado cuando la tienda sí tiene precios", async () => {
    await montar();
    expect(casilla()).not.toBeChecked();
  });

  it("muestra prendido cuando los precios están apagados", async () => {
    await montar({ sinPrecios: true });
    expect(casilla()).toBeChecked();
  });

  it("lo prende y lo guarda", async () => {
    const usuario = userEvent.setup();
    await montar();
    await usuario.click(casilla());

    await waitFor(() => expect(guardarSinPrecios).toHaveBeenCalledWith(true));
    expect(casilla()).toBeChecked();
  });

  it("lo apaga y lo guarda", async () => {
    const usuario = userEvent.setup();
    await montar({ sinPrecios: true });
    await usuario.click(casilla());

    await waitFor(() => expect(guardarSinPrecios).toHaveBeenCalledWith(false));
  });

  it("dice qué pasa en la tienda cuando está prendido", async () => {
    // Un tilde sin explicación, que apaga los precios de todo el catálogo,
    // es una palanca sin etiqueta.
    await montar({ sinPrecios: true });
    expect(screen.getByText(/no muestra precios/i)).toBeInTheDocument();
  });

  it("avisa que el recargo queda sin efecto mientras está prendido", async () => {
    await montar({ sinPrecios: true });
    expect(screen.getByText(/recargo/i)).toBeInTheDocument();
  });

  it("si no se puede guardar, lo dice y no miente sobre el estado", async () => {
    const usuario = userEvent.setup();
    guardarSinPrecios.mockRejectedValue(new Error("sin permiso"));
    await montar();
    await usuario.click(casilla());

    await waitFor(() =>
      expect(screen.getByText(/no se pudo/i)).toBeInTheDocument(),
    );
    expect(casilla()).not.toBeChecked();
  });
});

describe("el panel lo muestra", () => {
  it("está montado en la pestaña de precios", () => {
    const panel = readFileSync("src/pages/Admin/AdminDashboard.jsx", "utf8");
    expect(panel).toMatch(/<ModoPrecios \/>/);
  });
});
