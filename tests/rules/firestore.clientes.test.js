import { describe, it, beforeAll, afterAll, afterEach } from "vitest";
import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { montarEntorno, limpiar } from "./helpers.js";

/*
  LAS FICHAS DE CLIENTE Y LOS PEDIDOS CARGADOS A MANO.

  Mucha gente le escribe por fuera de la página: WhatsApp, el local, un
  conocido. Esas personas no tienen cuenta, así que Max se guarda una ficha
  —nombre, teléfono, dirección— y le arma el pedido él.

  La ficha es UN DATO DEL NEGOCIO: son los datos personales de terceros que
  nadie cargó en un formulario propio. Solo el admin, de los dos lados.

  Y los pedidos a mano los crea el panel, no el servidor. Hasta ahora
  `compras` tenía `create: if false` para TODOS, porque un cliente que
  pudiera crearlos mandaría el total que quiera. Para el admin eso no
  aplica: ya puede escribir cualquier total sobre cualquier pedido con
  `update`, así que dejarlo crear no le da ningún poder nuevo.
*/
let env;

beforeAll(async () => {
  env = await montarEntorno();
});
afterEach(async () => {
  await limpiar(env);
});
afterAll(async () => {
  await env.cleanup();
});

async function sembrar(ruta, data) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), ruta), data);
  });
}

const anon = () => env.unauthenticatedContext();
const cliente = () => env.authenticatedContext("cliente");
const admin = () => env.authenticatedContext("jefe", { admin: true });

const FICHA = {
  nombre: "Ana Pérez",
  telefono: "1123456789",
  direccion: "San Martín 742",
  ciudad: "Córdoba",
};

const PEDIDO = {
  buyer: { uid: null, clienteId: "c1", name: "Ana Pérez", telefono: "1123456789" },
  items: [],
  total: null,
  presupuesto: true,
  estado: "nuevo",
  date: "2026-12-02T10:00:00.000Z",
};

describe("clientes: las fichas son del negocio", () => {
  it("un visitante NO las puede leer", async () => {
    await sembrar("clientes/c1", FICHA);
    await assertFails(getDoc(doc(anon().firestore(), "clientes/c1")));
  });

  it("un cliente con sesión tampoco", async () => {
    /*
      Son los datos personales de OTRAS personas: teléfono y dirección de
      gente que nunca entró a la web. Tener cuenta no da derecho a leerlos.
    */
    await sembrar("clientes/c1", FICHA);
    await assertFails(getDoc(doc(cliente().firestore(), "clientes/c1")));
  });

  it("ni las puede escribir", async () => {
    await assertFails(
      setDoc(doc(cliente().firestore(), "clientes/c2"), FICHA),
    );
  });

  it("el admin las lee", async () => {
    await sembrar("clientes/c1", FICHA);
    await assertSucceeds(getDoc(doc(admin().firestore(), "clientes/c1")));
  });

  it("el admin las crea", async () => {
    await assertSucceeds(setDoc(doc(admin().firestore(), "clientes/c2"), FICHA));
  });

  it("el admin las borra", async () => {
    await sembrar("clientes/c1", FICHA);
    await assertSucceeds(deleteDoc(doc(admin().firestore(), "clientes/c1")));
  });
});

describe("compras: el pedido cargado a mano", () => {
  it("el admin puede crear un pedido", async () => {
    // Es lo que habilita cargar a mano a quien escribió por WhatsApp.
    await assertSucceeds(
      setDoc(doc(admin().firestore(), "compras/MAN-1"), PEDIDO),
    );
  });

  it("un cliente con sesión NO puede crear uno", async () => {
    /*
      Sigue siendo lo que impide que alguien mande un pedido con el total
      que quiera: revalidar el total desde las reglas es imposible, porque
      exigiría un get() por producto del carrito y Firestore topea en 10.
    */
    await assertFails(
      setDoc(doc(cliente().firestore(), "compras/TRUCO"), {
        ...PEDIDO,
        buyer: { uid: "cliente", name: "Cliente" },
        total: 1,
      }),
    );
  });

  it("un visitante tampoco", async () => {
    await assertFails(
      setDoc(doc(anon().firestore(), "compras/TRUCO"), PEDIDO),
    );
  });

  it("un pedido sin uid no lo puede leer ningún cliente", async () => {
    /*
      El pedido de una ficha no tiene cuenta detrás: `uid` va en null a
      propósito, así no hay uid que pueda coincidir con el de nadie.
    */
    await sembrar("compras/MAN-1", PEDIDO);
    await assertFails(getDoc(doc(cliente().firestore(), "compras/MAN-1")));
  });

  it("y el admin sí", async () => {
    await sembrar("compras/MAN-1", PEDIDO);
    await assertSucceeds(getDoc(doc(admin().firestore(), "compras/MAN-1")));
  });
});
