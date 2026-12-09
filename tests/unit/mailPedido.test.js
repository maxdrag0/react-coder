import { describe, it, expect } from "vitest";
import {
  asuntoDeAviso,
  cuerpoDeAviso,
  asuntoDeConfirmacion,
  cuerpoDeConfirmacion,
} from "../../api/_lib/mailPedido.js";

/*
  EL AVISO QUE LE LLEGA A MAX CUANDO ENTRA UN PEDIDO.

  Hoy un pedido entra en silencio: hay que estar mirando el panel para
  enterarse. Este mail es para que no haga falta.

  Va dirigido a ÉL, no al cliente, y eso cambia qué lleva: lo que necesita
  para atenderlo —con quién es, cómo contactarlo, qué pidió, adónde va— y
  un link directo a gestionarlo. El costo no entra igual: el mail puede
  terminar reenviado.
*/
const PEDIDO = {
  id: "ORD-1",
  date: "2026-12-08T14:30:00.000Z",
  estado: "nuevo",
  total: 76600,
  presupuesto: false,
  buyer: {
    uid: "u1",
    name: "Ana Pérez",
    email: "ana@mail.com",
    telefono: "1123456789",
  },
  envio: { direccion: "San Martín 742", ciudad: "Córdoba" },
  items: [
    {
      codigo: "A12",
      nombre: "Artemisa",
      unidad: "unitario",
      cantidad: 2,
      precioUnidad: 14000,
      subtotal: 28000,
    },
    {
      codigo: "B7",
      nombre: "Bengala",
      unidad: "display",
      modeloEtiqueta: "Rojo",
      cantidad: 3,
      precioUnidad: 16200,
      subtotal: 48600,
    },
  ],
};

const SITIO = "https://www.piromad.com";

describe("asuntoDeAviso", () => {
  it("dice de quién es y cuánto, que es lo que se lee en la notificación", () => {
    // El asunto se ve entero en el teléfono; el cuerpo no.
    const asunto = asuntoDeAviso(PEDIDO);
    expect(asunto).toMatch(/Ana Pérez/);
    expect(asunto).toMatch(/\$76\.600/);
  });

  it("distingue un presupuesto de un pedido", () => {
    /*
      Son dos cosas distintas de atender: un presupuesto espera un precio,
      un pedido espera que lo despachen.
    */
    const presupuesto = { ...PEDIDO, presupuesto: true, total: null };
    expect(asuntoDeAviso(presupuesto)).toMatch(/presupuesto/i);
    expect(asuntoDeAviso(PEDIDO)).not.toMatch(/presupuesto/i);
  });

  it("un presupuesto sin total no muestra cero", () => {
    // Un "$0" en el asunto se lee como regalado.
    const presupuesto = { ...PEDIDO, presupuesto: true, total: null };
    expect(asuntoDeAviso(presupuesto)).not.toMatch(/\$0/);
  });

  it("sin nombre no queda un asunto roto", () => {
    const anonimo = { ...PEDIDO, buyer: { email: "x@mail.com" } };
    expect(asuntoDeAviso(anonimo)).toMatch(/\w/);
  });
});

describe("cuerpoDeAviso", () => {
  const { html, texto } = cuerpoDeAviso(PEDIDO, SITIO);

  it("trae con quién es y cómo contactarlo", () => {
    for (const salida of [html, texto]) {
      expect(salida).toMatch(/Ana Pérez/);
      expect(salida).toMatch(/ana@mail\.com/);
      expect(salida).toMatch(/1123456789/);
    }
  });

  it("y adónde se manda", () => {
    expect(texto).toMatch(/San Martín 742/);
    expect(texto).toMatch(/Córdoba/);
  });

  it("lista los productos con su cantidad", () => {
    expect(texto).toMatch(/2x Artemisa/);
    expect(texto).toMatch(/3x Bengala/);
  });

  it("el modelo entra: tres bengalas de colores distintos no son lo mismo", () => {
    expect(texto).toMatch(/Rojo/);
  });

  it("lleva el total", () => {
    expect(texto).toMatch(/\$76\.600/);
  });

  it("y un link DIRECTO a gestionar ese pedido", () => {
    /*
      Es la mitad del valor del mail: se abre desde el teléfono y en un
      toque está la pantalla del pedido, sin pasar por el panel y buscar.
    */
    expect(html).toMatch(/https:\/\/www\.piromad\.com\/admin\/pedido\/ORD-1/);
    expect(texto).toMatch(/https:\/\/www\.piromad\.com\/admin\/pedido\/ORD-1/);
  });

  it("NO lleva el costo ni el margen", () => {
    // Un mail se reenvía sin pensarlo.
    const conCosto = {
      ...PEDIDO,
      items: [{ ...PEDIDO.items[0], costo: 10000 }],
    };
    const salida = cuerpoDeAviso(conCosto, SITIO);
    expect(salida.texto).not.toMatch(/10000|10\.000/);
    expect(salida.texto).not.toMatch(/costo|margen|recargo/i);
  });

  it("escapa lo que escribió el cliente", () => {
    /*
      El nombre lo escribe una persona y el HTML lo arma esto. Sin
      escapar, un nombre con `<` rompe el mail —o peor, mete marcado que
      nadie puso.
    */
    const raro = {
      ...PEDIDO,
      buyer: { ...PEDIDO.buyer, name: '<script>alert(1)</script>' },
    };
    const salida = cuerpoDeAviso(raro, SITIO);
    expect(salida.html).not.toMatch(/<script>/);
    expect(salida.html).toMatch(/&lt;script&gt;/);
  });

  it("un presupuesto dice que falta cotizarlo", () => {
    const presupuesto = { ...PEDIDO, presupuesto: true, total: null };
    expect(cuerpoDeAviso(presupuesto, SITIO).texto).toMatch(/cotizar/i);
  });

  it("un pedido sin dirección lo dice en vez de dejar un hueco", () => {
    const sinEnvio = { ...PEDIDO, envio: {} };
    expect(cuerpoDeAviso(sinEnvio, SITIO).texto).toMatch(/sin direcci/i);
  });

  it("no explota con un pedido a medio armar", () => {
    expect(() => cuerpoDeAviso({}, SITIO)).not.toThrow();
    expect(() => cuerpoDeAviso(undefined, SITIO)).not.toThrow();
  });
});

