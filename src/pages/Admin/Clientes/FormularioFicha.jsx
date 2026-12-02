import { useState } from "react";
import { Save, X } from "lucide-react";
import { errorDeFicha } from "../contactos";

/*
  El formulario de una ficha: la gente que escribe por fuera de la página.

  Solo el nombre y el teléfono son obligatorios. Lo demás se completa cuando
  se sepa: pedir todo frena la carga, y una ficha a medias sirve igual para
  llamar.
*/
const VACIA = {
  nombre: "",
  telefono: "",
  email: "",
  direccion: "",
  ciudad: "",
  nota: "",
};

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre", tipo: "text" },
  { clave: "telefono", etiqueta: "Teléfono", tipo: "tel" },
  { clave: "email", etiqueta: "Mail (opcional)", tipo: "email" },
  { clave: "direccion", etiqueta: "Dirección (opcional)", tipo: "text" },
  { clave: "ciudad", etiqueta: "Ciudad (opcional)", tipo: "text" },
];

const FormularioFicha = ({ ficha, onGuardar, onCancelar }) => {
  const [datos, setDatos] = useState({ ...VACIA, ...(ficha ?? {}) });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cambiar = (clave, valor) =>
    setDatos((actual) => ({ ...actual, [clave]: valor }));

  const enviar = async (e) => {
    e.preventDefault();

    /*
      Se valida acá y no solo al guardar: un teléfono que no sirve para
      WhatsApp es una ficha que no se puede usar para lo único que existe,
      que es contactar a esa persona.
    */
    const problema = errorDeFicha(datos);
    if (problema !== null) {
      setError(problema);
      return;
    }

    setError("");
    setGuardando(true);
    try {
      await onGuardar(datos);
    } catch {
      setError("No se pudo guardar. Probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="ficha-form" onSubmit={enviar}>
      <h3>{ficha?.id ? "Editar ficha" : "Cliente nuevo"}</h3>

      {CAMPOS.map((campo) => (
        <label key={campo.clave} className="ficha-campo">
          <span>{campo.etiqueta}</span>
          <input
            type={campo.tipo}
            value={datos[campo.clave] ?? ""}
            onChange={(e) => cambiar(campo.clave, e.target.value)}
          />
        </label>
      ))}

      <label className="ficha-campo">
        <span>Notas</span>
        <textarea
          rows={3}
          value={datos.nota ?? ""}
          onChange={(e) => cambiar("nota", e.target.value)}
          placeholder="Cómo lo conocés, qué suele comprar, cuándo llamarlo..."
        />
      </label>

      {error && (
        <p className="campo-error" role="alert">
          {error}
        </p>
      )}

      <div className="ficha-acciones">
        <button
          type="submit"
          className="boton boton-primario"
          disabled={guardando}
        >
          <Save size={18} />
          {guardando ? "Guardando..." : "Guardar"}
        </button>
        <button
          type="button"
          className="boton boton-fantasma"
          onClick={onCancelar}
        >
          <X size={18} />
          Cancelar
        </button>
      </div>
    </form>
  );
};

export default FormularioFicha;
