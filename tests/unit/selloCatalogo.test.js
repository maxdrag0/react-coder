// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  leerCatalogo,
  guardarCatalogo,
  invalidarCatalogo,
} from "@/services/firebase/cacheCatalogo";

/*
  EL SELLO DEL CATALOGO: como se enteran los VISITANTES de que cambiaron los
  precios.

  El cache del catalogo vive en el sessionStorage de cada persona y dura
  media hora. `invalidarCatalogo()` solo limpia el navegador donde corre, o
  sea el del admin: cuando Max cambia el porcentaje, el cliente que tiene la
  tienda abierta sigue viendo los precios viejos hasta media hora, y
  recargar no alcanza porque el cache sobrevive a la recarga.

  Por eso el catalogo se guarda JUNTO al sello que tenia cuando se armo. El
  sello vive en `config/tienda` —publico y de una sola lectura— y cambia
  cada vez que se republica un precio. Si el sello de hoy no es el de la
  entrada guardada, la entrada no sirve.

  Es una lectura de un documento contra un barrido de trescientos: el cache
  sigue cumpliendo, y deja de mentir.
*/

const PRODUCTOS = [{ codigo: "1", nombre: "Torta", precio: 1000 }];
const OTROS = [{ codigo: "1", nombre: "Torta", precio: 1500 }];

beforeEach(() => {
  sessionStorage.clear();
  invalidarCatalogo();
});

describe("el cache del catalogo contra el sello", () => {
  it("lo guardado con un sello se lee con el mismo sello", () => {
    guardarCatalogo(null, PRODUCTOS, "v1");
    expect(leerCatalogo(null, "v1")).toEqual(PRODUCTOS);
  });

  it("NO se lee con un sello distinto", () => {
    // Es el caso que importa: Max cambio el precio y el visitante tiene el
    // catalogo viejo cacheado.
    guardarCatalogo(null, PRODUCTOS, "v1");
    expect(leerCatalogo(null, "v2")).toBeNull();
  });

  it("vuelve a servir en cuanto se guarda con el sello nuevo", () => {
    guardarCatalogo(null, PRODUCTOS, "v1");
    guardarCatalogo(null, OTROS, "v2");
    expect(leerCatalogo(null, "v2")).toEqual(OTROS);
  });

  it("una entrada guardada sin sello no sirve cuando hay sello", () => {
    /*
      Es el cache que quedo de antes de esta version. No se puede saber si
      sus precios son los de hoy, y ante la duda se vuelve a preguntar: una
      consulta de mas contra un precio equivocado a la vista.
    */
    guardarCatalogo(null, PRODUCTOS);
    expect(leerCatalogo(null, "v1")).toBeNull();
  });

  it("sin sello conocido se comporta como siempre", () => {
    /*
      `null` es "no se pudo leer la config". Ahi manda el vencimiento de
      media hora: dejar la tienda sin catalogo porque no se pudo leer un
      sello seria apagar la tienda por el campo menos importante.
    */
    guardarCatalogo(null, PRODUCTOS, "v1");
    expect(leerCatalogo(null, null)).toEqual(PRODUCTOS);
  });

  it("el sello viaja en el almacenamiento, no solo en memoria", () => {
    // Si no, la pestaña nueva del visitante lee la entrada vieja y no puede
    // comparar nada.
    guardarCatalogo("Tortas", PRODUCTOS, "v1");
    const crudo = JSON.parse(sessionStorage.getItem("catalogo:Tortas"));
    expect(crudo.sello).toBe("v1");
  });

  it("el sello se compara por categoria, como el resto", () => {
    guardarCatalogo("Tortas", PRODUCTOS, "v1");
    guardarCatalogo("Petardos", OTROS, "v1");
    expect(leerCatalogo("Tortas", "v2")).toBeNull();
    expect(leerCatalogo("Petardos", "v2")).toBeNull();
  });
});
