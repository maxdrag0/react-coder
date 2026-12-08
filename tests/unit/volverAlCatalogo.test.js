import { describe, it, expect } from "vitest";
import { destinoDeVuelta } from "@/components/common/Volver/destinoDeVuelta";

/*
  EL BOTÓN ATRÁS DEL DETALLE.

  No usa `history.back()`: a este producto se puede llegar por un link que
  alguien mandó por WhatsApp, y ahí "atrás" se va de la tienda.

  En su lugar, la card le pasa al detalle de dónde viene —con los filtros
  puestos, que viven en la URL—. Sin eso, el botón lleva al catálogo
  completo, que es un destino razonable para cualquiera.

  El destino viene del `state` de la navegación, que es dato del navegador:
  se lee como una ruta interna o no se usa.
*/

describe("destinoDeVuelta", () => {
  it("vuelve al catálogo con los filtros que había", () => {
    const { url } = destinoDeVuelta({
      volverA: "/products/Morteros?marcas=Punto%20Austral&hasta=5000",
    });
    expect(url).toBe("/products/Morteros?marcas=Punto%20Austral&hasta=5000");
  });

  it("y lo nombra como el catálogo", () => {
    const { etiqueta } = destinoDeVuelta({ volverA: "/products" });
    expect(etiqueta).toMatch(/catálogo/i);
  });

  it("sin nada de dónde venir, al catálogo completo", () => {
    // Un link compartido: no hay historia que respetar.
    expect(destinoDeVuelta(undefined).url).toBe("/products");
    expect(destinoDeVuelta(null).url).toBe("/products");
    expect(destinoDeVuelta({}).url).toBe("/products");
  });

  it("desde la portada vuelve a la portada, y lo dice", () => {
    // Los destacados de la home también son cards: volver al catálogo desde
    // ahí mandaría a un lugar donde la persona no estuvo.
    const { url, etiqueta } = destinoDeVuelta({ volverA: "/" });
    expect(url).toBe("/");
    expect(etiqueta).toMatch(/inicio/i);
  });

  it("nunca manda afuera del sitio", () => {
    /*
      El `state` lo puede armar cualquiera. Una URL absoluta o
      protocolo-relativa convertiría el botón en un salto a otro dominio.
    */
    expect(destinoDeVuelta({ volverA: "https://otro.com" }).url).toBe(
      "/products",
    );
    expect(destinoDeVuelta({ volverA: "//otro.com" }).url).toBe("/products");
    expect(destinoDeVuelta({ volverA: "javascript:alert(1)" }).url).toBe(
      "/products",
    );
  });

  it("un state con cualquier cosa adentro no lo rompe", () => {
    expect(destinoDeVuelta({ volverA: 42 }).url).toBe("/products");
    expect(destinoDeVuelta({ volverA: { a: 1 } }).url).toBe("/products");
  });
});
