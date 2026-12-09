import { useState, useEffect } from "react";
import { Play } from "lucide-react";
import MediaPlaceholder from "../MediaPlaceholder/MediaPlaceholder";
import { urlDeEmbed, miniaturaDe } from "@/utils/videoEmbed";
import { portadaDe } from "@/constants/fotos";
import { piezasDe } from "./piezasDe";
import "./Media.css";

/**
 * Qué se ve de un producto: video, fotos o la estrella de la marca.
 *
 * modo="portada" (las cards) NUNCA monta un iframe. Veinte reproductores de
 * YouTube en una grilla cargan megabytes de scripts de terceros y dejan la
 * página inutilizable. Y tampoco pinta nada encima de la foto: el ▶ centrado
 * que había antes tapaba justo lo que se compra —en pirotecnia el producto
 * se reconoce por la caja— y prometía un reproductor que la card no tiene.
 * Que hay video lo avisa la card con un pin en una esquina (ver Item.jsx).
 *
 * modo="completo" (el detalle) es un carrusel: la pieza grande arriba y las
 * miniaturas abajo para cambiarla. Las fotos van primero y el video es una
 * pieza más, no un reemplazo de la galería. Con una sola pieza no hay
 * miniaturas, porque elegir entre una opción no es elegir.
 */
const Media = ({ item, modeloId = null, titulo = "", modo = "portada" }) => {
  const [elegida, setElegida] = useState(0);

  // Al cambiar de modelo cambian las fotos: el índice viejo podría no existir.
  useEffect(() => setElegida(0), [modeloId, item?.codigo]);

  if (modo === "completo") {
    const piezas = piezasDe(item, modeloId);
    const actual = piezas[Math.min(elegida, piezas.length - 1)] ?? null;
    if (!actual) return <MediaPlaceholder />;

    const hayVideo = piezas.some((p) => p.tipo === "video");

    return (
      <div className="media-galeria">
        {actual.tipo === "video" ? (
          <iframe
            className="media-video"
            src={actual.url}
            title={titulo ? `Video de ${titulo}` : "Video del producto"}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        ) : (
          <img src={actual.url} alt="" className="media-galeria-grande" />
        )}

        {piezas.length > 1 && (
          <div
            className="media-tiras"
            role="group"
            aria-label={
              hayVideo ? "Fotos y video del producto" : "Fotos del producto"
            }
          >
            {piezas.map((p, i) => (
              <button
                key={p.clave}
                type="button"
                className={`media-tira ${i === elegida ? "activa" : ""}`}
                onClick={() => setElegida(i)}
                aria-label={p.etiqueta}
                aria-pressed={i === elegida}
              >
                {p.miniatura && (
                  <img src={p.miniatura} alt="" loading="lazy" />
                )}
                {/* El ▶ va sobre la miniatura del video y no sobre la foto
                    grande: acá sí distingue una pieza de otra, que es para
                    lo que sirve. Si YouTube no sirve la miniatura —un
                    bloqueador, por ejemplo—, el ▶ queda igual y la tira se
                    sigue entendiendo. */}
                {p.tipo === "video" && (
                  <span className="media-tira-play" aria-hidden="true">
                    <Play size={14} fill="currentColor" />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const embed = urlDeEmbed(item?.videoUrl);

  // Portada: la foto del producto, o la de algún modelo, o la miniatura que
  // YouTube sirve gratis (y que no gasta cuota de Firebase).
  const imagen = portadaDe(item) ?? (embed ? miniaturaDe(item.videoUrl) : null);
  if (!imagen) return <MediaPlaceholder />;

  return <img src={imagen} alt="" loading="lazy" />;
};

export default Media;
