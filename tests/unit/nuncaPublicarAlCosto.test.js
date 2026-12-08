import { describe, it, expect } from "vitest";
import { margenValidoParaPublicar } from "@/constants/recargo";
import { paraGuardar } from "@/pages/Admin/conCosto";
import { recalculoDe } from "@/pages/Admin/recalcularPrecios";

/*
  PUBLICAR UN COSTO COMO PRECIO DE VENTA NO PUEDE PASAR NUNCA.

  Ya pasó dos veces, por dos caminos distintos y sin que nadie se entere:

  1. Un panel viejo guardó productos contra la base ya migrada.
  2. La subida de lista no recibía el margen y usaba su valor por
     defecto, cero.

  Las dos veces el síntoma fue el mismo: el catálogo entero con los
  costos a la vista, sin un error, sin un cartel, sin nada. Se descubrió
  leyendo la base.

  Tapar los caminos de a uno no alcanza, porque siempre hay un camino
  más: el próximo producto nuevo, el próximo import. La guarda va DONDE
  SE HACE LA CUENTA, que es por donde pasan todos.
*/

const COSTO = { presentaciones: { unitario: { precio: 10000 } } };

describe("margenValidoParaPublicar", () => {
  it("un margen normal sirve", () => {
    expect(margenValidoParaPublicar(35)).toBe(true);
    expect(margenValidoParaPublicar(1)).toBe(true);
  });

  it("CERO NO: publicar con cero es publicar el costo", () => {
    expect(margenValidoParaPublicar(0)).toBe(false);
  });

  it("tampoco nada, ni algo que no sea un número", () => {
    /*
      Cero y undefined llegan de los mismos dos lados: un componente que
      se olvidó de pasar el margen, o una lectura de `config/margen` que
      falló. Los dos terminan igual de mal.
    */
    for (const valor of [undefined, null, NaN, "treinta", -10]) {
      expect(margenValidoParaPublicar(valor)).toBe(false);
    }
  });
});

describe("paraGuardar: la guarda donde se hace la cuenta", () => {
  it("con margen publica costo + margen", () => {
    const { publico } = paraGuardar(COSTO, 35);
    expect(publico.presentaciones.unitario.precio).toBe(13500);
  });

  it("y guarda el costo aparte, sin tocar", () => {
    expect(paraGuardar(COSTO, 35).costo.presentaciones.unitario.precio).toBe(
      10000,
    );
  });

  it("SIN MARGEN NO DEVUELVE NADA: TIRA", () => {
    /*
      Tirar y no devolver el costo es la diferencia entre un producto que
      no se guarda —y la pantalla lo dice— y un producto publicado al
      costo que nadie mira hasta que alguien compra.
    */
    expect(() => paraGuardar(COSTO, 0)).toThrow();
    expect(() => paraGuardar(COSTO, undefined)).toThrow();
  });

  it("y el mensaje dice qué pasó, no un 'error inesperado'", () => {
    expect(() => paraGuardar(COSTO, 0)).toThrow(/margen/i);
  });
});

describe("recalculoDe: el otro camino, el de republicar", () => {
  const costos = new Map([["A12", COSTO]]);
  const publicados = [
    { codigo: "A12", nombre: "Artemisa", presentaciones: { unitario: { precio: 13500 } } },
  ];

  it("con margen arma la lista de lo que cambia", () => {
    expect(recalculoDe(costos, publicados, 50)).toHaveLength(1);
  });

  it("CON CERO NO DEVUELVE NADA PARA ESCRIBIR", () => {
    /*
      Acá no se tira: esta función solo arma la lista de lo que HABRÍA que
      escribir, y la pantalla la usa para contar cuántos precios va a
      tocar. Devolver vacío apaga el botón, que es exactamente lo que
      tiene que pasar cuando no hay margen con el que publicar.
    */
    expect(recalculoDe(costos, publicados, 0)).toEqual([]);
  });

  it("ni con un margen que no se pudo leer", () => {
    expect(recalculoDe(costos, publicados, undefined)).toEqual([]);
  });
});
