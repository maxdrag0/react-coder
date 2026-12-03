import { useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import "./BuscadorProducto.css";

/*
  Buscar un producto escribiendo, y elegirlo para agregarlo.

  Antes era un `select`: para agregar un producto había que desplegar la
  lista entera y bajar hasta encontrarlo. Con un catálogo de trescientos
  eso no se puede usar, y menos con alguien esperando del otro lado del
  teléfono.

  ELEGIR ES AGREGAR. El botón de "Agregar" sobraba: obligaba a dos clics
  —elegir y después confirmar— para una acción que no tiene nada que
  confirmar, porque un renglón de más se saca con el botón de su fila.
*/

// La lista es para elegir, no para leer. Más de ocho tapa la pantalla y
// obliga a scrollear dentro del desplegable, que es lo que se venía a evitar.
const MAXIMO = 8;

/*
  Sin acentos y en minúsculas: nadie los escribe cuando está apurado, y
  "caña" tiene que aparecer buscando "cana".
*/
const normalizar = (texto) =>
  String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * @param {Array} productos el catálogo donde buscar
 * @param {(producto: object) => void} onElegir se llama con el elegido
 */
const BuscadorProducto = ({ productos = [], onElegir, etiqueta = "Producto" }) => {
  const [texto, setTexto] = useState("");
  const [resaltado, setResaltado] = useState(-1);
  const campo = useRef(null);

  const encontrados = useMemo(() => {
    const q = normalizar(texto).trim();
    if (!q) return [];

    return (Array.isArray(productos) ? productos : [])
      .filter((p) => normalizar(`${p?.nombre ?? ""} ${p?.codigo ?? ""}`).includes(q))
      .slice(0, MAXIMO);
  }, [productos, texto]);

  const abierto = texto.trim().length > 0;

  const elegir = (producto) => {
    if (!producto) return;
    onElegir?.(producto);
    // Limpio para el siguiente: lo próximo que se agregue es otra cosa.
    setTexto("");
    setResaltado(-1);
    campo.current?.focus();
  };

  /*
    El teclado alcanza para todo. Se carga un pedido dictado por teléfono:
    soltar el teclado para buscar el mouse en cada renglón es lo que hace
    lento todo esto.
  */
  const alTeclear = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setResaltado((i) => Math.min(i + 1, encontrados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setResaltado((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      // Sin nada resaltado no se agrega: un producto que nadie eligió es
      // peor que ninguno.
      elegir(encontrados[resaltado]);
    } else if (e.key === "Escape") {
      setTexto("");
      setResaltado(-1);
    }
  };

  return (
    <div className="buscaprod">
      <label htmlFor="buscaprod-campo">{etiqueta}</label>

      <div className="buscaprod-campo">
        <Search size={18} aria-hidden="true" />
        <input
          id="buscaprod-campo"
          ref={campo}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={abierto}
          aria-controls="buscaprod-lista"
          value={texto}
          placeholder="Escribí el nombre o el código"
          onChange={(e) => {
            setTexto(e.target.value);
            setResaltado(-1);
          }}
          onKeyDown={alTeclear}
        />
      </div>

      {abierto && (
        <ul className="buscaprod-lista" id="buscaprod-lista" role="listbox">
          {encontrados.map((p, i) => (
            <li key={p.codigo}>
              <button
                type="button"
                role="option"
                aria-selected={i === resaltado}
                className={`buscaprod-opcion ${i === resaltado ? "resaltada" : ""}`}
                // onMouseDown y no onClick: el click llega después del blur
                // del campo, y para entonces la lista ya se cerró.
                onMouseDown={(e) => {
                  e.preventDefault();
                  elegir(p);
                }}
                onMouseEnter={() => setResaltado(i)}
              >
                <span>{p.nombre}</span>
                <code>{p.codigo}</code>
              </button>
            </li>
          ))}

          {encontrados.length === 0 && (
            <li className="buscaprod-vacio">No encontramos ese producto.</li>
          )}
        </ul>
      )}
    </div>
  );
};

export default BuscadorProducto;
