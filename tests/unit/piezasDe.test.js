import { describe, it, expect } from "vitest";
import { piezasDe } from "@/components/common/Media/piezasDe";

const A = "https://ejemplo.test/a.jpg";
const B = "https://ejemplo.test/b.jpg";
const VIDEO = "https://youtu.be/dQw4w9WgXcQ";

/*
  El orden del carrusel del detalle. Es una decisión de producto, no un
  detalle de implementación: antes el video tapaba las fotos y nadie veía
  la caja que estaba comprando.
*/

describe("piezasDe", () => {
  it("las fotos primero, el video al final", () => {
    const piezas = piezasDe({ fotos: [A, B], videoUrl: VIDEO });
    expect(piezas.map((p) => p.tipo)).toEqual(["foto", "foto", "video"]);
  });

  it("sin video son solo las fotos", () => {
    expect(piezasDe({ fotos: [A, B] })).toHaveLength(2);
  });

  it("sin fotos, el video es la única pieza y queda primero", () => {
    const [primera, ...resto] = piezasDe({ videoUrl: VIDEO });
    expect(primera.tipo).toBe("video");
    expect(resto).toHaveLength(0);
  });

  it("el video apunta al embed nocookie, nunca al link pegado", () => {
    // YouTube no deja cookies de seguimiento hasta que alguien da play.
    const [video] = piezasDe({ videoUrl: VIDEO });
    expect(video.url).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  });

  it("un link que no es de YouTube no agrega pieza", () => {
    // El iframe solo se arma con un id de YouTube: cualquier otra cosa
    // sería una tira que no lleva a nada.
    expect(piezasDe({ fotos: [A], videoUrl: "https://vimeo.com/123" })).toEqual(
      piezasDe({ fotos: [A] }),
    );
  });

  it("cuenta 'de N' sobre las fotos y no sobre el total", () => {
    // Para quien lo escucha, el video no es la foto número tres.
    const piezas = piezasDe({ fotos: [A, B], videoUrl: VIDEO });
    expect(piezas[1].etiqueta).toBe("Ver foto 2 de 2");
  });

  it("la foto del modelo elegido manda", () => {
    const item = {
      fotos: [A],
      modelos: [
        {
          id: "rojo",
          etiqueta: "Rojo",
          foto: B,
          presentaciones: { unitario: { precio: 1 } },
        },
      ],
    };
    expect(piezasDe(item, "rojo").map((p) => p.url)).toEqual([B]);
  });

  it("sin nada devuelve vacío, y no una pieza rota", () => {
    expect(piezasDe({})).toEqual([]);
    expect(piezasDe(null)).toEqual([]);
  });
});
