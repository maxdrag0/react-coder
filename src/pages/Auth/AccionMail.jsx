import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  applyActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
} from "firebase/auth";
import { auth } from "@/utils/firebase";
import "./AccionMail.css";

/*
  LA PANTALLA A LA QUE LLEGAN LOS LINKS DE LOS MAILS DE FIREBASE.

  Firebase manda los mails —verificar la dirección, recuperar la
  contraseña— con un link a una "action URL". Por defecto es una página
  suya en `react-coder-6377b.firebaseapp.com`: sin marca, con el dominio
  equivocado a la vista y en un idioma que no eligió nadie.

  No alcanza con apuntarla a nuestro dominio: `/__/auth/` es una ruta
  RESERVADA de Firebase y la consola rechaza guardarla como action URL
  personalizada, aunque el proxy de Vercel la responda. Así que la
  pantalla la hacemos nosotros, que además la deja en español y con un
  camino de vuelta a la tienda.

  Firebase pasa `mode` y `oobCode` en la query. El código es de un solo
  uso y lo valida el servidor: acá no se decide nada sobre su validez, se
  lo entrega y se cuenta lo que contestó.
*/

const MINIMO = 6;

/*
  Los errores de Firebase vienen con un código y un mensaje en inglés. Lo
  único que la persona necesita saber es si el link sirve o no, y qué
  hacer si no.
*/
const mensajeDeError = (error) => {
  switch (error?.code) {
    case "auth/invalid-action-code":
    case "auth/expired-action-code":
      return "Este link ya se usó o venció. Pedí uno nuevo desde la tienda.";
    case "auth/user-disabled":
      return "Esta cuenta está deshabilitada. Escribinos y lo vemos.";
    case "auth/user-not-found":
      return "No encontramos la cuenta de este link.";
    case "auth/weak-password":
      return "Esa contraseña es muy corta. Poné al menos 6 caracteres.";
    default:
      console.error("Error procesando el link del mail:", error);
      return "No pudimos completar la acción. Probá de nuevo en un rato.";
  }
};

const VolverATienda = () => (
  <Link to="/" className="boton boton-secundario">
    Volver a la tienda
  </Link>
);

const AccionMail = () => {
  const [params] = useSearchParams();
  const modo = params.get("mode");
  const codigo = params.get("oobCode");

  const [estado, setEstado] = useState("cargando");
  const [error, setError] = useState("");
  const [cuenta, setCuenta] = useState("");

  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;

    // Un link sin código no se puede procesar: pasa cuando el cliente de
    // correo lo corta en dos renglones.
    if (!codigo) {
      setEstado("invalido");
      return;
    }

    const correr = async () => {
      try {
        if (modo === "verifyEmail" || modo === "recoverEmail") {
          await applyActionCode(auth, codigo);

          /*
            Si el link se abre en el mismo navegador donde hay sesión, el
            objeto local sigue diciendo "sin verificar" hasta recargarlo.
            Sin esto, la persona verifica y la tienda le sigue mostrando
            el cartel.
          */
          try {
            await auth.currentUser?.reload();
          } catch {
            // Sin sesión en esta pestaña no hay nada que refrescar.
          }

          if (vigente) setEstado("verificado");
          return;
        }

        if (modo === "resetPassword") {
          // Se valida primero: pedir una contraseña nueva para después
          // decir que el link no servía es hacer escribir al pedo.
          const mail = await verifyPasswordResetCode(auth, codigo);
          if (vigente) {
            setCuenta(mail);
            setEstado("pidiendoClave");
          }
          return;
        }

        if (vigente) setEstado("invalido");
      } catch (e) {
        if (!vigente) return;
        setError(mensajeDeError(e));
        setEstado("error");
      }
    };

    correr();

    return () => {
      vigente = false;
    };
  }, [modo, codigo]);

  const cambiarClave = async (e) => {
    e.preventDefault();

    // Un error de tipeo acá deja a alguien afuera de su propia cuenta.
    if (clave !== repetida) {
      setError("Las dos contraseñas no coinciden.");
      return;
    }
    if (clave.length < MINIMO) {
      setError(`La contraseña tiene que tener al menos ${MINIMO} caracteres.`);
      return;
    }

    setError("");
    setGuardando(true);
    try {
      await confirmPasswordReset(auth, codigo, clave);
      setEstado("claveCambiada");
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="accion-mail contenedor">
      <div className="accion-mail-caja">
        {estado === "cargando" && <p>Un momento...</p>}

        {estado === "verificado" && (
          <>
            <h1>Listo, tu email quedó verificado</h1>
            <p>Ya podés enviar tu pedido.</p>
            <VolverATienda />
          </>
        )}

        {estado === "pidiendoClave" && (
          <>
            <h1>Elegí una contraseña nueva</h1>
            <p className="accion-mail-cuenta">Para {cuenta}</p>

            <form onSubmit={cambiarClave} className="accion-mail-form">
              <label htmlFor="clave-nueva">Contraseña nueva</label>
              <input
                id="clave-nueva"
                type="password"
                autoComplete="new-password"
                value={clave}
                onChange={(ev) => setClave(ev.target.value)}
              />

              <label htmlFor="clave-repetida">Repetir la contraseña</label>
              <input
                id="clave-repetida"
                type="password"
                autoComplete="new-password"
                value={repetida}
                onChange={(ev) => setRepetida(ev.target.value)}
              />

              {error && (
                <p className="campo-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="boton boton-primario"
                disabled={guardando}
              >
                {guardando ? "Cambiando..." : "Cambiar la contraseña"}
              </button>
            </form>
          </>
        )}

        {estado === "claveCambiada" && (
          <>
            <h1>Contraseña cambiada</h1>
            <p>Ya podés entrar con la nueva.</p>
            <Link to="/login" className="boton boton-primario">
              Iniciar sesión
            </Link>
          </>
        )}

        {estado === "invalido" && (
          <>
            <h1>Este link no es válido</h1>
            <p>
              Puede que el correo lo haya cortado. Copialo entero desde el
              mail, o pedí uno nuevo desde la tienda.
            </p>
            <VolverATienda />
          </>
        )}

        {estado === "error" && (
          <>
            <h1>No pudimos completarlo</h1>
            <p role="alert">{error}</p>
            <VolverATienda />
          </>
        )}
      </div>
    </div>
  );
};

export default AccionMail;
