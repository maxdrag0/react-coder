import { describe, it, expect, vi, beforeEach } from "vitest";

/*
  EL ENDPOINT QUE MANDA EL MAIL DE VERIFICACIÓN.

  Reemplaza al `sendEmailVerification` del cliente, que mandaba el mail de
  Firebase: en inglés, sin marca y con un link a una página de Google que
  la consola no deja cambiar.

  Lo que cuida este archivo es que NO se convierta en una máquina de
  mandar mails a cualquiera: el destinatario sale del token y nunca del
  cuerpo, y hay un freno entre un envío y el siguiente.
*/

const verifyIdToken = vi.fn();
const generateEmailVerificationLink = vi.fn();
const getUser = vi.fn();
const docGet = vi.fn();
const docSet = vi.fn();

vi.mock("../../api/_lib/firebaseAdmin.js", () => ({
  auth: {
    verifyIdToken: (...a) => verifyIdToken(...a),
    generateEmailVerificationLink: (...a) =>
      generateEmailVerificationLink(...a),
    getUser: (...a) => getUser(...a),
  },
  db: {
    collection: () => ({
      doc: () => ({
        get: (...a) => docGet(...a),
        set: (...a) => docSet(...a),
      }),
    }),
  },
}));

const { default: handler } = await import("../../api/verificar.js");

const LINK_FIREBASE =
  "https://react-coder-6377b.firebaseapp.com/__/auth/action" +
  "?mode=verifyEmail&oobCode=ABC123xyz&apiKey=AIzaSyFake&lang=en";

const respuesta = () => {
  const r = { codigo: null, cuerpo: null };
  r.status = (c) => ((r.codigo = c), r);
  r.json = (b) => ((r.cuerpo = b), r);
  return r;
};

const pedido = (extra = {}) => ({
  method: "POST",
  headers: { authorization: "Bearer token" },
  body: {},
  ...extra,
});

/** Lo que se le mandó a Resend en la última llamada. */
const mailEnviado = () => JSON.parse(global.fetch.mock.calls.at(-1)[1].body);

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_falsa");
  vi.stubEnv("SITIO_URL", "https://www.piromad.com");

  verifyIdToken.mockReset().mockResolvedValue({
    uid: "ana",
    email: "ana@mail.com",
    name: "Ana Pérez",
    email_verified: false,
  });
  generateEmailVerificationLink.mockReset().mockResolvedValue(LINK_FIREBASE);
  getUser.mockReset().mockResolvedValue({ displayName: "" });
  // Sin envío previo: nada que frenar.
  docGet.mockReset().mockResolvedValue({ exists: false, data: () => ({}) });
  docSet.mockReset().mockResolvedValue(undefined);

  global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => "" });
});

describe("api/verificar: manda el mail", () => {
  it("contesta que salió", async () => {
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(200);
    expect(res.cuerpo).toEqual({ enviado: true });
  });

  it("al mail de la SESIÓN, nunca al que venga en el cuerpo", async () => {
    /*
      Es la diferencia entre un endpoint y un formulario de spam abierto:
      sin esto, cualquiera con una cuenta manda mails de PiroMAD a la
      dirección que se le ocurra.
    */
    await handler(
      pedido({ body: { email: "victima@otrodominio.com" } }),
      respuesta(),
    );

    expect(generateEmailVerificationLink).toHaveBeenCalledWith(
      "ana@mail.com",
      expect.anything(),
    );
    expect(mailEnviado().to).toEqual(["ana@mail.com"]);
  });

  it("con el link apuntado a nuestra pantalla", async () => {
    await handler(pedido(), respuesta());
    const { html, text } = mailEnviado();

    expect(text).toContain(
      "https://www.piromad.com/auth/accion?mode=verifyEmail&oobCode=ABC123xyz",
    );
    /*
      En el HTML el & va escapado: dentro de un atributo, un & suelto es
      marcado inválido y algunos clientes de correo lo reparan a su manera.
      El navegador lo decodifica antes de pedir la página, así que el link
      que se abre es el mismo.
    */
    expect(html).toContain(
      "https://www.piromad.com/auth/accion?mode=verifyEmail&amp;oobCode=ABC123xyz",
    );
  });

  it("sin la apiKey adentro del cuerpo del mail", () => {
    return handler(pedido(), respuesta()).then(() => {
      expect(mailEnviado().html).not.toContain("apiKey");
    });
  });

  it("en español y desde el dominio propio", async () => {
    await handler(pedido(), respuesta());
    const mail = mailEnviado();
    expect(mail.subject).toMatch(/confirmá tu email/i);
    expect(mail.from).toContain("@piromad.com");
  });

  it("saluda por el nombre de pila", async () => {
    await handler(pedido(), respuesta());
    expect(mailEnviado().text).toContain("Hola Ana!");
  });

  it("busca el nombre en la cuenta cuando el token todavía no lo tiene", async () => {
    /*
      Pasa SIEMPRE al registrarse. El nombre se guarda con updateProfile
      después de crear la cuenta, pero el token que viaja hasta acá se
      emitió antes, así que no lo trae. Sin esto el mail de bienvenida
      —el único que todos reciben— saluda sin nombre.
    */
    verifyIdToken.mockResolvedValue({
      uid: "ana",
      email: "ana@mail.com",
      email_verified: false,
    });
    getUser.mockResolvedValue({ displayName: "Ana Pérez" });

    await handler(pedido(), respuesta());

    expect(getUser).toHaveBeenCalledWith("ana");
    expect(mailEnviado().text).toContain("Hola Ana!");
  });

  it("y si tampoco está ahí, saluda igual", async () => {
    verifyIdToken.mockResolvedValue({
      uid: "ana",
      email: "ana@mail.com",
      email_verified: false,
    });
    getUser.mockRejectedValue(new Error("vaya a saber"));

    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(200);
    expect(mailEnviado().text).toContain("Hola!");
  });
});

