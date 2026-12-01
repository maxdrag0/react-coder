import { describe, it, beforeAll, afterAll, afterEach } from "vitest";
import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { montarEntorno, limpiar } from "./helpers.js";

/*
  EL AGUJERO QUE CIERRA: el precio de lista del proveedor vivía en
  `products`, que es de lectura pública, y el recargo en `config/precios`,
  también público. Con los dos datos cualquiera despejaba el costo del
  negocio en dos clics.

  Las reglas de Firestore son por DOCUMENTO, no por campo: no se puede dejar
  leer el precio de venta y esconder el costo si viven juntos. Por eso el
  costo se mudó a su propia colección, y el recargo a su propio documento.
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

describe("costos: el precio de lista del proveedor", () => {
  it("un visitante NO lo puede leer", async () => {
    await sembrar("costos/p1", { presentaciones: { unitario: { precio: 10000 } } });
    await assertFails(getDoc(doc(anon().firestore(), "costos/p1")));
  });

  it("un cliente con sesión tampoco", async () => {
    // Tener cuenta en la tienda no es ser del negocio.
    await sembrar("costos/p1", { presentaciones: { unitario: { precio: 10000 } } });
    await assertFails(getDoc(doc(cliente().firestore(), "costos/p1")));
  });

  it("el admin sí", async () => {
    await sembrar("costos/p1", { presentaciones: { unitario: { precio: 10000 } } });
    await assertSucceeds(getDoc(doc(admin().firestore(), "costos/p1")));
  });

  it("solo el admin escribe", async () => {
    await assertFails(setDoc(doc(anon().firestore(), "costos/p1"), { x: 1 }));
    await assertFails(setDoc(doc(cliente().firestore(), "costos/p1"), { x: 1 }));
    await assertSucceeds(
      setDoc(doc(admin().firestore(), "costos/p1"), {
        presentaciones: { unitario: { precio: 10000 } },
      }),
    );
  });
});

describe("config/margen: el porcentaje que se le carga", () => {
  it("un visitante NO lo puede leer", async () => {
    // Con el precio final a la vista, el porcentaje revela el costo: es una
    // división.
    await sembrar("config/margen", { recargo: 40 });
    await assertFails(getDoc(doc(anon().firestore(), "config/margen")));
  });

  it("el admin sí", async () => {
    await sembrar("config/margen", { recargo: 40 });
    await assertSucceeds(getDoc(doc(admin().firestore(), "config/margen")));
  });
});

describe("config/tienda: lo que la tienda necesita saber", () => {
  it("es público: la tienda tiene que saber si muestra precios", async () => {
    // El modo presupuesto se decide antes de que nadie inicie sesión.
    await sembrar("config/tienda", { sinPrecios: false });
    await assertSucceeds(getDoc(doc(anon().firestore(), "config/tienda")));
  });

  it("pero solo el admin lo cambia", async () => {
    await assertFails(
      setDoc(doc(cliente().firestore(), "config/tienda"), { sinPrecios: true }),
    );
    await assertSucceeds(
      setDoc(doc(admin().firestore(), "config/tienda"), { sinPrecios: true }),
    );
  });
});
