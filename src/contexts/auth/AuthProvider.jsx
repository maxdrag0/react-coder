import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/utils/firebase";
import { AuthContext } from "./AuthContext.js";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  /*
    SI EL MAIL ESTA VERIFICADO, como estado y no leido de `user`.

    `user.emailVerified` sale del objeto que Firebase tiene en memoria, y
    ese objeto se arma al iniciar sesion. Verificar el mail pasa en OTRA
    pestaña —el link del correo— y del lado de los servidores: el objeto
    local no se entera nunca, asi que la app seguia diciendo "sin
    verificar" despues de verificar.

    Peor: el SERVIDOR lee `email_verified` del token, que quedo viejo
    igual, asi que el pedido volvia con 403. Cerrar sesion y volver a
    entrar lo arreglaba, porque eso pide un token nuevo.
  */
  const [verificado, setVerificado] = useState(false);
  const [loading, setLoading] = useState(true);

  // El permiso de admin vive en un custom claim firmado por Google, no en un
  // documento de Firestore que el propio usuario podria escribir.
  const leerClaims = useCallback(async (usuario, forzarRefresh = false) => {
    if (!usuario) return false;
    try {
      const token = await usuario.getIdTokenResult(forzarRefresh);
      return token.claims.admin === true;
    } catch {
      // Nunca dejar la app colgada por un fallo de red: degradar a comprador.
      console.error("No se pudieron leer los claims del token");
      return false;
    }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, async (usuarioActual) => {
      setUser(usuarioActual);
      setVerificado(usuarioActual?.emailVerified === true);
      setIsAdmin(await leerClaims(usuarioActual));
      setLoading(false);
    });
  }, [leerClaims]);

  /**
   * Le vuelve a preguntar a Firebase si el mail ya esta verificado.
   *
   * `reload()` trae el estado de los servidores al objeto local, y
   * `getIdToken(true)` fuerza un token NUEVO, que es el unico que el
   * servidor va a creer: sin eso la pantalla se actualizaba pero el pedido
   * seguia volviendo con 403.
   *
   * @returns {Promise<boolean>} si quedo verificado
   */
  const refrescarVerificacion = useCallback(async () => {
    const usuarioActual = auth.currentUser;
    if (!usuarioActual) return false;

    try {
      await usuarioActual.reload();
      await usuarioActual.getIdToken(true);
    } catch (error) {
      /*
        Un fallo de red no puede dejar a alguien sin poder pedir: se
        devuelve lo que se sabia y se reintenta la proxima vez.
      */
      console.error("No se pudo refrescar la verificación:", error);
      return false;
    }

    const ahora = usuarioActual.emailVerified === true;
    setVerificado(ahora);
    return ahora;
  }, []);

  /*
    El link del correo se abre en OTRA pestaña. Al volver a la de la tienda
    se vuelve a preguntar solo, asi el cartel se va sin que nadie apriete
    nada.

    Solo mientras falte verificar: si ya esta, seria una consulta por cada
    vez que se cambia de pestaña, para nada.
  */
  useEffect(() => {
    if (!user || verificado) return;

    const alVolver = () => {
      if (document.visibilityState !== "hidden") refrescarVerificacion();
    };

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);

    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, [user, verificado, refrescarVerificacion]);

  // Tras asignar el claim con scripts/set-admin.mjs, el token en mano sigue
  // sin incluirlo hasta una hora. Esto lo fuerza sin cerrar sesion.
  const refrescarClaims = useCallback(async () => {
    setIsAdmin(await leerClaims(auth.currentUser, true));
  }, [leerClaims]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        verificado,
        loading,
        refrescarClaims,
        refrescarVerificacion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
