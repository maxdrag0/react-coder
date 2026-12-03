import { describe, it, expect } from "vitest";
import {
  cambiarCantidad,
  normalizarCantidad,
  cambiarProducto,
  cambiarPrecio,
  agregarRenglon,
  quitarRenglon,
  totalDe,
} from "@/pages/Admin/editarRenglones";

/*
  Editar los renglones de un pedido ya hecho. Funciones puras sobre el array:
  devuelven uno nuevo y no tocan el original, así la pantalla puede comparar
  y saber si hay cambios sin guardar.
*/
const ARTEMISA = {
  codigo: "A12",
  nombre: "Artemisa",
  presentaciones: { unitario: { precio: 10000 }, display: { precio: 50000 } },
};

const BENGALA = {
  codigo: "B7",
  nombre: "Bengala de humo",
  modelos: [
    {
      id: "rojo",
      etiqueta: "Rojo",
      presentaciones: { display: { precio: 12000 } },
    },
    {
      id: "verde",
      etiqueta: "Verde",
      presentaciones: { display: { precio: 13000 } },
    },
  ],
};

const ITEMS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    unidad: "unitario",
    modelo: null,
    cantidad: 2,
    precioUnidad: 14000,
    subtotal: 28000,
  },
];

describe("cambiarCantidad", () => {
  it("cambia la cantidad y el subtotal", () => {
    const [item] = cambiarCantidad(ITEMS, 0, 3);
    expect(item.cantidad).toBe(3);
    expect(item.subtotal).toBe(42000);
  });

  it("acepta el vacío mientras se escribe", () => {
    // Corregir a 1 en cada tecla hace imposible escribir: borrás el 2, se
    // pone en 1 solo, escribís 3 y queda 13.
    expect(cambiarCantidad(ITEMS, 0, "")[0].cantidad).toBe("");
  });

  it("ignora lo que no puede ser una cantidad", () => {
    expect(cambiarCantidad(ITEMS, 0, -5)[0].cantidad).toBe(2);
    expect(cambiarCantidad(ITEMS, 0, "tres")[0].cantidad).toBe(2);
  });

  it("al salir del campo, el vacío y el cero vuelven a uno", () => {
    // Cero renglones de algo no es un renglón: para eso está eliminar.
    const vacio = cambiarCantidad(ITEMS, 0, "");
    expect(normalizarCantidad(vacio, 0)[0].cantidad).toBe(1);
    expect(normalizarCantidad(cambiarCantidad(ITEMS, 0, 0), 0)[0].cantidad).toBe(
      1,
    );
  });

  it("no toca el array original", () => {
    cambiarCantidad(ITEMS, 0, 9);
    expect(ITEMS[0].cantidad).toBe(2);
  });
});

describe("cambiarPrecio", () => {
  it("escribe el precio a mano y rehace el subtotal", () => {
    const [item] = cambiarPrecio(ITEMS, 0, 11000);
    expect(item.precioUnidad).toBe(11000);
    expect(item.subtotal).toBe(22000);
  });

  it("acepta el cero: puede ser un regalo", () => {
    expect(cambiarPrecio(ITEMS, 0, 0)[0].precioUnidad).toBe(0);
  });

  it("ignora un precio negativo o que no es número", () => {
    expect(cambiarPrecio(ITEMS, 0, -100)[0].precioUnidad).toBe(14000);
    expect(cambiarPrecio(ITEMS, 0, "ocho")[0].precioUnidad).toBe(14000);
  });
});

describe("cambiarProducto", () => {
  it("cambia el código y el nombre", () => {
    const [item] = cambiarProducto(ITEMS, 0, BENGALA, "rojo");
    expect(item.codigo).toBe("B7");
    expect(item.nombre).toBe("Bengala de humo");
  });

  it("trae el precio PUBLICADO de hoy, que ya es el final", () => {
    /*
      El catálogo que recibe esta pantalla es el publicado: su precio ya
      tiene el margen adentro. Si acá se le sumara otro, cada renglón
      editado saldría más caro que el mismo producto en la tienda.
    */
    const [item] = cambiarProducto(ITEMS, 0, BENGALA, "rojo");
    expect(item.precioUnidad).toBe(12000);
  });

  it("guarda el modelo elegido", () => {
    const [item] = cambiarProducto(ITEMS, 0, BENGALA, "verde");
    expect(item.modelo).toBe("verde");
    expect(item.modeloEtiqueta).toBe("Verde");
  });

  it("elige una forma de venta que el producto tenga", () => {
    // El renglón venía en "unitario" y la bengala solo se vende por display.
    const [item] = cambiarProducto(ITEMS, 0, BENGALA, "rojo");
    expect(item.unidad).toBe("display");
  });

  it("conserva la forma de venta si el producto nuevo la tiene", () => {
    const otro = { ...ARTEMISA, codigo: "C1", nombre: "Otra torta" };
    expect(cambiarProducto(ITEMS, 0, otro)[0].unidad).toBe("unitario");
  });

  it("mantiene la cantidad", () => {
    expect(cambiarProducto(ITEMS, 0, BENGALA, "rojo")[0].cantidad).toBe(2);
  });
});

describe("agregarRenglon", () => {
  it("suma un renglón con cantidad uno", () => {
    const items = agregarRenglon(ITEMS, ARTEMISA);
    expect(items).toHaveLength(2);
    expect(items[1]).toMatchObject({
      codigo: "A12",
      cantidad: 1,
      precioUnidad: 10000,
    });
  });

  it("un producto con modelos entra con el modelo elegido", () => {
    const [, item] = agregarRenglon(ITEMS, BENGALA, "verde");
    expect(item.modelo).toBe("verde");
    expect(item.precioUnidad).toBe(13000);
  });
});

describe("quitarRenglon", () => {
  it("saca el renglón", () => {
    const dos = agregarRenglon(ITEMS, ARTEMISA);
    expect(quitarRenglon(dos, 1)).toHaveLength(1);
  });

  it("saca el último también", () => {
    /*
      Antes el último no se podía sacar, con el argumento de que un pedido
      sin productos no es un pedido. El argumento no se sostiene desde que
      los pedidos se cargan a mano: nacen VACÍOS y se arman renglón por
      renglón, así que cero productos es un estado intermedio normal.

      Y mientras tanto rompía lo obvio: si el primer producto que cargaste
      es el equivocado, no lo podías corregir sin agregar otro primero.

      Lo que de verdad no puede pasar —confirmar o mandar un presupuesto
      vacío— lo cuidan confirmarPresupuesto y el botón de exportar, que es
      donde corresponde.
    */
    expect(quitarRenglon(ITEMS, 0)).toHaveLength(0);
  });

  it("no toca el array original", () => {
    quitarRenglon(ITEMS, 0);
    expect(ITEMS).toHaveLength(1);
  });
});

describe("totalDe", () => {
  it("suma los subtotales", () => {
    // 28.000 del renglón que ya estaba + 10.000 del nuevo.
    expect(totalDe(agregarRenglon(ITEMS, ARTEMISA))).toBe(38000);
  });

  it("sin renglones da cero", () => {
    expect(totalDe([])).toBe(0);
  });
});
