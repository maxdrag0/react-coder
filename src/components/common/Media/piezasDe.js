import { urlDeEmbed, miniaturaDe } from "@/utils/videoEmbed";
import { fotosDe } from "@/constants/fotos";

/*
  Lo que se puede mirar de un producto, en orden, como una sola lista.

  LAS FOTOS VAN PRIMERO y el video al final. Antes el video ganaba y las
  fotos del producto no se veían nunca: un video de YouTube abre en negro
  con un botón de play, y la caja del producto es lo que la persona vino a
  mirar.

  Una sola lista y no "fotos + un caso aparte para el video": el carrusel
  recorre piezas sin preguntar de qué tipo es cada una, y así entrar al
  video no es un callejón —se vuelve a la foto por el mismo camino—.

  La miniatura del video la sirve YouTube gratis, así que no gasta cuota de
  Firebase. Puede venir en null si el link no da un id; la tira igual se
  dibuja, con el ▶ encima.
*/

/**
 * @param {object} item el producto
 * @param {string|null} modeloId el modelo elegido, que puede tener foto propia
 * @returns {Array<{tipo: "foto"|"video", clave: string, url: string,
 *   etiqueta: string, miniatura: string|null}>}
 */
export const piezasDe = (item, modeloId = null) => {
  const fotos = fotosDe(item, modeloId);

  const piezas = fotos.map((url, i) => ({
    tipo: "foto",
    clave: url,
    url,
    // "de N" cuenta solo las fotos: para quien lo escucha, el video no es
    // la foto número tres.
    etiqueta: `Ver foto ${i + 1} de ${fotos.length}`,
    miniatura: url,
  }));

  const embed = urlDeEmbed(item?.videoUrl);
  if (embed) {
    piezas.push({
      tipo: "video",
      clave: embed,
      url: embed,
      etiqueta: "Ver el video",
      miniatura: miniaturaDe(item?.videoUrl),
    });
  }

  return piezas;
};
