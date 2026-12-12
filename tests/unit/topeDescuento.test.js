import { describe, it, expect } from "vitest";
import {
  lineasDePresupuesto,
  etiquetaDeDescuento,
} from "@/pages/Admin/lineasPresupuesto";
import { cuentaDe } from "@/pages/Admin/cuentaPedido";
import { confirmarPresupuesto } from "@/pages/Admin/confirmarPresupuesto";

/*
  EL TOPE DEL DESCUENTO, DE PUNTA A PUNTA.

  Nace de una promoción concreta: "10% en la primera compra, hasta
  $20.000". Sin tope, un pedido de $500.000 se lleva $50.000 cedidos, que
  es más del doble de lo prometido.

  Lo que cuida este archivo es que los CUATRO documentos del mismo pedido
  —PDF, hoja impresa, Excel y WhatsApp— digan el mismo número y lo
  nombren igual. Dos documentos que nombran distinto el descuento se leen
  como un error de precio, y el que lo descubre es el cliente.
*/

const items = (precio, cantidad = 1) => [
  { codigo: "A1", nombre: "Torta", precioUnidad: precio, cantidad },
];

describe("lineasDePresupuesto con tope", () => {
  it("sin tope cede el porcentaje entero", () => {
    const r = lineasDePresupuesto(items(200000), 50);
    expect(r.cedido).toBe(100000);
    expect(r.total).toBe(100000);
    expect(r.topeAplicado).toBe(false);
  });

  it("con tope cede el tope, y el total lo refleja", () => {
    const r = lineasDePresupuesto(items(200000), 50, 30000);
    expect(r.cedido).toBe(30000);
    expect(r.total).toBe(170000);
    expect(r.topeAplicado).toBe(true);
  });

  it("si el porcentaje no llega al tope, el tope no se nota", () => {
    // La promo sobre un pedido chico: 10% de 150.000 son 15.000.
    const r = lineasDePresupuesto(items(150000), 10, 20000);
    expect(r.cedido).toBe(15000);
    expect(r.topeAplicado).toBe(false);
  });

  it("el total SIEMPRE es el bruto menos lo cedido", () => {
    /*
      Es la regla que mantiene honesto al documento: si el total saliera
      de la cuenta del porcentaje y la línea del descuento del tope, el
      papel no cerraría consigo mismo.
    */
    for (const tope of [undefined, 5000, 30000, 999999]) {
      const r = lineasDePresupuesto(items(200000), 50, tope);
      expect(r.total).toBe(r.bruto - r.cedido);
    }
  });
});

describe("etiquetaDeDescuento", () => {
  it("sin tope nombra el porcentaje y nada más", () => {
    const r = lineasDePresupuesto(items(200000), 50);
    expect(etiquetaDeDescuento(r)).toBe("Descuento 50%");
  });

  it("cuando manda el tope, lo dice", () => {
    /*
      "Descuento 50%" sobre 200.000 promete 100.000. Si se ceden 30.000,
      el porcentaje solo es mentira.
    */
    const r = lineasDePresupuesto(items(200000), 50, 30000);
    expect(etiquetaDeDescuento(r)).toMatch(/50%/);
    expect(etiquetaDeDescuento(r)).toMatch(/30\.000/);
  });
});

describe("cuentaDe con tope", () => {
  const publicados = [
    { codigo: "A1", nombre: "Torta", presentaciones: { unitario: { precio: 200000 } } },
  ];
  const costos = [
    { codigo: "A1", presentaciones: { unitario: { precio: 100000 } } },
  ];
  const pedido = (extra) => ({
    items: [{ codigo: "A1", unidad: "unitario", cantidad: 1 }],
    ...extra,
  });

  it("el panel descuenta el tope y no el porcentaje", () => {
    const c = cuentaDe(pedido({ descuento: 50, topeDescuento: 30000 }), publicados, costos);
    expect(c.pagina).toBe(170000);
  });

  it("y sin tope, el porcentaje entero", () => {
    const c = cuentaDe(pedido({ descuento: 50 }), publicados, costos);
    expect(c.pagina).toBe(100000);
  });

  it("LA DIFERENCIA cambia con el tope, que es para lo que se mira", () => {
    /*
      ES EL PUNTO DE LA PANTALLA. Con 50% sobre un costo de 100.000 la
      venta queda en cero; con el tope puesto, deja 70.000. Si el panel
      no contara el tope, Max vería una pérdida que no existe —o peor, al
      revés—.
    */
    const sinTope = cuentaDe(pedido({ descuento: 50 }), publicados, costos);
    const conTope = cuentaDe(
      pedido({ descuento: 50, topeDescuento: 30000 }),
      publicados,
      costos,
    );

    expect(sinTope.diferencia).toBe(0);
    expect(conTope.diferencia).toBe(70000);
  });
});

describe("confirmarPresupuesto con tope", () => {
  const productos = [
    { codigo: "A1", nombre: "Torta", presentaciones: { unitario: { precio: 200000 } } },
  ];
  const renglones = [
    {
      codigo: "A1",
      nombre: "Torta",
      unidad: "unitario",
      cantidad: 1,
      precioUnidad: 200000,
    },
  ];

  it("congela el total con el tope puesto", () => {
    const campos = confirmarPresupuesto(renglones, productos, 50, 30000);
    expect(campos.total).toBe(170000);
  });

  it("y GUARDA el tope, para que reabrirlo dé la misma cuenta", () => {
    /*
      Sin esto, volver a abrir el pedido mostraría 50% sin límite y una
      cuenta distinta de la que se le prometió al cliente.
    */
    const campos = confirmarPresupuesto(renglones, productos, 50, 30000);
    expect(campos.topeDescuento).toBe(30000);
  });

  it("sin tope guarda cero, que es 'sin límite'", () => {
    const campos = confirmarPresupuesto(renglones, productos, 50);
    expect(campos.topeDescuento).toBe(0);
    expect(campos.total).toBe(100000);
  });
});
