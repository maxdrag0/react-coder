import { describe, it, expect, vi, beforeEach } from "vitest";

/*
  Con el modo presupuesto prendido, el servidor NO cotiza.

  Es el unico lugar que no se puede saltear: el carrito vive en el navegador
  y guarda los precios que se vieron, asi que alguien que vuelve al dia
  siguiente con un carrito de la semana pasada manda precios viejos. Si el
  servidor los mirara, cotizaria con numeros que el dueno ya apago.
*/
const verifyIdToken = vi.fn();
const getAll = vi.fn();
const set = vi.fn();
const getPerfil = vi.fn();
const getConfig = vi.fn();

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n) => ({ __incremento: n }) },
}));

vi.mock("../../api/_lib/firebaseAdmin.js", () => ({
  auth: { verifyIdToken: (...a) => verifyIdToken(...a) },
  db: {
    getAll: (...a) => getAll(...a),
    batch: () => ({ update: vi.fn(), commit: vi.fn().mockResolvedValue() }),
    collection: (nombre) => ({
      doc: (id) => ({
        id,
        set: (...a) => set(...a),
        get: (...a) =>
          nombre === "config" ? getConfig(...a) : getPerfil(...a),
      }),
    }),
  },
}));

const { default: handler } = await import("../../api/orden.js");

const respuesta = () => {
  const r = { codigo: null, cuerpo: null };
  r.status = (c) => ((r.codigo = c), r);
  r.json = (b) => ((r.cuerpo = b), r);
  return r;
};

const PRODUCTO = {
  codigo: "A12",
  nombre: "Torta 100 tiros",
  estado: "activo",
  presentaciones: { unitario: { precio: 8000 } },
};

const docDe = (p) => ({ exists: true, id: p.codigo, data: () => p });

const pedido = (extra = {}) => ({
  method: "POST",
  headers: { authorization: "Bearer token-valido" },
  body: {
    idempotencia: "uuid-1",
    items: [
      {
        codigo: "A12",
        unidad: "unitario",
        modelo: null,
        cantidad: 2,
        precioVisto: 8000,
        ...extra,
      },
    ],
  },
});

const ordenGuardada = () => set.mock.calls.find((c) => c[0]?.items)?.[0];

const modo = (sinPrecios) =>
  getConfig.mockResolvedValue({
    exists: true,
    data: () => ({ recargo: 0, sinPrecios }),
  });

beforeEach(() => {
  verifyIdToken.mockReset().mockResolvedValue({
    uid: "ana",
    email: "ana@mail.com",
    name: "Ana",
    email_verified: true,
  });
  getAll.mockReset().mockResolvedValue([docDe(PRODUCTO)]);
  set.mockReset().mockResolvedValue(undefined);
  getPerfil.mockReset().mockResolvedValue({
    exists: true,
    data: () => ({
      telefono: "1123456789",
      direccion: "San Martín 742",
      ciudad: "Córdoba",
    }),
  });
  modo(true);
});

describe("api/orden con el modo presupuesto prendido", () => {
  it("acepta el pedido", async () => {
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(201);
  });

  it("lo marca como presupuesto", async () => {
    await handler(pedido(), respuesta());
    expect(ordenGuardada().presupuesto).toBe(true);
  });

  it("no guarda ningún total", async () => {
    // Un total de cero se leería como "pedido de $0" en el panel y en el
    // Excel. Vacío dice lo que pasa: todavía no hay precio.
    await handler(pedido(), respuesta());
    expect(ordenGuardada().total).toBeNull();
  });

  it("los renglones no llevan precio", async () => {
    const renglon = ordenGuardada.length;
    await handler(pedido(), respuesta());
    const [item] = ordenGuardada().items;
    expect(item.precioUnidad).toBeUndefined();
    expect(item.subtotal).toBeUndefined();
    expect(renglon).toBeDefined();
  });

  it("pero sí guarda QUÉ pidieron", async () => {
    // Es todo el punto del presupuesto: saber qué hay que cotizar.
    await handler(pedido(), respuesta());
    const [item] = ordenGuardada().items;
    expect(item).toMatchObject({
      codigo: "A12",
      nombre: "Torta 100 tiros",
      unidad: "unitario",
      cantidad: 2,
    });
  });

  it("ignora el precio que manda el navegador", async () => {
    // El carrito guarda el precio que se vio. Uno de la semana pasada no
    // tiene que devolver 409: no hay nada que reconciliar.
    const res = respuesta();
    await handler(pedido({ precioVisto: 1 }), res);
    expect(res.codigo).toBe(201);
  });

  it("sigue rechazando un producto que ya no está", async () => {
    getAll.mockResolvedValue([{ exists: false, id: "A12" }]);
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(409);
    expect(res.cuerpo.problemas[0].tipo).toBe("inexistente");
  });

  it("sigue rechazando un producto oculto", async () => {
    // Que no haya precios no significa que se pueda pedir cualquier cosa.
    getAll.mockResolvedValue([docDe({ ...PRODUCTO, estado: "oculto" })]);
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(409);
    expect(res.cuerpo.problemas[0].tipo).toBe("no_disponible");
  });

  it("sigue rechazando una forma de venta que el producto no tiene", async () => {
    const res = respuesta();
    await handler(pedido({ unidad: "bulto" }), res);
    expect(res.codigo).toBe(409);
    expect(res.cuerpo.problemas[0].tipo).toBe("sin_presentacion");
  });

  it("sigue exigiendo la dirección", async () => {
    getPerfil.mockResolvedValue({
      exists: true,
      data: () => ({ telefono: "1123456789" }),
    });
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(422);
  });
});

describe("api/orden con los precios prendidos", () => {
  it("cotiza como siempre", async () => {
    modo(false);
    const res = respuesta();
    await handler(pedido(), res);

    expect(res.codigo).toBe(201);
    expect(ordenGuardada().total).toBe(16000);
    expect(ordenGuardada().items[0].precioUnidad).toBe(8000);
  });

  it("no marca el pedido como presupuesto", async () => {
    modo(false);
    await handler(pedido(), respuesta());
    expect(ordenGuardada().presupuesto).toBe(false);
  });

  it("y sigue devolviendo 409 si el precio cambió", async () => {
    modo(false);
    const res = respuesta();
    await handler(pedido({ precioVisto: 1 }), res);
    expect(res.codigo).toBe(409);
  });
});

describe("api/orden sin documento de configuración", () => {
  it("cotiza: es una tienda que nunca tocó el interruptor", async () => {
    getConfig.mockResolvedValue({ exists: false });
    const res = respuesta();
    await handler(pedido(), res);
    expect(res.codigo).toBe(201);
    expect(ordenGuardada().total).toBe(16000);
  });
});
