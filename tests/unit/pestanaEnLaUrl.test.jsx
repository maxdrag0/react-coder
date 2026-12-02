// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { pestanaDeLaUrl, urlDePestana, volverDesdePedido } from "@/pages/Admin/navegacionPanel";

/*
  VOLVER TIENE QUE VOLVER A DONDE ESTABAS.

  El panel guardaba la pestaña en el estado del componente, así que cada vez
  que se montaba arrancaba en Productos. Salir a gestionar un pedido y
  volver te dejaba en Productos, no en Pedidos: con cinco pedidos para
  revisar, son cinco veces que hay que buscar la pestaña de nuevo.

  La pestaña pasa a estar en la URL. Eso arregla tres cosas de una: volver
  sabe adónde, el botón del navegador funciona, y un link a una pestaña se
  puede guardar.
*/

describe("pestanaDeLaUrl", () => {
  it("lee la pestaña del parámetro", () => {
    expect(pestanaDeLaUrl(new URLSearchParams("?tab=pedidos"))).toBe("pedidos");
  });

  it("sin parámetro arranca en productos", () => {
    // Es lo primero que se mira al entrar al panel.
    expect(pestanaDeLaUrl(new URLSearchParams(""))).toBe("productos");
  });

  it("una pestaña inventada no rompe la pantalla", () => {
    /*
      La URL la escribe cualquiera. Con un valor que no existe, ninguna
      sección coincidía y el panel quedaba en blanco, sin menú ni aviso.
    */
    expect(pestanaDeLaUrl(new URLSearchParams("?tab=../etc/passwd"))).toBe(
      "productos",
    );
  });

  it("sin nada tampoco", () => {
    expect(pestanaDeLaUrl(undefined)).toBe("productos");
  });
});

describe("urlDePestana", () => {
  it("arma el link de una pestaña", () => {
    expect(urlDePestana("pedidos")).toBe("/admin?tab=pedidos");
  });

  it("productos no necesita parámetro", () => {
    // Es la de entrada: /admin tiene que seguir siendo una URL limpia.
    expect(urlDePestana("productos")).toBe("/admin");
  });
});

describe("volverDesdePedido", () => {
  it("vuelve a donde se vino", () => {
    // Desde la agenda se vuelve a la agenda, no a pedidos.
    expect(volverDesdePedido({ volver: "/admin?tab=clientes" })).toBe(
      "/admin?tab=clientes",
    );
  });

  it("sin saber de dónde, vuelve a pedidos", () => {
    /*
      Es el caso de entrar por un link pegado o recargar la página. Pedidos
      es de donde se llega a gestionar casi siempre, y productos —que era
      lo que pasaba— no tiene nada que ver con un pedido.
    */
    expect(volverDesdePedido(null)).toBe("/admin?tab=pedidos");
    expect(volverDesdePedido({})).toBe("/admin?tab=pedidos");
  });

  it("no acepta una ruta de otro sitio", () => {
    /*
      El state de la navegación lo puede escribir cualquiera que arme un
      link. Una URL absoluta ahí convertiría el botón Volver en una salida
      a otra página.
    */
    expect(volverDesdePedido({ volver: "https://otro-sitio.com" })).toBe(
      "/admin?tab=pedidos",
    );
    expect(volverDesdePedido({ volver: "//otro-sitio.com" })).toBe(
      "/admin?tab=pedidos",
    );
  });

  it("ni una ruta fuera del panel", () => {
    expect(volverDesdePedido({ volver: "/carrito" })).toBe("/admin?tab=pedidos");
  });
});
