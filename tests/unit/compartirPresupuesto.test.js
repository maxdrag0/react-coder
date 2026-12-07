import { describe, it, expect, vi, afterEach } from "vitest";
import {
  mensajeDePresupuesto,
  puedeCompartirArchivos,
} from "@/pages/Admin/compartirPresupuesto";

/*
  MANDAR EL PRESUPUESTO POR WHATSAPP.

  Un link de WhatsApp —wa.me— solo lleva TEXTO. No existe forma de
  adjuntarle un archivo desde el navegador: es un límite de WhatsApp, no
  algo que se pueda programar alrededor.

  Lo que sí existe es el menú de compartir del sistema: en el celular,
  `navigator.share` con un archivo abre WhatsApp con el PDF ya adjunto. En
  la computadora casi nunca está, así que ahí se baja el PDF y se abre el
  chat con el texto, para adjuntarlo a mano.

  El mensaje de texto va SIEMPRE, con o sin PDF: es lo que la persona lee
  en la notificación, y un adjunto sin una palabra se parece a un spam.
*/
const PEDIDO = {
  id: "ORD-1",
  buyer: { name: "Ana Pérez", telefono: "1123456789" },
};

const LINEAS = {
  lineas: [
    { nombre: "Artemisa (Unidad)", precio: 14000, cantidad: 2, subtotal: 28000 },
    { nombre: "Bengala (Rojo, Display)", precio: 16200, cantidad: 3, subtotal: 48600 },
  ],
  bruto: 76600,
  descuento: 0,
  hayDescuento: false,
  cedido: 0,
  total: 76600,
  faltaCotizar: false,
};

describe("mensajeDePresupuesto", () => {
  it("saluda por el nombre", () => {
    // Un mensaje sin nombre se lee como una cadena reenviada.
    expect(mensajeDePresupuesto(PEDIDO, LINEAS)).toMatch(/Ana/);
  });

  it("lista los productos con su cantidad", () => {
    const texto = mensajeDePresupuesto(PEDIDO, LINEAS);
    expect(texto).toMatch(/2x Artemisa/);
    expect(texto).toMatch(/3x Bengala/);
  });

  it("muestra el total con formato de plata", () => {
    // "76600" obliga a contar los ceros.
    expect(mensajeDePresupuesto(PEDIDO, LINEAS)).toMatch(/\$76\.600/);
  });

  it("menciona el descuento cuando lo hay", () => {
    const conDescuento = {
      ...LINEAS,
      hayDescuento: true,
      descuento: 10,
      cedido: 7660,
      total: 68940,
    };
    const texto = mensajeDePresupuesto(PEDIDO, conDescuento);
    expect(texto).toMatch(/10%/);
    expect(texto).toMatch(/\$68\.940/);
  });

  it("y no lo menciona cuando no lo hay", () => {
    expect(mensajeDePresupuesto(PEDIDO, LINEAS)).not.toMatch(/descuento/i);
  });

  it("avisa si falta cotizar algo, en vez de mandar un total que miente", () => {
    const incompleto = { ...LINEAS, faltaCotizar: true };
    expect(mensajeDePresupuesto(PEDIDO, incompleto)).toMatch(/falta/i);
  });

  it("NO lleva el costo ni el margen", () => {
    // Es un mensaje que sale hacia afuera, igual que el Excel y el PDF.
    const texto = mensajeDePresupuesto(PEDIDO, LINEAS);
    expect(texto).not.toMatch(/costo|recargo|margen/i);
  });

  it("sin renglones no arma un mensaje vacío", () => {
    const vacio = { ...LINEAS, lineas: [], bruto: 0, total: 0 };
    expect(mensajeDePresupuesto(PEDIDO, vacio)).toMatch(/\w/);
  });
});

describe("puedeCompartirArchivos", () => {
  const original = globalThis.navigator;

  const conNavigator = (valor) => {
    Object.defineProperty(globalThis, "navigator", {
      value: valor,
      configurable: true,
      writable: true,
    });
  };

  afterEach(() => {
    conNavigator(original);
  });

  it("es true cuando el navegador puede compartir archivos", () => {
    conNavigator({ share: vi.fn(), canShare: () => true });
    expect(puedeCompartirArchivos()).toBe(true);
  });

  it("es false si el navegador no comparte archivos", () => {
    // Pasa en casi toda computadora de escritorio.
    conNavigator({ share: vi.fn(), canShare: () => false });
    expect(puedeCompartirArchivos()).toBe(false);
  });

  it("es false si no existe canShare", () => {
    conNavigator({ share: vi.fn() });
    expect(puedeCompartirArchivos()).toBe(false);
  });

  it("es false si no existe share", () => {
    conNavigator({});
    expect(puedeCompartirArchivos()).toBe(false);
  });

  it("no rompe si canShare tira", () => {
    /*
      Safari tira cuando se le pregunta por un tipo que no acepta. Si eso
      explota, el botón de compartir deja de existir en vez de caer al
      camino de siempre.
    */
    conNavigator({
      share: vi.fn(),
      canShare: () => {
        throw new Error("no");
      },
    });
    expect(puedeCompartirArchivos()).toBe(false);
  });
});
