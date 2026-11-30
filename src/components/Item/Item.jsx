import { Link } from "react-router-dom";
import Precio from "@/components/common/Precio/Precio";
import ConsultarPrecio from "@/components/common/Precio/ConsultarPrecio";
import { usePrecios } from "@/contexts/precios/usePrecios";
import Media from "@/components/common/Media/Media";
import { sePuedeComprar } from "@/constants/estadoProducto";
import { modelosDe } from "@/constants/modelos";
import "./Item.css";

function Item({ item }) {
  const { sinPrecios } = usePrecios();
  const nombre = item.nombre;
  const modelos = modelosDe(item).length;

  return (
    <article className="item">
      <Link to={`/product/${item.codigo}`} className="item-link">
        <div className="item-media">
          <Media item={item} titulo={nombre} />

          {!sePuedeComprar(item) && (
            <span className="item-sello">Sin stock</span>
          )}

          {/* Cuántas variantes trae: es la razón para entrar al producto, y
              de otro modo no se descubre desde la grilla. */}
          {modelos > 1 && (
            <span className="item-sello item-sello-modelos">
              {modelos} modelos
            </span>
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
    </article>
  );
}

export default Item;
