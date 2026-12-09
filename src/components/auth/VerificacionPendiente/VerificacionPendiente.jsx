import { useState } from "react";
import { useAuth } from "@/contexts/auth/useAuth";
import { reenviarVerificacion } from "@/services/firebase/authFirebase";
import "./VerificacionPendiente.css";

/*
  El cartel de "falta verificar".

  Lee `verificado` del contexto y no `user.emailVerified`: ese campo sale
  del objeto que Firebase tiene en memoria desde que se inició sesión, así
  que verificar en otra pestaña no lo cambiaba nunca y el cartel se
  quedaba puesto para siempre.

  Igual el cartel casi no se ve: al volver a la pestaña la app pregunta
  sola. El botón está para el caso en que eso no alcance —otro navegador,
  el correo abierto en el teléfono— y para no dejar a nadie sin salida.
*/
const VerificacionPendiente = () => {
  const { user, verificado, refrescarVerificacion } = useAuth();
  const [estado, setEstado] = useState(null);
  const [revisando, setRevisando] = useState(false);

  // Los usuarios de Google llegan con el email ya verificado por Google.
  if (!user || verificado) return null;

  const reenviar = async () => {
    setEstado(null);
    try {
      const { yaVerificado } = await reenviarVerificacion();

      // Pasa al verificar en otra pestaña y volver a esta: no hay mail que
      // mandar, y decir "te lo reenviamos" dejaría esperando uno que no va
      // a llegar.
      if (yaVerificado) {
        await refrescarVerificacion();
        return;
      }

      setEstado("Te reenviamos el mail. Revisá tu correo.");
    } catch (error) {
      /*
        El mensaje viene escrito del servidor —"recién te mandamos uno",
        "probá de nuevo en un rato"— y es lo único que explica qué pasó.
        Taparlo con uno genérico sería perderlo.
      */
      setEstado(
        error?.message ||
          "No pudimos reenviarlo. Esperá unos minutos y probá de nuevo.",
      );
    }
  };

  const yaVerifique = async () => {
    setEstado(null);
    setRevisando(true);
    const listo = await refrescarVerificacion();
    setRevisando(false);

    // Si quedó verificado el cartel desaparece solo, así que solo hay algo
    // que decir cuando NO.
    if (!listo) {
      setEstado(
        "Todavía nos figura sin verificar. Abrí el link del correo y volvé a probar.",
      );
    }
  };

  return (
    <div className="verificacion-pendiente" role="status">
      <p>
        Tu email todavía no está verificado. Vas a necesitarlo para enviar un
        pedido.
      </p>

      {estado && <p className="verificacion-estado">{estado}</p>}

      <div className="verificacion-botones">
        <button type="button" onClick={yaVerifique} disabled={revisando}>
          {revisando ? "Revisando..." : "Ya lo verifiqué"}
        </button>
        <button type="button" onClick={reenviar}>
          Reenviar el mail
        </button>
      </div>
    </div>
  );
};

export default VerificacionPendiente;
