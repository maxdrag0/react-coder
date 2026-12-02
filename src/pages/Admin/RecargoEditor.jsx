import { useEffect, useState } from "react";
import {
  leerConfigPrecios,
  guardarMargen,
  marcarCatalogoCambiado,
} from "../../services/firebase/configFirebase";
import { actualizarPreciosEnLote } from "../../services/firebase/productosFirebase";
import { invalidarCatalogo } from "../../services/firebase/cacheCatalogo";
import { recalculoDe, sinCosto } from "./recalcularPrecios";
import { precioConRecargo, recargoValido } from "../../constants/recargo";
import { formatearPrecio } from "../../utils/formatearPrecio";
import "./RecargoEditor.css";

/*
  El recargo: un solo porcentaje que se le suma a todos los precios de todos
  los productos cuando la tienda los muestra.

  El catalogo guarda lo que dice la lista del proveedor. Asi, cuando llega la
  lista del año que viene se reemplaza tal cual y los margenes siguen
  valiendo, sin recalcular producto por producto.

  La vista previa no es decorativa: el campo acepta cualquier numero y el
  efecto es sobre el catalogo entero, asi que hay que poder ver a donde va
  antes de guardar.
*/

const EJEMPLOS = [1000, 5000, 10000];

/**
 * @param {Map} costos los costos de hoy
 * @param {Array} publicados el catalogo publicado de hoy
 * @param {() => void} onAplicado para que el panel recargue lo que muestra
 */
function RecargoEditor({ costos, publicados = [], onAplicado }) {
  const [valor, setValor] = useState("");
  const [guardado, setGuardado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [estado, setEstado] = useState(null);
  const [aplicando, setAplicando] = useState(false);

  useEffect(() => {
    leerConfigPrecios()
      .then((config) => config.recargo)
      .then((r) => {
        setValor(String(r));
        setGuardado(r);
      })
      .catch(() =>
        setEstado({ tipo: "error", texto: "No se pudo leer el recargo." }),
      )
      .finally(() => setCargando(false));
  }, []);

  const pendiente = recargoValido(valor);
  const cambioDePorcentaje = guardado !== null && pendiente !== guardado;

  /*
    Guardar el porcentaje YA NO ALCANZA.

    El precio publicado esta calculado de antemano: tiene que estarlo, o el
    margen viajaria al navegador del cliente y con el precio final a la
    vista revelaria el costo. Asi que cambiar el porcentaje es recorrer el
    catalogo y volver a escribir cada precio.

    Se escribe primero el margen y despues los productos. Si fallara a
    mitad, el margen guardado es el nuevo y algunos precios quedaron
    viejos: volver a apretar el boton los termina. Al reves —productos
    primero— un corte dejaria precios nuevos con un margen viejo guardado,
    y la proxima edicion los recalcularia sobre una base equivocada.
  */
  const cambios = recalculoDe(costos, publicados, pendiente);
  const faltanCosto = sinCosto(costos, publicados);

  /*
    Se puede apretar por dos razones, y la segunda es la que faltaba:

    - cambió el porcentaje, o
    - hay precios publicados que NO son los que corresponden al porcentaje
      que ya está guardado.

    Lo segundo pasa de verdad: un producto guardado desde un panel viejo
    queda publicando su costo. Ahí el porcentaje nunca cambió, así que
    exigirlo dejaba el botón apagado justo cuando más hacía falta y la
    única salida era un script.
  */
  const hayCambio = cambioDePorcentaje || cambios.length > 0;

  const alGuardar = async () => {
    setEstado(null);
    setAplicando(true);
    try {
      const r = await guardarMargen(valor);

      await actualizarPreciosEnLote(cambios);

      /*
        El sello va DESPUÉS de los precios: es lo que le avisa al navegador
        de un visitante que lo que tiene cacheado dejó de servir. Sellar
        antes dejaría a todos volviendo a pedir un catálogo que todavía
        tiene los precios viejos.
      */
      await marcarCatalogoCambiado();

      // Y el caché de este navegador, que el sello no alcanza a limpiar
      // porque ya lo leyó.
      invalidarCatalogo();
      setValor(String(r));
      setGuardado(r);
      setEstado({
        tipo: "ok",
        texto: cambios.length
          ? "Listo: " + cambios.length + " productos con el precio nuevo."
          : "Guardado.",
      });
      onAplicado?.();
    } catch {
      setEstado({
        tipo: "error",
        texto: "No se pudo terminar. Volvé a apretar para completarlo.",
      });
    } finally {
      setAplicando(false);
    }
  };

  if (cargando) return <p className="recargo-cargando">Cargando…</p>;

  return (
    <section className="recargo">
      <div className="recargo-campo">
        <label htmlFor="recargo">Recargo sobre los precios de lista</label>
        <div className="recargo-entrada">
          <input
            id="recargo"
            type="number"
            min="0"
            max="1000"
            step="1"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
          <span aria-hidden="true">%</span>
        </div>
        <p className="recargo-ayuda">
          Un solo porcentaje para todos los productos y todas las formas de
          venta. Tus costos quedan guardados aparte, donde el cliente no los
          puede leer; esto es lo que se les suma para publicar el precio.
        </p>
      </div>

      <div className="recargo-previa">
        <h3>Cómo queda</h3>
        <ul>
          {EJEMPLOS.map((precio) => (
            <li key={precio}>
              <span className="recargo-de">{formatearPrecio(precio)}</span>
              <span aria-hidden="true">→</span>
              <strong>
                {formatearPrecio(precioConRecargo(precio, pendiente))}
              </strong>
            </li>
          ))}
        </ul>
        <p className="recargo-ayuda">
          El precio final se redondea para arriba al múltiplo de $100, igual que{" "}
          <code>MULTIPLO.SUPERIOR(precio × factor; 100)</code> en la planilla.
        </p>
      </div>

      <div className="recargo-acciones">
        <button
          type="button"
          className="boton boton-primario"
          onClick={alGuardar}
          disabled={!hayCambio || aplicando}
        >
          {/* El botón dice exactamente qué va a hacer: sobre treinta y un
              precios, "Guardar" no alcanza para saber a dónde va. */}
          {aplicando
            ? "Aplicando..."
            : cambios.length === 0
              ? "Guardar recargo"
              : (cambioDePorcentaje ? "Guardar y actualizar " : "Actualizar ") +
                cambios.length +
                (cambios.length === 1 ? " precio" : " precios")}
        </button>
        {faltanCosto.length > 0 && (
          <span className="recargo-estado recargo-estado-error">
            {faltanCosto.length} producto(s) sin costo guardado: quedan con el
            precio que tienen. Abrilos y guardalos una vez.
          </span>
        )}
        {estado && (
          <span className={`recargo-estado recargo-estado-${estado.tipo}`}>
            {estado.texto}
          </span>
        )}
      </div>
    </section>
  );
}

export default RecargoEditor;
