// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

/*
  LA PANTALLA A LA QUE LLEGAN LOS LINKS DE LOS MAILS DE FIREBASE.

  Firebase manda los mails de verificar la dirección y de recuperar la
  contraseña con un link a una "action URL". Por defecto esa URL es una
  página suya en `react-coder-6377b.firebaseapp.com`: sin marca, con el
  dominio equivocado a la vista, y en un idioma que no eligió nadie.

  No se puede apuntar al handler de Firebase en nuestro dominio —la ruta
  `/__/auth/` es reservada y la consola rechaza guardarla—, así que la
  pantalla la hacemos nosotros. De paso queda en español y con un camino
  de vuelta a la tienda.

  Firebase pasa `mode` y `oobCode` en la query. El código es de un solo
  uso y lo valida el servidor: acá no se decide nada sobre su validez, se
  lo entrega y se cuenta lo que contestó.
*/
const applyActionCode = vi.fn();
const verifyPasswordResetCode = vi.fn();
const confirmPasswordReset = vi.fn();
const reload = vi.fn();

vi.mock("firebase/auth", () => ({
  applyActionCode: (...a) => applyActionCode(...a),
  verifyPasswordResetCode: (...a) => verifyPasswordResetCode(...a),
  confirmPasswordReset: (...a) => confirmPasswordReset(...a),
}));

vi.mock("../../src/utils/firebase", () => ({
  auth: {
    get currentUser() {
      return { reload: (...a) => reload(...a) };
    },
  },
}));

const { default: AccionMail } = await import("../../src/pages/Auth/AccionMail");

const montar = (query) =>
  render(
    <MemoryRouter initialEntries={[`/auth/accion${query}`]}>
      <AccionMail />
    </MemoryRouter>,
  );

beforeEach(() => {
  applyActionCode.mockReset().mockResolvedValue(undefined);
  verifyPasswordResetCode.mockReset().mockResolvedValue("ana@mail.com");
  confirmPasswordReset.mockReset().mockResolvedValue(undefined);
  reload.mockReset().mockResolvedValue(undefined);
});

describe("verificar el mail", () => {
  it("usa el código que vino en el link", async () => {
    montar("?mode=verifyEmail&oobCode=abc123");

    await waitFor(() =>
      expect(applyActionCode).toHaveBeenCalledWith(expect.anything(), "abc123"),
    );
  });

  it("avisa que quedó verificado", async () => {
    montar("?mode=verifyEmail&oobCode=abc123");

    expect(await screen.findByText(/verificado/i)).toBeInTheDocument();
  });

  it("refresca la sesión de esta pestaña", async () => {
    /*
      Si el link se abre en el mismo navegador donde hay sesión, el objeto
      local sigue diciendo "sin verificar" hasta que se lo recarga. Sin
      esto, la persona verifica y la tienda le sigue mostrando el cartel.
    */
    montar("?mode=verifyEmail&oobCode=abc123");

    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("un código vencido o ya usado se explica", async () => {
    // Es lo más común: el link se abre dos veces, o tres días después.
    applyActionCode.mockRejectedValue({ code: "auth/invalid-action-code" });
    montar("?mode=verifyEmail&oobCode=viejo");

    expect(await screen.findByText(/venció|ya se usó/i)).toBeInTheDocument();
  });

  it("y deja volver a la tienda igual", async () => {
    applyActionCode.mockRejectedValue({ code: "auth/invalid-action-code" });
    montar("?mode=verifyEmail&oobCode=viejo");

    await screen.findByText(/venció|ya se usó/i);
    expect(screen.getByRole("link", { name: /tienda|inicio/i })).toBeInTheDocument();
  });
});

describe("cambiar la contraseña", () => {
  it("primero valida el código y dice de qué cuenta es", async () => {
    // Sin el mail a la vista, no se sabe para qué cuenta es la contraseña
    // que se está por escribir.
    montar("?mode=resetPassword&oobCode=abc123");

    expect(await screen.findByText(/ana@mail\.com/)).toBeInTheDocument();
  });

  it("pide la contraseña nueva dos veces", async () => {
    montar("?mode=resetPassword&oobCode=abc123");

    expect(await screen.findByLabelText(/contraseña nueva/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/repetir/i)).toBeInTheDocument();
  });

  it("no la cambia si las dos no coinciden", async () => {
    // Un error de tipeo acá deja a alguien afuera de su propia cuenta.
    const usuario = userEvent.setup();
    montar("?mode=resetPassword&oobCode=abc123");

    await usuario.type(await screen.findByLabelText(/contraseña nueva/i), "unaClave1");
    await usuario.type(screen.getByLabelText(/repetir/i), "otraClave1");
    await usuario.click(screen.getByRole("button", { name: /cambiar/i }));

    expect(await screen.findByText(/no coinciden/i)).toBeInTheDocument();
    expect(confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("ni si es muy corta", async () => {
    const usuario = userEvent.setup();
    montar("?mode=resetPassword&oobCode=abc123");

    await usuario.type(await screen.findByLabelText(/contraseña nueva/i), "123");
    await usuario.type(screen.getByLabelText(/repetir/i), "123");
    await usuario.click(screen.getByRole("button", { name: /cambiar/i }));

    expect(await screen.findByText(/6 caracteres|corta/i)).toBeInTheDocument();
    expect(confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("con todo bien, la cambia", async () => {
    const usuario = userEvent.setup();
    montar("?mode=resetPassword&oobCode=abc123");

    await usuario.type(await screen.findByLabelText(/contraseña nueva/i), "claveNueva1");
    await usuario.type(screen.getByLabelText(/repetir/i), "claveNueva1");
    await usuario.click(screen.getByRole("button", { name: /cambiar/i }));

    await waitFor(() =>
      expect(confirmPasswordReset).toHaveBeenCalledWith(
        expect.anything(),
        "abc123",
        "claveNueva1",
      ),
    );
  });

  it("y lo dice, con el camino para entrar", async () => {
    const usuario = userEvent.setup();
    montar("?mode=resetPassword&oobCode=abc123");

    await usuario.type(await screen.findByLabelText(/contraseña nueva/i), "claveNueva1");
    await usuario.type(screen.getByLabelText(/repetir/i), "claveNueva1");
    await usuario.click(screen.getByRole("button", { name: /cambiar/i }));

    expect(
      await screen.findByRole("link", { name: /iniciar sesión/i }),
    ).toBeInTheDocument();
  });

  it("un link vencido se explica antes de pedir nada", async () => {
    verifyPasswordResetCode.mockRejectedValue({
      code: "auth/invalid-action-code",
    });
    montar("?mode=resetPassword&oobCode=viejo");

    expect(await screen.findByText(/venció|ya se usó/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/contraseña nueva/i)).toBeNull();
  });
});

describe("links raros", () => {
  it("sin código no hace nada y lo dice", async () => {
    montar("?mode=verifyEmail");

    expect(await screen.findByText(/link.*no.*v[aá]lido|incompleto/i)).toBeInTheDocument();
    expect(applyActionCode).not.toHaveBeenCalled();
  });

  it("un modo desconocido no rompe la pantalla", async () => {
    montar("?mode=cualquierCosa&oobCode=abc");

    expect(await screen.findByText(/no.*reconoc|no.*v[aá]lido/i)).toBeInTheDocument();
  });

  it("sin query tampoco", async () => {
    montar("");
    expect(await screen.findByText(/link/i)).toBeInTheDocument();
  });
});
