import { useEffect, useState } from "react";
import {
  leerConfigPrecios,
  guardarSinPrecios,
} from "../../services/firebase/configFirebase";
import "./ModoPrecios.css";

/*
  El interruptor de la temporada baja.

  Es un solo tilde, pero apaga los precios de TODO el catálogo, así que dice
  con todas las letras qué pasa cuando está prendido y cuál es el estado
  ahora mismo. Una palanca sin etiqueta, sobre algo que ve cada persona que
  entra a la tienda, es una forma de romperla sin querer.

  Va arriba del recargo: mientras esto está prendido, el recargo no tiene
  ningún efecto visible, y eso hay que entenderlo antes de ponerse a tocar
  porcentajes.

  El estado del tilde sigue a lo GUARDADO, no a lo que se tocó: si la
  escritura falla, vuelve a donde estaba. Un tilde que se queda prendido
  después de un error dice que la tienda está sin precios cuando no lo está.
*/
const ModoPrecios = () => {
  const [sinPrecios, setSinPrecios] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    leerConfigPrecios()
      .then((config) => setSinPrecios(config.sinPrecios))
      .catch(() => setError("No se pudo leer la configuración."))
      .finally(() => setCargando(false));
  }, []);

  const alternar = async (valor) => {
    setError("");
    try {
      setSinPrecios(await guardarSinPrecios(valor));
    } catch {
      setError("No se pudo guardar. Probá de nuevo.");
    }
  };

  return (
    <section className="modo-precios">
      <h3>Modo presupuesto</h3>

      <label className="modo-precios-check">
        <input
          type="checkbox"
          checked={sinPrecios}
          disabled={cargando}
          onChange={(e) => alternar(e.target.checked)}
        />
        <span>No mostrar precios en la tienda</span>
      </label>

      <p className="modo-precios-ayuda">
        Para la temporada baja, cuando no hay precios fijos. El catálogo se ve
        igual —fotos, nombres, cómo se vende— pero sin ningún importe. La gente
        arma su pedido y te llega como presupuesto para que lo cotices.
      </p>

      {error && (
        <p className="campo-error" role="alert">
          {error}
        </p>
      )}

      {!cargando && !error && (
        <p className="modo-precios-estado">
          {sinPrecios ? (
            <>
              <strong>Ahora la tienda no muestra precios.</strong> El recargo de
              abajo queda sin efecto hasta que vuelvas a mostrarlos.
            </>
          ) : (
            <>La tienda está mostrando los precios con el recargo de abajo.</>
          )}
        </p>
      )}
    </section>
  );
};

export default ModoPrecios;
