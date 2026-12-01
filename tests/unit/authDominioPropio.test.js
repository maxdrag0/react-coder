import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

/*
  El login de Google mostraba "Ir a react-coder-6377b.firebaseapp.com", que
  es el dominio donde Firebase hace el intercambio con Google. Para una
  tienda, eso es una dirección que el cliente no reconoce justo en el
  momento de entregar su cuenta.

  Para que diga piromad.com, las páginas del handler —que las sirve
  Firebase— tienen que verse como parte del dominio propio. Eso lo hace este
  rewrite.
*/
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));

const posicionDe = (fuente) =>
  vercel.rewrites.findIndex((r) => r.source.includes(fuente));

describe("vercel.json: el handler de autenticación", () => {
  it("redirige /__/auth a Firebase", () => {
    const regla = vercel.rewrites.find((r) => r.source.includes("__/auth"));
    expect(regla).toBeDefined();
    expect(regla.destination).toContain("firebaseapp.com/__/auth");
  });

  it("conserva el resto de la ruta", () => {
    // Sin el :path*, /__/auth/handler y /__/auth/iframe irian al mismo lado
    // y el intercambio con Google no se completa.
    const regla = vercel.rewrites.find((r) => r.source.includes("__/auth"));
    expect(regla.source).toContain(":path*");
    expect(regla.destination).toContain(":path*");
  });

  it("va ANTES del catch-all de la SPA", () => {
    /*
      El orden es todo: la regla /(.*) manda cualquier ruta a index.html. Si
      estuviera primero, el handler de Firebase devolveria la pagina de la
      tienda y el login quedaria en blanco, que es el mismo sintoma que ya
      pasamos una vez.
    */
    expect(posicionDe("__/auth")).toBeLessThan(posicionDe("(.*)"));
  });
});
