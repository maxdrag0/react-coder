import { describe, it, expect } from "vitest";
import { repreciar } from "@/contexts/cart/repreciar";

/*
  EL CARRITO NO PUEDE MOSTRAR UN PRECIO VIEJO.

  Cada renglón guarda el precio que tenía cuando se agregó, y el carrito vive
  en localStorage: alguien que lo armó hace un mes lo abre con los números de
  hace un mes. Eso ya era molesto —el servidor rechaza el pedido con "tu
  carrito está desactualizado"— pero con los costos separados pasó a ser
  grave: un carrito armado antes de la separación guarda el precio que
  entonces estaba publicado, que era EL COSTO.

  Así que al abrir, cada renglón se vuelve a cotizar contra el catálogo de
  hoy. La cantidad no se toca: es lo único del renglón que es del cliente.
*/

const CATALOGO = new Map([
  [
    "A12",
    {
      codigo: "A12",
      nombre: "Artemisa",
      presentaciones: { unitario: { precio: 7500 }, display: { precio: 37500 } },
    },
  ],
  [
    "B7",
    {
      codigo: "B7",
      nombre: "Bengala",
      modelos: [
        {
          id: "rojo",
          etiqueta: "Rojo",
          presentaciones: { display: { precio: 18000 } },
        },
        {
          id: "verde",
          etiqueta: "Verde",
          presentaciones: { display: { precio: 19500 } },
        },
      ],
    },
  ],
]);

const renglon = (extra = {}) => ({
  clave: "A12____unitario",
  codigo: "A12",
  nombre: "Artemisa",
  unidad: "unitario",
  modelo: null,
  cantidad: 3,
  precioElegido: 4950,
  ...extra,
});

describe("repreciar", () => {
  it("repone el precio con el publicado de hoy", () => {
    // 4.950 era el costo. Hoy se publica 7.500.
    const [item] = repreciar([renglon()], CATALOGO);
    expect(item.precioElegido).toBe(7500);
  });

  it("no toca la cantidad, que es del cliente", () => {
    const [item] = repreciar([renglon()], CATALOGO);
    expect(item.cantidad).toBe(3);
  });

  it("respeta la forma de venta", () => {
    const [item] = repreciar(
      [renglon({ unidad: "display", precioElegido: 1 })],
      CATALOGO,
    );
    expect(item.precioElegido).toBe(37500);
  });

  it("respeta el modelo", () => {
    const [item] = repreciar(
      [
        renglon({
          codigo: "B7",
          unidad: "display",
          modelo: "verde",
          precioElegido: 1,
        }),
      ],
      CATALOGO,
    );
    expect(item.precioElegido).toBe(19500);
  });

  it("marca el renglón cuyo producto ya no está", () => {
    /*
      No se borra solo: el cliente lo eligió y tiene que ver que se cayó.
      Borrarlo en silencio deja un carrito más barato sin explicación.
    */
    const [item] = repreciar([renglon({ codigo: "BORRADO" })], CATALOGO);
    expect(item.sinCatalogo).toBe(true);
  });

  it("y tampoco le inventa un precio", () => {
    const [item] = repreciar([renglon({ codigo: "BORRADO" })], CATALOGO);
    expect(item.precioElegido).toBe(4950);
  });

  it("marca el renglón que dejó de venderse en esa forma", () => {
    // La bengala solo se vende por display: un renglón suelto no se puede
    // cotizar.
    const [item] = repreciar(
      [renglon({ codigo: "B7", unidad: "unitario", modelo: "rojo" })],
      CATALOGO,
    );
    expect(item.sinCatalogo).toBe(true);
  });

  it("limpia la marca cuando el producto volvió", () => {
    const [item] = repreciar([renglon({ sinCatalogo: true })], CATALOGO);
    expect(item.sinCatalogo).toBe(false);
  });

  it("devuelve EL MISMO array si no cambió nada", () => {
    /*
      Es lo que lo hace seguro de usar en un efecto. Un array nuevo cada
      vuelta vuelve a disparar el efecto que lo calculó, y la pestaña se
      cuelga en un bucle de renders. Ya pasó una vez, con los datos de envío.
    */
    const lista = [renglon({ precioElegido: 7500 })];
    expect(repreciar(lista, CATALOGO)).toBe(lista);
  });

  it("sin catálogo todavía cargado no toca nada", () => {
    const lista = [renglon()];
    expect(repreciar(lista, null)).toBe(lista);
    expect(repreciar(lista, new Map())).toBe(lista);
  });

  it("un carrito vacío no rompe", () => {
    expect(repreciar([], CATALOGO)).toEqual([]);
    expect(repreciar(undefined, CATALOGO)).toEqual([]);
  });
});
