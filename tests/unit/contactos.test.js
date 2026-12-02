import { describe, it, expect } from "vitest";
import {
  normalizarFicha,
  errorDeFicha,
  unirContactos,
  conPedidos,
} from "@/pages/Admin/contactos";

/*
  LA AGENDA DEL PANEL: dos orígenes, una sola lista.

  Hay gente con cuenta —se registró, compró por la web— y gente que escribió
  por WhatsApp y nunca entró. Los dos son clientes y Max los quiere ver
  juntos, con sus datos y sus pedidos.

  Lo que los distingue es con qué se los identifica: una cuenta tiene `uid`,
  que es de Firebase; una ficha tiene el id de su documento. Los pedidos
  guardan uno o el otro, y de ahí sale el historial.
*/

const USUARIOS = [
  {
    uid: "u1",
    nombre: "Ana Pérez",
    email: "ana@mail.com",
    telefono: "1123456789",
    direccion: "San Martín 742",
    ciudad: "Córdoba",
  },
];

const FICHAS = [
  {
    id: "c1",
    nombre: "Beto Gómez",
    telefono: "1198765432",
    direccion: "Rivadavia 100",
    ciudad: "Alta Gracia",
  },
];

describe("normalizarFicha", () => {
  it("recorta los espacios de los textos", () => {
    const ficha = normalizarFicha({ nombre: "  Ana  ", ciudad: " Córdoba " });
    expect(ficha.nombre).toBe("Ana");
    expect(ficha.ciudad).toBe("Córdoba");
  });

  it("del teléfono guarda solo los dígitos", () => {
    // Lo que se guarda es lo que después abre WhatsApp: un "11 2345-6789"
    // con guiones no sirve para armar el link.
    expect(normalizarFicha({ telefono: "11 2345-6789" }).telefono).toBe(
      "1123456789",
    );
  });

  it("completa con vacío lo que no vino", () => {
    // Una ficha con campos undefined se escribe en Firestore con undefined
    // y la lectura después rompe al comparar.
    expect(normalizarFicha({ nombre: "Ana" })).toEqual({
      nombre: "Ana",
      telefono: "",
      email: "",
      direccion: "",
      ciudad: "",
      nota: "",
    });
  });

  it("no deja pasar campos de más", () => {
    // La ficha la escribe un formulario del panel; volcar el objeto entero
    // dejaría entrar cualquier cosa a la base.
    const ficha = normalizarFicha({ nombre: "Ana", role: "admin", saldo: 999 });
    expect(ficha).not.toHaveProperty("role");
    expect(ficha).not.toHaveProperty("saldo");
  });
});

describe("errorDeFicha", () => {
  it("el nombre es obligatorio", () => {
    // Sin nombre la agenda es una lista de teléfonos sueltos.
    expect(errorDeFicha({ telefono: "1123456789" })).toMatch(/nombre/i);
  });

  it("el teléfono es obligatorio", () => {
    // Es la única forma de contactar a alguien que no dejó mail.
    expect(errorDeFicha({ nombre: "Ana" })).toMatch(/tel/i);
  });

  it("un teléfono que no sirve para WhatsApp se avisa", () => {
    expect(errorDeFicha({ nombre: "Ana", telefono: "123" })).toBeTruthy();
  });

  it("con nombre y teléfono alcanza", () => {
    // Lo demás se completa cuando se sepa: pedir todo frena la carga.
    expect(errorDeFicha({ nombre: "Ana", telefono: "1123456789" })).toBeNull();
  });
});

describe("unirContactos", () => {
  it("junta las cuentas y las fichas", () => {
    expect(unirContactos(USUARIOS, FICHAS)).toHaveLength(2);
  });

  it("dice de dónde viene cada uno", () => {
    /*
      Importa en pantalla: a una cuenta no se le pueden editar los datos
      —son de esa persona, que los cambia desde su perfil— y a una ficha sí.
    */
    const contactos = unirContactos(USUARIOS, FICHAS);
    expect(contactos.find((c) => c.nombre === "Ana Pérez").origen).toBe("cuenta");
    expect(contactos.find((c) => c.nombre === "Beto Gómez").origen).toBe("ficha");
  });

  it("los ordena por nombre", () => {
    const nombres = unirContactos(USUARIOS, FICHAS).map((c) => c.nombre);
    expect(nombres).toEqual(["Ana Pérez", "Beto Gómez"]);
  });

  it("una cuenta sin nombre se muestra por su mail", () => {
    // Pasa con quien entró con Google y nunca completó el perfil.
    const [uno] = unirContactos([{ uid: "u9", email: "x@mail.com" }], []);
    expect(uno.nombre).toBe("x@mail.com");
  });

  it("conserva con qué se identifica cada uno", () => {
    const contactos = unirContactos(USUARIOS, FICHAS);
    expect(contactos.find((c) => c.origen === "cuenta").uid).toBe("u1");
    expect(contactos.find((c) => c.origen === "ficha").clienteId).toBe("c1");
  });

  it("sin nada devuelve una lista vacía", () => {
    expect(unirContactos(undefined, undefined)).toEqual([]);
  });
});

describe("conPedidos", () => {
  const PEDIDOS = [
    { id: "o1", buyer: { uid: "u1" }, date: "2026-11-01T10:00:00.000Z", total: 1000 },
    { id: "o2", buyer: { uid: "u1" }, date: "2026-12-01T10:00:00.000Z", total: 2000 },
    { id: "o3", buyer: { uid: null, clienteId: "c1" }, date: "2026-10-01T10:00:00.000Z", total: 500 },
  ];

  it("cuenta los pedidos de cada uno", () => {
    const contactos = conPedidos(unirContactos(USUARIOS, FICHAS), PEDIDOS);
    expect(contactos.find((c) => c.uid === "u1").pedidos).toBe(2);
    expect(contactos.find((c) => c.clienteId === "c1").pedidos).toBe(1);
  });

  it("los pedidos de una ficha se encuentran por su id", () => {
    /*
      Una ficha no tiene uid: si se buscara por uid, el pedido cargado a
      mano no aparecería en ningún historial y el panel diría que ese
      cliente nunca compró.
    */
    const [, beto] = conPedidos(unirContactos(USUARIOS, FICHAS), PEDIDOS);
    expect(beto.pedidos).toBe(1);
  });

  it("guarda la fecha del último, que es lo que se mira", () => {
    const ana = conPedidos(unirContactos(USUARIOS, []), PEDIDOS)[0];
    expect(ana.ultimo).toBe("2026-12-01T10:00:00.000Z");
  });

  it("quien no compró nunca queda en cero y sin fecha", () => {
    const [uno] = conPedidos(unirContactos([{ uid: "u9", email: "x@m.com" }], []), PEDIDOS);
    expect(uno.pedidos).toBe(0);
    expect(uno.ultimo).toBeNull();
  });

  it("sin pedidos no rompe", () => {
    expect(conPedidos(unirContactos(USUARIOS, FICHAS), undefined)).toHaveLength(2);
  });
});
