import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { destinoDeVuelta } from "./destinoDeVuelta";
import "./Volver.css";

/**
 * El link de vuelta a donde se estaba, con el nombre de ese lugar.
 *
 * Es un `Link` y no un botón con history.back(): así se ve a dónde lleva
 * antes de tocarlo, y funciona igual cuando se llegó por un link compartido.
 */
const Volver = () => {
  const { state } = useLocation();
  const { url, etiqueta } = destinoDeVuelta(state);

  return (
    <Link to={url} className="volver">
      <ArrowLeft size={16} aria-hidden="true" />
      {etiqueta}
    </Link>
  );
};

export default Volver;
