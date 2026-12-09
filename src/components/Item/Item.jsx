import { Link, useLocation } from "react-router-dom";
import { Play } from "lucide-react";
import Precio from "@/components/common/Precio/Precio";
import ConsultarPrecio from "@/components/common/Precio/ConsultarPrecio";
import { usePrecios } from "@/contexts/precios/usePrecios";
import Media from "@/components/common/Media/Media";
import { sePuedeComprar } from "@/constants/estadoProducto";
import { modelosDe } from "@/constants/modelos";
import { idDeYoutube } from "@/utils/videoEmbed";
import AgregarRapido from "./AgregarRapido";
import "./Item.css";

function Item({ item }) {
  const { sinPrecios } = usePrecios();
  /*
    De dónde se está mirando la grilla, para que el detalle sepa a dónde
    volver. Los filtros viven en la URL, así que esto los lleva puestos:
    volver no es "ir al catálogo", es volver a ESTA pantalla.
  */
  const { pathname, search } = useLocation();
  const nombre = item.nombre;
  const modelos = modelosDe(item).length;
  /*
    Se pregunta por el id de YouTube y no por "tiene algo en videoUrl":
    el detalle solo monta el iframe cuando el link es de YouTube, así que
    con cualquier otro el pin prometería un video que no se va a ver.
  */
  const hayVideo = Boolean(idDeYoutube(item.videoUrl));

  return (
    <article className="item">
      <Link
        to={`/product/${item.codigo}`}
        state={{ volverA: `${pathname}${search}` }}
        className="item-link"
      >
        <div className="item-media">
          <Media item={item} titulo={nombre} />

          {!sePuedeComprar(item) && (
            <span className="item-sello item-sello-estado">Sin stock</span>
          )}

          {/* Los de la derecha van apilados en una columna y no sueltos:
              un producto puede tener video Y modelos, y dos sellos en la
              misma esquina se taparían. */}
          {(modelos > 1 || hayVideo) && (
            <div className="item-sellos">
              {/* Cuántas variantes trae: es la razón para entrar al
                  producto, y de otro modo no se descubre desde la grilla. */}
              {modelos > 1 && (
                <span className="item-sello item-sello-modelos">
                  {modelos} modelos
                </span>
              )}

              {/* El pin reemplazó al ▶ centrado sobre la foto: avisa lo
                  mismo sin tapar el producto. */}
              {hayVideo && (
                <span className="item-sello item-sello-video">
                  <Play size={11} fill="currentColor" aria-hidden="true" />
                  Video
                </span>
              )}
            </div>
          )}
        </div>

        <div className="item-cuerpo">
          {/* Sin marca, categoría ni duración: en una grilla son tres datos
              que no deciden nada. Viven en el detalle, con la descripción. */}
          <h3 className="item-titulo">{nombre}</h3>

          {/* El stock no se muestra: hasta definir si se cuenta por unidad,
              display o bulto, cualquier número sería engañoso. */}
          {/* null es "todavia no se sabe": no se dibuja nada. Mostrar el
              precio medio segundo y despues esconderlo es lo que el modo
              presupuesto viene a evitar. */}
          {sinPrecios === true && <ConsultarPrecio />}
          {sinPrecios === false && <Precio item={item} compacto />}
        </div>
      </Link>

      {/* AFUERA del Link, y no por prolijidad: un <button> adentro de un <a>
          es HTML inválido, el click dispara los dos, y agregar al carrito
          terminaba navegando al detalle. */}
      <AgregarRapido item={item} />
    </article>
  );
}

export default Item;