describe("api/verificar: lo que rechaza", () => {
  it("sin token no hace nada", async () => {
    const res = respuesta();
    await handler(pedido({ headers: {} }), res);
    expect(res.codigo).toBe(401);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("con un token que no vale tampoco", async () => {
    verifyIdToken.mockRejectedValue(new Error("expirado"));
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(401);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("solo POST", async () => {
    const res = respuesta();
    await handler(pedido({ method: "GET" }), res);
    expect(res.codigo).toBe(405);
  });

  it("si ya está verificado no manda otro mail", async () => {
    // Pasa al tocar "reenviar" en otra pestaña después de verificar.
    verifyIdToken.mockResolvedValue({
      uid: "ana",
      email: "ana@mail.com",
      email_verified: true,
    });

    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo).toEqual({ enviado: false, yaVerificado: true });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("una cuenta sin mail no puede verificar nada", async () => {
    verifyIdToken.mockResolvedValue({ uid: "ana", email_verified: false });
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(400);
  });
});

describe("api/verificar: el freno entre envíos", () => {
  it("dos seguidos no mandan dos mails", async () => {
    /*
      Tocar el botón dos veces, o un script, no tiene que poder usar el
      dominio de PiroMAD para inundar un buzón —y la reputación del
      dominio es lo que hace que los mails de pedido no caigan en spam—.
    */
    docGet.mockResolvedValue({
      exists: true,
      data: () => ({ ultimoMailVerificacion: new Date().toISOString() }),
    });

    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(429);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("pasado el minuto sí", async () => {
    const hace2min = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    docGet.mockResolvedValue({
      exists: true,
      data: () => ({ ultimoMailVerificacion: hace2min }),
    });

    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(200);
    expect(global.fetch).toHaveBeenCalled();
  });

  it("y anota cuándo fue, para el próximo", async () => {
    await handler(pedido(), respuesta());
    expect(docSet).toHaveBeenCalledWith(
      expect.objectContaining({
        ultimoMailVerificacion: expect.any(String),
      }),
      { merge: true },
    );
  });

  it("una fecha ilegible en la base no deja a nadie encerrado", async () => {
    // Mejor mandar de más que dejar a alguien sin poder verificar nunca.
    docGet.mockResolvedValue({
      exists: true,
      data: () => ({ ultimoMailVerificacion: "cualquier cosa" }),
    });

    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(200);
  });
});

describe("api/verificar: cuando algo falla", () => {
  it("sin RESEND_API_KEY lo dice y no finge que salió", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(500);
    expect(res.cuerpo.error).toMatch(/no pudimos/i);
  });

  it("si Resend rechaza, no dice que salió", async () => {
    /*
      Un "listo, fijate en tu correo" cuando el mail no salió deja a la
      persona esperando algo que no va a llegar.
    */
    global.fetch.mockResolvedValue({
      ok: false,
      status: 422,
      text: async () => "dominio sin verificar",
    });

    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(502);
  });

  it("si Firebase devuelve un link sin código, tampoco", async () => {
    generateEmailVerificationLink.mockResolvedValue("https://ejemplo.test/");
    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(500);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
