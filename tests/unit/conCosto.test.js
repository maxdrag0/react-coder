import { describe, it, expect } from "vitest";
import { conCosto, conCostos, paraGuardar } from "@/pages/Admin/conCosto";

/*
  El panel trabaja con COSTOS y la tienda publica PRECIOS DE VENTA. Este
  modulo traduce entre los dos.

  El bug que esto arregla: despues de separar las colecciones, el panel
  seguia leyendo `products` —que ahora tiene el precio de venta— y le
  mostraba al dueno el precio del cliente donde iba su costo.
*/
const PUBLICADO = {
  codigo: "A12",
  nombre: "Artemisa",
  presentaciones: { unitario: { precio: 6700 }, display: { precio: 40000 } },
};

const COSTOS = new Map([
  [
    "A12",
    {
      presentaciones: { unitario: { precio: 4950 }, display: { precio: 29600 } },
      modelos: null,
    },
  ],
]);

describe("conCosto", () => {
  it("le pone al producto los precios de costo", () => {
    const panel = conCosto(PUBLICADO, COSTOS);
    expect(panel.presentaciones.unitario.precio).toBe(4950);
    expect(panel.presentaciones.display.precio).toBe(29600);
  });

  it("no toca el resto del producto", () => {
    expect(conCosto(PUBLICADO, COSTOS).nombre).toBe("Artemisa");
  });

  it("no modifica el original", () => {
    conCosto(PUBLICADO, COSTOS);
    expect(PUBLICADO.presentaciones.unitario.precio).toBe(6700);
  });

  it("sin costo guardado devuelve el producto tal cual", () => {
    // Un producto que todavia no paso por el panel nuevo: mostrar su precio
    // de venta es mejor que mostrarlo sin precio.
    expect(conCosto(PUBLICADO, new Map()).presentaciones.unitario.precio).toBe(
      6700,
    );
  });

  it("no explota sin mapa de costos", () => {
    expect(conCosto(PUBLICADO, undefined)).toBe(PUBLICADO);
  });

  it("trae los modelos del costo cuando los hay", () => {
    const conModelos = new Map([
      [
        "B7",
        {
          presentaciones: null,
          modelos: [
            {
              id: "rojo",
              etiqueta: "Rojo",
              presentaciones: { display: { precio: 15250 } },
            },
          ],
        },
      ],
    ]);
    const publicado = {
      codigo: "B7",
      modelos: [
        {
          id: "rojo",
          etiqueta: "Rojo",
          presentaciones: { display: { precio: 20600 } },
        },
      ],
    };

    expect(
      conCosto(publicado, conModelos).modelos[0].presentaciones.display.precio,
    ).toBe(15250);
  });
});

describe("conCostos", () => {
  it("traduce la lista entera", () => {
    const [uno] = conCostos([PUBLICADO], COSTOS);
    expect(uno.presentaciones.unitario.precio).toBe(4950);
  });

  it("con una lista vacía no explota", () => {
    expect(conCostos(undefined, COSTOS)).toEqual([]);
  });
});

describe("paraGuardar", () => {
  const delFormulario = {
    nombre: "Artemisa",
    presentaciones: { unitario: { precio: 4950 } },
  };

  it("publica el precio con el margen aplicado", () => {
    // 4950 + 35% = 6682,5, que redondea para arriba al múltiplo de 100.
    expect(
      paraGuardar(delFormulario, 35).publico.presentaciones.unitario.precio,
    ).toBe(6700);
  });

  it("guarda aparte el costo que se escribió", () => {
    expect(paraGuardar(delFormulario, 35).costo.presentaciones).toEqual({
      unitario: { precio: 4950 },
    });
  });

  it("SIN MARGEN NO GUARDA NADA: tira", () => {
    /*
      Antes devolvía el costo como precio público, y eso ya rompió el
      catálogo dos veces sin que nadie se enterara: cero y "no pude leer
      el margen" llegan acá iguales.

      Tirar es la diferencia entre un producto que no se guarda —y la
      pantalla lo dice— y uno publicado al costo que nadie mira hasta que
      alguien compra.
    */
    expect(() => paraGuardar(delFormulario, 0)).toThrow(/margen/i);
  });

  it("el costo nunca lleva el margen adentro", () => {
    // Si se guardara ya cargado, cada edición lo volvería a cargar y el
    // precio treparía solo.
    const dos = paraGuardar(paraGuardar(delFormulario, 35).publico, 35);
    expect(paraGuardar(delFormulario, 35).costo.presentaciones).toEqual({
      unitario: { precio: 4950 },
    });
    expect(dos.costo.presentaciones.unitario.precio).toBe(6700);
  });
});
