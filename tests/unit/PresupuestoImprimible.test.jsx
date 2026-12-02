// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PresupuestoImprimible from "@/pages/Admin/PresupuestoImprimible";

/*
  LA HOJA QUE SE LE MANDA AL CLIENTE.

  El Excel sirve para revisar renglón por renglón; esto es lo que se manda
  por WhatsApp: una hoja con la marca, los productos y el total. El
  navegador la convierte en PDF desde el diálogo de impresión, así que no
  hace falta ninguna librería.

  Lo mismo que cuida el Excel: NO LLEVA EL COSTO NI EL MARGEN. Es el único
  papel que sale del panel hacia afuera.
*/
const ITEMS = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    unidad: "unitario",
    modeloEtiqueta: null,
    cantidad: 2,
    precioUnidad: 14000,
  },
  {
    codigo: "B7",
    nombre: "Bengala",
    unidad: "display",
    modeloEtiqueta: "Rojo",
    cantidad: 3,
    precioUnidad: 16200,
  },
];

const PEDIDO = {
  id: "ORD-1",
  date: "2026-11-16T12:00:00.000Z",
  buyer: { name: "Ana Pérez", telefono: "1123456789" },
};

const montar = (props = {}) =>
  render(<PresupuestoImprimible pedido={PEDIDO} items={ITEMS} {...props} />);

describe("PresupuestoImprimible", () => {
  it("lleva la marca", () => {
    montar();
    expect(screen.getByText("PiroMAD")).toBeInTheDocument();
  });

  it("dice de quién es y qué número es", () => {
    montar();
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText("ORD-1")).toBeInTheDocument();
  });

  it("un renglón por producto, con el modelo y la forma de venta", () => {
    montar();
    expect(screen.getByText("Artemisa (Unidad)")).toBeInTheDocument();
    expect(screen.getByText("Bengala (Rojo, Display)")).toBeInTheDocument();
  });

  it("el total al pie", () => {
    // 2 x 14.000 + 3 x 16.200 = 76.600
    montar();
    expect(screen.getByText("$76.600")).toBeInTheDocument();
  });

  it("con descuento muestra subtotal, descuento y total", () => {
    montar({ descuento: 10 });
    expect(screen.getByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText(/Descuento 10%/)).toBeInTheDocument();
    // 76.600 - 10% = 68.940
    expect(screen.getByText("$68.940")).toBeInTheDocument();
  });

  it("SIN descuento no lo menciona", () => {
    // Un "Descuento 0%" al pie es una pregunta que nadie hizo.
    montar({ descuento: 0 });
    expect(screen.queryByText(/descuento/i)).toBeNull();
    expect(screen.queryByText(/subtotal/i)).toBeNull();
  });

  it("NO muestra el costo ni el margen", () => {
    /*
      Lo que importa de toda esta hoja. Los renglones pueden traer campos de
      más —vienen del pedido— y acá se eligen uno por uno.
    */
    const conCosto = [{ ...ITEMS[0], costo: 10000, recargo: 40 }];
    montar({ items: conCosto });
    expect(screen.queryByText(/10\.000/)).toBeNull();
    expect(screen.queryByText(/costo/i)).toBeNull();
    expect(screen.queryByText(/recargo|margen/i)).toBeNull();
  });

  it("un renglón sin precio lo dice en vez de poner cero", () => {
    montar({ items: [{ ...ITEMS[0], precioUnidad: undefined }] });
    expect(screen.getByText(/a cotizar/i)).toBeInTheDocument();
  });

  it("y avisa que el total está incompleto", () => {
    // Un total que deja renglones afuera en silencio cotiza de menos.
    montar({ items: [ITEMS[0], { ...ITEMS[1], precioUnidad: undefined }] });
    expect(screen.getByText(/no está completo/i)).toBeInTheDocument();
  });

  it("aclara que los precios pueden cambiar", () => {
    // Es un presupuesto, no una factura: sin esta línea, un precio viejo se
    // lee como un compromiso.
    montar();
    expect(screen.getByText(/pueden cambiar/i)).toBeInTheDocument();
  });

  it("un pedido ya confirmado no se titula presupuesto", () => {
    // Tiene su precio acordado: llamarlo presupuesto invita a renegociarlo.
    montar({ pedido: { ...PEDIDO, presupuesto: false } });
    expect(screen.getByText("Pedido")).toBeInTheDocument();
  });

  it("sin renglones no rompe", () => {
    expect(() => montar({ items: [] })).not.toThrow();
  });
});
