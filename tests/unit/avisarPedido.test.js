import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/*
  MANDAR EL AVISO.

  Dos reglas mandan acá, y las dos son sobre lo que NO puede pasar:

  1. UN FALLO DEL MAIL NO VOLTEA EL PEDIDO. Cuando esto corre, el pedido
     ya está escrito y el cliente ya vio que salió. Devolver un error
     porque no se pudo avisar le haría creer que no se mandó, y lo
     volvería a mandar.

  2. SIN CONFIGURAR, NO MANDA NADA Y NO ROMPE. En local y en los deploys
     de prueba no hay API key: ahí el pedido tiene que entrar igual.
*/
const fetchMock = vi.fn();
const original = globalThis.fetch;

const PEDIDO = {
  id: "ORD-1",
  total: 76600,
  buyer: { name: "Ana", email: "ana@mail.com", telefono: "1123456789" },
  envio: { direccion: "San Martín 742", ciudad: "Córdoba" },
  items: [{ codigo: "A12", nombre: "Artemisa", unidad: "unitario", cantidad: 2 }],
};

const cargar = async (env) => {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return (await import("../../api/_lib/avisarPedido.js")).avisarPedido;
};

const COMPLETO = {
  RESEND_API_KEY: "re_prueba",
  MAIL_AVISOS: "max@piromad.com",
  SITIO_URL: "https://www.piromad.com",
};

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
  globalThis.fetch = fetchMock;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  globalThis.fetch = original;
  vi.restoreAllMocks();
});

describe("avisarPedido", () => {
  it("le manda el aviso a la casilla configurada", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    const [url, opciones] = fetchMock.mock.calls[0];
    expect(url).toMatch(/resend\.com/);
    expect(JSON.parse(opciones.body).to).toEqual(["max@piromad.com"]);
  });

  it("sale desde el dominio propio", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    expect(JSON.parse(fetchMock.mock.calls[0][1].body).from).toMatch(
      /@piromad\.com/,
    );
  });

  it("el Reply-To es el CLIENTE", async () => {
    /*
      Es lo que convierte el aviso en una herramienta: se contesta el mail
      y la respuesta le llega a la persona que hizo el pedido, sin copiar
      la dirección a mano.
    */
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    const cuerpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(cuerpo.reply_to).toBe("ana@mail.com");
  });

  it("si el cliente no dejó mail, no inventa un Reply-To", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido({ ...PEDIDO, buyer: { name: "Ana" } });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body).reply_to).toBeUndefined();
  });

  it("manda las dos versiones, HTML y texto", async () => {
    // Hay clientes de correo que no muestran HTML, y el texto plano
    // también pesa para no caer en spam.
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    const cuerpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(cuerpo.html).toMatch(/Ana/);
    expect(cuerpo.text).toMatch(/Ana/);
  });

  it("lleva la clave en la cabecera", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer re_prueba",
    );
  });
});

describe("avisarPedido: lo que NO puede pasar", () => {
  it("sin API key no manda nada y NO rompe", async () => {
    // En local y en los deploys de prueba no hay clave: el pedido tiene
    // que entrar igual.
    const avisarPedido = await cargar({
      ...COMPLETO,
      RESEND_API_KEY: undefined,
    });

    await expect(avisarPedido(PEDIDO)).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sin casilla de avisos, no manda el de Max y no rompe", async () => {
    /*
      La confirmación al cliente SÍ sale igual: van por separado a
      propósito, y que falte configurar una casilla no puede dejar al
      cliente sin saber si su pedido entró.
    */
    const avisarPedido = await cargar({ ...COMPLETO, MAIL_AVISOS: undefined });

    await expect(avisarPedido(PEDIDO)).resolves.toBeUndefined();
    const destinos = fetchMock.mock.calls.map(
      ([, o]) => JSON.parse(o.body).to[0],
    );
    expect(destinos).not.toContain("max@piromad.com");
  });

  it("sin mail de nadie, no manda nada", async () => {
    const avisarPedido = await cargar({ ...COMPLETO, MAIL_AVISOS: undefined });
    await avisarPedido({ ...PEDIDO, buyer: { name: "Ana" } });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("si Resend contesta un error, NO tira", async () => {
    /*
      El pedido ya está escrito y el cliente ya vio que salió. Un error acá
      le haría creer que no se mandó, y lo volvería a mandar.
    */
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      text: async () => "dominio no verificado",
    });
    const avisarPedido = await cargar(COMPLETO);

    await expect(avisarPedido(PEDIDO)).resolves.toBeUndefined();
  });

  it("y lo deja en los logs, para poder enterarse", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      text: async () => "dominio no verificado",
    });
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    expect(console.error).toHaveBeenCalled();
  });

  it("si se cae la red, tampoco tira", async () => {
    fetchMock.mockRejectedValue(new Error("sin red"));
    const avisarPedido = await cargar(COMPLETO);

    await expect(avisarPedido(PEDIDO)).resolves.toBeUndefined();
  });

  it("con un pedido a medio armar tampoco", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await expect(avisarPedido({})).resolves.toBeUndefined();
  });
});

describe("avisarPedido: los dos mails", () => {
  it("manda el aviso a Max Y la confirmación al cliente", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const destinos = fetchMock.mock.calls.map(
      ([, o]) => JSON.parse(o.body).to[0],
    );
    expect(destinos).toContain("max@piromad.com");
    expect(destinos).toContain("ana@mail.com");
  });

  it("el del cliente dice que no se cobra nada ahora", async () => {
    // Es lo que evita que se quede esperando una pantalla de pago.
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    const alCliente = fetchMock.mock.calls
      .map(([, o]) => JSON.parse(o.body))
      .find((c) => c.to[0] === "ana@mail.com");

    expect(alCliente.text).toMatch(/no se cobra nada/i);
  });

  it("y su Reply-To apunta a Max, no a un buzón que nadie lee", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido(PEDIDO);

    const alCliente = fetchMock.mock.calls
      .map(([, o]) => JSON.parse(o.body))
      .find((c) => c.to[0] === "ana@mail.com");

    expect(alCliente.reply_to).toBe("max@piromad.com");
  });

  it("sin mail del cliente, el aviso a Max sale igual", async () => {
    const avisarPedido = await cargar(COMPLETO);
    await avisarPedido({ ...PEDIDO, buyer: { name: "Ana" } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toEqual([
      "max@piromad.com",
    ]);
  });

  it("sin MAIL_AVISOS, la confirmación al cliente sale igual", async () => {
    /*
      Van por separado a proposito: que falte configurar una casilla no
      puede dejar al cliente sin saber si su pedido entró.
    */
    const avisarPedido = await cargar({ ...COMPLETO, MAIL_AVISOS: undefined });
    await avisarPedido(PEDIDO);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toEqual([
      "ana@mail.com",
    ]);
  });

  it("si uno de los dos falla, el otro sale igual", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => "error",
    });
    const avisarPedido = await cargar(COMPLETO);

    await expect(avisarPedido(PEDIDO)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
