// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

/*
  EL MAIL VERIFICADO QUE LA APP NO SE ENTERABA.

  `user.emailVerified` sale del objeto que Firebase tiene EN MEMORIA, y ese
  objeto se arma al iniciar sesión. Verificar el mail pasa en otra pestaña
  —el link del correo— y del lado de los servidores de Firebase: el objeto
  local no se entera nunca.

  Por eso pasaba lo que pasaba: verificabas, volvías, y la app seguía
  diciendo "sin verificar". Peor todavía, el SERVIDOR lee `email_verified`
  del token, que también quedó viejo, así que el pedido volvía con 403. Y
  cerrar sesión y volver a entrar lo arreglaba, porque eso pide un token
  nuevo.

  La cura no es echar a nadie: es VOLVER A PREGUNTAR en los dos momentos en
  que importa —al volver a la pestaña y antes de mandar el pedido— con
  `reload()` y un token forzado.
*/
const onAuthStateChanged = vi.fn();
const reload = vi.fn();
const getIdToken = vi.fn();
const getIdTokenResult = vi.fn();

let usuarioActual = null;

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, cb) => {
    onAuthStateChanged(cb);
    cb(usuarioActual);
    return () => {};
  },
}));

vi.mock("../../src/utils/firebase", () => ({
  auth: {
    get currentUser() {
      return usuarioActual;
    },
  },
}));

const { AuthProvider } = await import("../../src/contexts/auth/AuthProvider");
const { useAuth } = await import("../../src/contexts/auth/useAuth");

const usuario = (verificado) => ({
  uid: "ana",
  email: "ana@mail.com",
  emailVerified: verificado,
  reload: (...a) => reload(...a),
  getIdToken: (...a) => getIdToken(...a),
  getIdTokenResult: (...a) => getIdTokenResult(...a),
});

const montar = () =>
  renderHook(() => useAuth(), { wrapper: AuthProvider });

beforeEach(() => {
  reload.mockReset().mockResolvedValue(undefined);
  getIdToken.mockReset().mockResolvedValue("token");
  getIdTokenResult.mockReset().mockResolvedValue({ claims: {} });
  onAuthStateChanged.mockReset();
  usuarioActual = usuario(false);
});

describe("el estado de verificación", () => {
  it("arranca con lo que dice la sesión", async () => {
    usuarioActual = usuario(true);
    const { result } = montar();

    await waitFor(() => expect(result.current.verificado).toBe(true));
  });

  it("sin verificar, arranca en false", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.verificado).toBe(false);
  });

  it("sin sesión tampoco está verificado", async () => {
    usuarioActual = null;
    const { result } = montar();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.verificado).toBe(false);
  });
});

describe("refrescarVerificacion", () => {
  it("le vuelve a preguntar a Firebase", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.refrescarVerificacion());

    expect(reload).toHaveBeenCalled();
  });

  it("PIDE UN TOKEN NUEVO: es el que lee el servidor", async () => {
    /*
      Sin esto, la pantalla se actualizaba pero el pedido seguía volviendo
      con 403: el token que viaja al servidor es el de cuando se inició
      sesión, y ahí el mail figura sin verificar.
    */
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.refrescarVerificacion());

    expect(getIdToken).toHaveBeenCalledWith(true);
  });

  it("si ya se verificó, lo refleja sin cerrar sesión", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.verificado).toBe(false);

    // Lo que hace reload(): traer el estado de los servidores.
    reload.mockImplementation(async () => {
      usuarioActual.emailVerified = true;
    });

    await act(() => result.current.refrescarVerificacion());

    expect(result.current.verificado).toBe(true);
  });

  it("devuelve si quedó verificado, para poder decidir con eso", async () => {
    reload.mockImplementation(async () => {
      usuarioActual.emailVerified = true;
    });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let salida;
    await act(async () => {
      salida = await result.current.refrescarVerificacion();
    });

    expect(salida).toBe(true);
  });

  it("si todavía no se verificó, sigue en false", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let salida;
    await act(async () => {
      salida = await result.current.refrescarVerificacion();
    });

    expect(salida).toBe(false);
    expect(result.current.verificado).toBe(false);
  });

  it("sin sesión no explota", async () => {
    usuarioActual = null;
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let salida;
    await act(async () => {
      salida = await result.current.refrescarVerificacion();
    });

    expect(salida).toBe(false);
  });

  it("un fallo de red no rompe la sesión", async () => {
    // Quedarse sin internet un segundo no puede dejar a alguien sin poder
    // pedir.
    reload.mockRejectedValue(new Error("sin red"));
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let salida;
    await act(async () => {
      salida = await result.current.refrescarVerificacion();
    });

    expect(salida).toBe(false);
    expect(result.current.user).toBeTruthy();
  });
});

describe("al volver a la pestaña", () => {
  it("vuelve a preguntar solo", async () => {
    /*
      El link del correo se abre en OTRA pestaña. Al volver a la de la
      tienda, el cartel de "sin verificar" tiene que irse sin que nadie
      apriete nada.
    */
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    reload.mockClear();

    reload.mockImplementation(async () => {
      usuarioActual.emailVerified = true;
    });

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await waitFor(() => expect(result.current.verificado).toBe(true));
  });

  it("no pregunta si ya está verificado", async () => {
    // Una consulta por cada vez que se cambia de pestaña, para nada.
    usuarioActual = usuario(true);
    const { result } = montar();
    await waitFor(() => expect(result.current.verificado).toBe(true));
    reload.mockClear();

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(reload).not.toHaveBeenCalled();
  });

  it("ni sin sesión", async () => {
    usuarioActual = null;
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(reload).not.toHaveBeenCalled();
  });
});
