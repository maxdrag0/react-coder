import { describe, it, expect } from "vitest";
import { costoDe, paginaDe, cuentaDe } from "@/pages/Admin/cuentaPedido";

/*
  La cuenta de un pedido: qué costó contra qué se cobra, y la diferencia.

  DOS CATÁLOGOS, no uno. El publicado dice lo que paga el cliente; los
  costos, lo que sale cada cosa. Antes el costo era el precio guardado en el
  producto y la página se calculaba sumándole el recargo: eso dejaba el
  costo del negocio a la vista de cualquiera que abriera la tienda.

  El costo se lee EN VIVO y no se guarda en el pedido: cambia con cada lista
  nueva del proveedor, y guardarlo sería congelar un número que ya no sirve
  para saber cuánto se gana hoy.
*/
const COSTOS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    presentaciones: { unitario: { precio: 10000 }, display: { precio: 50000 } },
  },
  {
    codigo: "B7",
    nombre: "Bengala",
    modelos: [
      {
        id: "rojo",
        etiqueta: "Rojo",
        presentaciones: { display: { precio: 12000 } },
      },
    ],
  },
];

// Lo mismo publicado, con el margen ya adentro.
const PUBLICADOS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    presentaciones: { unitario: { precio: 13500 }, display: { precio: 67500 } },
  },
  {
    codigo: "B7",
    nombre: "Bengala",
    modelos: [
      {
        id: "rojo",
        etiqueta: "Rojo",
        presentaciones: { display: { precio: 16200 } },
      },
    ],
  },
];

const renglon = (extra = {}) => ({
  codigo: "A12",
  nombre: "Artemisa",
  unidad: "unitario",
  modelo: null,
  cantidad: 2,
  ...extra,
});

describe("costoDe", () => {
  it("sale del catálogo de costos", () => {
    expect(costoDe(renglon(), COSTOS)).toBe(10000);
  });

  it("respeta el modelo y la forma de venta", () => {
    expect(
      costoDe(
        renglon({ codigo: "B7", unidad: "display", modelo: "rojo" }),
        COSTOS,
      ),
    ).toBe(12000);
  });

  it("es null si el producto ya no tiene costo guardado", () => {
    expect(costoDe(renglon({ codigo: "NADA" }), COSTOS)).toBeNull();
  });
});

describe("paginaDe", () => {
  it("usa el precio del pedido cuando lo tiene", () => {
    // Es lo que se le dijo al cliente: no se recalcula.
    expect(paginaDe(renglon({ precioUnidad: 13500 }), PUBLICADOS)).toBe(13500);
  });

  it("sin precio en el pedido, usa el publicado de hoy", () => {
    // Un presupuesto entró sin precios. El publicado YA es el final: no hay
    // ningún margen que sumarle acá.
    expect(paginaDe(renglon(), PUBLICADOS)).toBe(13500);
  });

  it("es null si no se puede saber", () => {
    expect(paginaDe(renglon({ codigo: "NADA" }), PUBLICADOS)).toBeNull();
  });
});

describe("cuentaDe", () => {
  const cuenta = (items) => cuentaDe({ items }, PUBLICADOS, COSTOS);

  it("suma costo y página por cantidad", () => {
    // costo 2x10.000 = 20.000; pagina 2x13.500 = 27.000
    const resultado = cuenta([renglon({ precioUnidad: 13500 })]);
    expect(resultado.costo).toBe(20000);
    expect(resultado.pagina).toBe(27000);
  });

  it("la diferencia es lo que te queda", () => {
    expect(cuenta([renglon({ precioUnidad: 13500 })]).diferencia).toBe(7000);
  });

  it("el porcentaje es la diferencia sobre el costo", () => {
    // 7.000 sobre 20.000 = 35%
    expect(cuenta([renglon({ precioUnidad: 13500 })]).porcentaje).toBe(35);
  });

  it("con costo cero no divide por cero", () => {
    const sinCosto = [renglon({ codigo: "NADA", precioUnidad: 5000 })];
    expect(cuenta(sinCosto).porcentaje).toBeNull();
  });

  it("avisa cuando falta un costo", () => {
    // Una diferencia calculada sobre un costo incompleto miente a favor.
    expect(cuenta([renglon(), renglon({ codigo: "NADA" })]).completo).toBe(
      false,
    );
  });

  it("sin renglones no inventa números", () => {
    expect(cuenta([])).toMatchObject({
      costo: 0,
      pagina: 0,
      diferencia: 0,
      porcentaje: null,
    });
  });

  it("no explota con un pedido vacío", () => {
    expect(cuentaDe(undefined, PUBLICADOS, COSTOS).costo).toBe(0);
  });
});

describe("cuentaDe con descuento", () => {
  /*
    EL DESCUENTO SALE DE TU MARGEN, no del proveedor.

    Es lo que importa de mostrarlo acá: ceder un 20% para cerrar la venta
    puede dejar la diferencia en nada, y eso hay que verlo ANTES de
    prometerlo, no al cerrar la caja.
  */
  const conDescuento = (pct) =>
    cuentaDe(
      { items: [renglon({ precioUnidad: 13500 })], descuento: pct },
      PUBLICADOS,
      COSTOS,
    );

  it("baja lo que paga el cliente", () => {
    // 27.000 - 10% = 24.300
    expect(conDescuento(10).pagina).toBe(24300);
  });

  it("el costo NO cambia: lo que cedés es tuyo", () => {
    expect(conDescuento(10).costo).toBe(20000);
  });

  it("y la diferencia se achica", () => {
    // 24.300 - 20.000 = 4.300, contra 7.000 sin descuento.
    expect(conDescuento(10).diferencia).toBe(4300);
  });

  it("el porcentaje de ganancia se recalcula sobre lo que queda", () => {
    // 4.300 sobre 20.000 = 21,5% -> 22%
    expect(conDescuento(10).porcentaje).toBe(22);
  });

  it("un descuento que te deja perdiendo da una diferencia negativa", () => {
    /*
      No se recorta a cero: una venta a pérdida tiene que verse como lo que
      es. 27.000 - 50% = 13.500, contra 20.000 de costo.
    */
    expect(conDescuento(50).diferencia).toBe(-6500);
  });

  it("sin descuento es exactamente lo de antes", () => {
    expect(conDescuento(0).pagina).toBe(27000);
    expect(conDescuento(undefined).pagina).toBe(27000);
  });

  it("guarda el descuento aplicado, para poder mostrarlo", () => {
    expect(conDescuento(10).descuento).toBe(10);
  });

  it("y el total sin descontar, que es contra lo que se compara", () => {
    expect(conDescuento(10).paginaSinDescuento).toBe(27000);
  });
});
