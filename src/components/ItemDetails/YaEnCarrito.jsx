import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { UNIDADES } from "@/constants/unidades";
import { enElCarrito } from "./enElCarrito";
import "./YaEnCarrito.css";

const etiquetaDe = (clave) =>
  UNIDADES.find((u) => u.clave === clave)?.etiqueta ?? "Unidad";

/**
 * "Ya tenés 3 de este producto en el carrito", con el desglose cuando hace
 * falta y la salida al carrito.
 *
 * Con un solo renglón el desglose repetiría el total con otras palabras, así
 * que no se dibuja: el cartel ya dice todo lo que hay que saber.
 */
const YaEnCarrito = ({ cartList, codigo }) => {
  const { total, renglones } = enElCarrito(cartList, codigo);
  if (total === 0) return null;

  return (
    <aside className="ya-carrito" aria-live="polite">
      <p className="ya-carrito-titulo">
        <ShoppingCart size={16} aria-hidden="true" />
        Ya tenés <strong>{total}</strong> en el carrito
      </p>

      {renglones.length > 1 && (
        <ul className="ya-carrito-detalle" aria-label="Lo que hay en el carrito">
          {renglones.map((r) => (
            <li key={r.clave}>
              {r.cantidad} × {etiquetaDe(r.unidad)}
              {r.modeloEtiqueta && <> · {r.modeloEtiqueta}</>}
            </li>
          ))}
        </ul>
      )}

      <Link to="/carrito" className="ya-carrito-link">
        Ver el carrito
      </Link>
    </aside>
  );
};

export default YaEnCarrito;
