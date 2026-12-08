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

  it("con margen cero NO ofrece nada para escribir", () => {
    /*
      Antes devolvía el catálogo entero recalculado al costo. Republicar
      eso pondría el precio del proveedor a la vista de todos, y el botón
      del panel lo habría ofrecido como si fuera lo correcto.

      Vacío apaga el botón, que es lo que tiene que pasar cuando no hay
      margen con el que publicar.
    */
    expect(recalculoDe(COSTOS, PUBLICADOS, 0)).toEqual([]);
  });

  it("nunca calcula sobre el precio publicado", () => {
    /*
      Si partiera del precio que ya tiene el margen adentro, cada cambio lo
      cargaría de nuevo y los precios treparían solos. Con el margen que ya
      está aplicado no hay NADA que cambiar, y eso es justo lo que prueba
      que la cuenta sale del costo.
    */
    expect(recalculoDe(COSTOS, PUBLICADOS, 35)).toEqual([]);
  });

  it("deja afuera los que ya están al día", () => {
    // Reescribir un precio que no cambia es una escritura de Firestore
    // regalada, y por producto.
    const cambios = recalculoDe(COSTOS, PUBLICADOS, 35);
    expect(cambios).toHaveLength(0);
  });

  it("las formas de venta vacías no son una diferencia", () => {
    /*
      ERA UN BUG, y de los que no se apagan nunca.

      El producto publicado guarda `display: null` y `bulto: null` —así es
      como se borra una forma de venta, porque Firestore hace merge profundo
      de los mapas y una clave ausente resucitaría la anterior—, y el
      documento de costo no las tiene. Comparando las claves, eso figuraba
      como un precio desfasado.

      Y apretar el botón no lo arreglaba: la escritura también va con merge,
      así que los null se quedaban y el producto volvía a figurar. El panel
      ofrecía para siempre "actualizar 2 precios" que ya estaban bien.

      Lo que se compara es el PRECIO, no la forma del documento.
    */
    const costos = new Map([
      ["A12", { presentaciones: { unitario: { precio: 10000 } }, modelos: null }],
    ]);
    const publicados = [
      {
        codigo: "A12",
        nombre: "Artemisa",
        presentaciones: {
          unitario: { precio: 13500 },
          display: null,
          bulto: null,
        },
      },
    ];

    expect(recalculoDe(costos, publicados, 35)).toEqual([]);
  });

  it("pero un precio que sobra SÍ lo es", () => {
    // El costo dejó de tener display: el publicado tiene que perderlo.
    const costos = new Map([
      ["A12", { presentaciones: { unitario: { precio: 10000 } }, modelos: null }],
    ]);
    const publicados = [
      {
        codigo: "A12",
        nombre: "Artemisa",
        presentaciones: {
          unitario: { precio: 13500 },
          display: { precio: 67500 },
        },
      },
    ];

    expect(recalculoDe(costos, publicados, 35)).toHaveLength(1);
  });

  it("incluye el que publica el COSTO aunque el porcentaje no cambie", () => {
    /*
      ES EL CASO QUE IMPORTA. Un producto guardado desde un panel viejo
      quedó publicando su costo. El porcentaje guardado sigue siendo el
      mismo, así que "cambió el porcentaje" no alcanza para detectarlo: lo
      que hay que mirar es si el precio publicado es el que corresponde.
    */
    const fugado = [
      { codigo: "A12", nombre: "Artemisa", presentaciones: { unitario: { precio: 4950 } } },
    ];
    const cambios = recalculoDe(COSTOS, fugado, 35);
    expect(cambios).toHaveLength(1);
    expect(cambios[0].ahora).toBe(6700);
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
