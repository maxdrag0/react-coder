import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/*
  EL MARGEN NO PUEDE SALIR DEL PANEL.

  El costo del negocio vive en la coleccion `costos`, que solo lee el admin,
  y lo que se publica es el costo mas un porcentaje. Esa cuenta se hace AL
  GUARDAR, en el panel.

  Si se hiciera en el navegador —como antes—, el porcentaje tendria que
  viajar hasta ahi, y con el precio final a la vista eso revela el costo: es
  una division. Por eso estos tests miran QUIEN importa que.

  Las dos formas de romperlo son silenciosas: nadie ve un error, solo queda
  un dato del negocio a la vista de cualquiera.
*/

const archivosDe = (dir) => {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivosDe(ruta));
    else if (/\.(jsx?|mjs)$/.test(nombre)) salida.push(ruta);
  }
  return salida;
};

const leer = (ruta) => readFileSync(ruta, "utf8");

const DE_LA_TIENDA = [
  join("src", "components"),
  join("src", "contexts"),
  join("src", "pages", "Products"),
  join("src", "pages", "ProductDetails"),
  join("src", "pages", "Carrito"),
  join("src", "pages", "Home"),
];

describe("la tienda no conoce el margen", () => {
  it("ninguna pantalla del cliente lee el costo ni el margen", () => {
    const culpables = [];

    for (const dir of DE_LA_TIENDA) {
      for (const ruta of archivosDe(dir)) {
        const fuente = leer(ruta);
        if (/costosFirebase|obtenerMargen|guardarMargen/.test(fuente)) {
          culpables.push(ruta);
        }
      }
    }

    expect(culpables).toEqual([]);
  });

  it("la fachada por donde lee la tienda no aplica ningun recargo", () => {
    // El precio guardado en el producto YA es el que paga el cliente.
    const fachada = leer(join("src", "services", "firebase", "index.js"));
    expect(fachada).not.toMatch(/conRecargo/);
  });

  it("el servidor de pedidos tampoco", () => {
    // Cotiza del precio publicado, que es el final. Si le sumara un margen,
    // cobraria distinto de lo que la tienda muestra y todos los pedidos
    // volverian con 409.
    const orden = leer(join("api", "orden.js"));
    expect(orden).not.toMatch(/conRecargo|recargoValido/);
  });
});

describe("el panel es el unico que ve los costos", () => {
  it("lee los costos de su propia coleccion", () => {
    const panel = leer(join("src", "pages", "Admin", "AdminDashboard.jsx"));
    expect(panel).toMatch(/costosFirebase/);
  });

  it("no lee los productos por la fachada de la tienda", () => {
    /*
      Si leyera de ahi veria los precios de VENTA donde tiene que ver los
      costos, y guardar un producto hornearia el margen adentro del costo.
      Dos ediciones y los precios se van al techo.
    */
    const culpables = archivosDe(join("src", "pages", "Admin")).filter((ruta) =>
      /from\s+["'][^"']*services\/index(\.js)?["']/.test(leer(ruta)),
    );

    expect(culpables).toEqual([]);
  });
});