/*
  Y EL QUE RECIBE EL CLIENTE.

  Es otro mail, no el mismo con otro destinatario: a Max le importa cómo
  atenderlo, al cliente le importa si su pedido entró y qué pasa ahora.

  Lo segundo es lo que más vale. La tienda no cobra online —Max contacta
  después para coordinar pago y envío— y eso hay que decirlo acá, o la
  persona se queda esperando una pantalla de pago que no existe.
*/
describe("asuntoDeConfirmacion", () => {
  it("dice que el pedido entró", () => {
    expect(asuntoDeConfirmacion(PEDIDO)).toMatch(/recibimos/i);
  });

  it("lleva la marca, para que se reconozca en la bandeja", () => {
    expect(asuntoDeConfirmacion(PEDIDO)).toMatch(/PiroMAD/);
  });

  it("un presupuesto se nombra como lo que es", () => {
    const presupuesto = { ...PEDIDO, presupuesto: true, total: null };
    expect(asuntoDeConfirmacion(presupuesto)).toMatch(/presupuesto/i);
  });
});

describe("cuerpoDeConfirmacion", () => {
  const { html, texto } = cuerpoDeConfirmacion(PEDIDO);

  it("saluda por el nombre de pila", () => {
    expect(texto).toMatch(/Ana/);
    expect(texto).not.toMatch(/Ana Pérez,/);
  });

  it("repite lo que pidió, para que lo pueda revisar", () => {
    expect(texto).toMatch(/2x Artemisa/);
    expect(texto).toMatch(/3x Bengala/);
  });

  it("y el total", () => {
    expect(texto).toMatch(/\$76\.600/);
  });

  it("DICE QUÉ PASA AHORA, en las dos versiones", () => {
    /*
      Es lo que más importa de este mail. La tienda no cobra online: sin
      decir que el siguiente paso es un contacto, la persona se queda
      esperando una pantalla de pago que no existe, o cree que algo falló.

      Antes esto exigía además la frase "no se cobra nada ahora". Max la
      sacó: prefiere no nombrar el pago en esos términos. Lo que no puede
      faltar es el contacto, que es la promesa concreta.
    */
    for (const salida of [html, texto]) {
      expect(salida).toMatch(/te contactamos/i);
    }
  });

  it("un presupuesto avisa que el precio llega después", () => {
    const presupuesto = { ...PEDIDO, presupuesto: true, total: null };
    const salida = cuerpoDeConfirmacion(presupuesto);
    expect(salida.texto).toMatch(/precio/i);
    expect(salida.texto).not.toMatch(/\$0/);
  });

  it("NO lleva el link al panel", () => {
    // Es el mail del cliente: el panel no es asunto suyo.
    expect(html).not.toMatch(/\/admin/);
  });

  it("ni el costo", () => {
    const conCosto = {
      ...PEDIDO,
      items: [{ ...PEDIDO.items[0], costo: 10000 }],
    };
    expect(cuerpoDeConfirmacion(conCosto).texto).not.toMatch(/10\.000|10000/);
  });

  it("escapa lo que escribió la persona", () => {
    const raro = {
      ...PEDIDO,
      buyer: { ...PEDIDO.buyer, name: "<b>Ana</b>" },
    };
    expect(cuerpoDeConfirmacion(raro).html).not.toMatch(/<b>Ana<\/b>/);
  });

  it("no explota con un pedido a medio armar", () => {
    expect(() => cuerpoDeConfirmacion({})).not.toThrow();
    expect(() => cuerpoDeConfirmacion(undefined)).not.toThrow();
  });
});
