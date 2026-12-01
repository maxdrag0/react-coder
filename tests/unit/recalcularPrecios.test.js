import { describe, it, expect } from "vitest";
import { recalculoDe, sinCosto } from "@/pages/Admin/recalcularPrecios";

/*
  Cambiar el margen ya no es instantáneo: el precio publicado está calculado
  de antemano, porque si se calculara en el navegador el margen tendría que
  viajar hasta ahí, y con el precio final a la vista eso revela el costo.

  Entonces cambiar el porcentaje es recorrer el catálogo y volver a
  escribirlo. Esto arma la lista de lo que va a pasar, para poder mostrarla
  antes.
*/
const COSTOS = new Map([
  ["A12", { presentaciones: { unitario: { precio: 4950 } }, modelos: null }],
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

const PUBLICADOS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    presentaciones: { unitario: { precio: 6700 } },
  },
  {
    codigo: "B7",
    nombre: "Bengala",
    modelos: [
      {
        id: "rojo",
        etiqueta: "Rojo",
        presentaciones: { display: { precio: 20600 } },
      },
    ],
  },
];

describe("recalculoDe", () => {
  it("calcula el precio nuevo desde el costo", () => {
    // 4950 + 50% = 7425, que redondea para arriba al múltiplo de 100.
    const [artemisa] = recalculoDe(COSTOS, PUBLICADOS, 50);
    expect(artemisa.ahora).toBe(7500);
  });

  it("dice cuál era el precio antes, para poder comparar", () => {
    const [artemisa] = recalculoDe(COSTOS, PUBLICADOS, 50);
    expect(artemisa.antes).toBe(6700);
  });

  it("recalcula también los modelos", () => {
    const bengala = recalculoDe(COSTOS, PUBLICADOS, 50)[1];
    // 15250 + 50% = 22875 -> 22900
    expect(bengala.modelos[0].presentaciones.display.precio).toBe(22900);
  });

  it("con margen cero publica el costo tal cual", () => {
    expect(recalculoDe(COSTOS, PUBLICADOS, 0)[0].ahora).toBe(4950);
  });

  it("nunca calcula sobre el precio publicado", () => {
    // Si partiera del precio que ya tiene el margen adentro, cada cambio lo
    // cargaría de nuevo y los precios treparían solos.
    const dosVeces = recalculoDe(COSTOS, PUBLICADOS, 35);
    expect(dosVeces[0].ahora).toBe(6700);
  });

  it("deja afuera lo que no tiene costo guardado", () => {
    const conHuerfano = [...PUBLICADOS, { codigo: "NUEVO", nombre: "Sin costo" }];
    expect(recalculoDe(COSTOS, conHuerfano, 50)).toHaveLength(2);
  });

  it("sin catálogo no inventa nada", () => {
    expect(recalculoDe(COSTOS, [], 50)).toEqual([]);
  });
});

describe("sinCosto", () => {
  it("nombra los productos que no se pueden recalcular", () => {
    // Quedarían con el precio viejo mientras el resto cambia: hay que
    // decirlo, no dejarlo pasar.
    const conHuerfano = [...PUBLICADOS, { codigo: "NUEVO" }];
    expect(sinCosto(COSTOS, conHuerfano)).toEqual(["NUEVO"]);
  });

  it("con todo costeado devuelve vacío", () => {
    expect(sinCosto(COSTOS, PUBLICADOS)).toEqual([]);
  });
});
