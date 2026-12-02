import { describe, it, expect } from "vitest";
import { idDePedidoManual, pedidoDeContacto } from "@/pages/Admin/nuevoPedido";

/*
  EL PEDIDO CARGADO A MANO.

  La mitad de las ventas entra por WhatsApp: esa persona no armó un carrito
  y puede no tener cuenta. El panel le arma el pedido, le pone los productos
  y le exporta el presupuesto.

  Nace como PRESUPUESTO y sin total, porque todavía no tiene nada adentro:
  los renglones y los precios los pone Max en la pantalla de gestionar, que
  ya existe y es la misma para los dos tipos de pedido.
*/

const CUENTA = {
  origen: "cuenta",
  uid: "u1",
  clienteId: null,
  nombre: "Ana Pérez",
  email: "ana@mail.com",
  telefono: "1123456789",
  direccion: "San Martín 742",
  ciudad: "Córdoba",
};

const FICHA = {
  origen: "ficha",
  uid: null,
  clienteId: "c1",
  nombre: "Beto Gómez",
  email: "",
  telefono: "1198765432",
  direccion: "Rivadavia 100",
  ciudad: "Alta Gracia",
};

const CUANDO = new Date("2026-12-02T15:30:00.000Z");

describe("pedidoDeContacto", () => {
  it("guarda con quién es", () => {
    const pedido = pedidoDeContacto(CUENTA, CUANDO);
    expect(pedido.buyer.name).toBe("Ana Pérez");
    expect(pedido.buyer.telefono).toBe("1123456789");
    expect(pedido.buyer.email).toBe("ana@mail.com");
  });

  it("de una cuenta guarda el uid, así la persona ve su pedido", () => {
    // Las reglas dejan leer un pedido a quien coincide el uid: sin esto, su
    // propio pedido no le aparecería en "Mis pedidos".
    expect(pedidoDeContacto(CUENTA, CUANDO).buyer.uid).toBe("u1");
  });

  it("de una ficha el uid va en null, no ausente", () => {
    /*
      Las reglas comparan `resource.data.buyer.uid` con el uid de quien
      lee. Si el campo no existiera, la comparación es un error de
      evaluación; con null no coincide con nadie, que es lo que se quiere.
    */
    const pedido = pedidoDeContacto(FICHA, CUANDO);
    expect(pedido.buyer.uid).toBeNull();
    expect("uid" in pedido.buyer).toBe(true);
  });

  it("y guarda el id de la ficha, que es su historial", () => {
    expect(pedidoDeContacto(FICHA, CUANDO).buyer.clienteId).toBe("c1");
  });

  it("arranca vacío: sin renglones y sin total", () => {
    const pedido = pedidoDeContacto(CUENTA, CUANDO);
    expect(pedido.items).toEqual([]);
    expect(pedido.total).toBeNull();
  });

  it("arranca como presupuesto", () => {
    // No tiene precios todavía. La tabla lo muestra como presupuesto y lo
    // cotiza con los precios de hoy, igual que uno que entró sin precios.
    expect(pedidoDeContacto(CUENTA, CUANDO).presupuesto).toBe(true);
  });

  it("queda marcado como cargado a mano", () => {
    // Un pedido que nadie confirmó desde la web tiene que poder distinguirse
    // del que armó un cliente con su carrito.
    expect(pedidoDeContacto(CUENTA, CUANDO).manual).toBe(true);
  });

  it("copia el envío de los datos del contacto", () => {
    /*
      Va DENTRO del pedido y no se deduce del contacto: si esa persona se
      muda, los pedidos viejos tienen que seguir diciendo adónde se
      mandaron.
    */
    expect(pedidoDeContacto(FICHA, CUANDO).envio).toEqual({
      direccion: "Rivadavia 100",
      ciudad: "Alta Gracia",
    });
  });

  it("sin dirección todavía, el envío queda vacío y no undefined", () => {
    const pedido = pedidoDeContacto({ ...FICHA, direccion: "", ciudad: "" }, CUANDO);
    expect(pedido.envio).toEqual({ direccion: "", ciudad: "" });
  });

  it("la fecha es la del momento en que se carga", () => {
    expect(pedidoDeContacto(CUENTA, CUANDO).date).toBe("2026-12-02T15:30:00.000Z");
  });

  it("entra como nuevo", () => {
    expect(pedidoDeContacto(CUENTA, CUANDO).estado).toBe("nuevo");
  });

  it("sin contacto no arma un pedido fantasma", () => {
    expect(() => pedidoDeContacto(null, CUANDO)).toThrow();
  });
});

describe("idDePedidoManual", () => {
  it("se reconoce a simple vista", () => {
    // Max lee estos ids en la tabla: uno igual a los demás no le dice nada.
    expect(idDePedidoManual(CUANDO, "abcd")).toMatch(/^MAN-/);
  });

  it("lleva la fecha, para que ordenen juntos los del mismo día", () => {
    expect(idDePedidoManual(CUANDO, "abcd")).toContain("20261202");
  });

  it("dos del mismo día no se pisan", () => {
    /*
      El id es el nombre del documento: dos iguales serían el segundo
      pedido escribiendo encima del primero, sin aviso.
    */
    expect(idDePedidoManual(CUANDO, "aaaa")).not.toBe(
      idDePedidoManual(CUANDO, "bbbb"),
    );
  });

  it("no usa caracteres que no valgan en una ruta de Firestore", () => {
    // Una barra partiría la ruta del documento en dos segmentos.
    expect(idDePedidoManual(CUANDO)).toMatch(/^[A-Za-z0-9-]+$/);
  });
});
