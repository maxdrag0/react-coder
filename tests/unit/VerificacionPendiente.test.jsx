// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/*
  El cartel de "falta verificar" y su botón de reenviar.

  Ahora el mail lo manda la tienda (api/verificar.js) y no Firebase, así
  que el botón puede fallar de maneras que antes no existían: el freno de
  un minuto entre envíos, o que la cuenta ya esté verificada. Las dos
  tienen que contarse bien, porque el cartel es la única salida que le
  queda a alguien que no puede comprar.
*/

const reenviarVerificacion = vi.fn();
const refrescarVerificacion = vi.fn();

vi.mock("@/services/firebase/authFirebase", () => ({
  reenviarVerificacion: (...a) => reenviarVerificacion(...a),
}));

const sesion = { user: { uid: "ana" }, verificado: false, refrescarVerificacion };

vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => sesion,
}));

const { default: VerificacionPendiente } = await import(
  "@/components/auth/VerificacionPendiente/VerificacionPendiente"
);

const botonReenviar = () =>
  screen.getByRole("button", { name: /reenviar el mail/i });

beforeEach(() => {
  reenviarVerificacion.mockReset().mockResolvedValue({ enviado: true });
  refrescarVerificacion.mockReset().mockResolvedValue(true);
  sesion.verificado = false;
});

describe("VerificacionPendiente: reenviar", () => {
  it("avisa que salió", async () => {
    const usuario = userEvent.setup();
    render(<VerificacionPendiente />);

    await usuario.click(botonReenviar());

    expect(screen.getByText(/te reenviamos el mail/i)).toBeInTheDocument();
  });

  it("muestra el motivo que da el servidor, no uno genérico", async () => {
    /*
      "Recién te mandamos uno, esperá un minuto" explica qué pasó y qué
      hacer. "No pudimos reenviarlo" no explica nada, y manda a alguien a
      tocar el botón otra vez contra el mismo freno.
    */
    const error = new Error(
      "Recién te mandamos uno. Esperá un minuto y revisá tu correo.",
    );
    error.code = "muy-seguido";
    reenviarVerificacion.mockRejectedValue(error);

    const usuario = userEvent.setup();
    render(<VerificacionPendiente />);
    await usuario.click(botonReenviar());

    expect(screen.getByText(/esperá un minuto/i)).toBeInTheDocument();
  });

  it("un error sin mensaje igual dice algo", async () => {
    reenviarVerificacion.mockRejectedValue(new Error(""));

    const usuario = userEvent.setup();
    render(<VerificacionPendiente />);
    await usuario.click(botonReenviar());

    expect(screen.getByText(/no pudimos reenviarlo/i)).toBeInTheDocument();
  });

  it("si ya estaba verificado no promete un mail: refresca la sesión", async () => {
    // Verificar en otra pestaña y volver a esta.
    reenviarVerificacion.mockResolvedValue({
      enviado: false,
      yaVerificado: true,
    });

    const usuario = userEvent.setup();
    render(<VerificacionPendiente />);
    await usuario.click(botonReenviar());

    expect(refrescarVerificacion).toHaveBeenCalled();
    expect(screen.queryByText(/te reenviamos el mail/i)).toBeNull();
  });

  it("verificado no dibuja nada", () => {
    sesion.verificado = true;
    const { container } = render(<VerificacionPendiente />);
    expect(container).toBeEmptyDOMElement();
  });
});
