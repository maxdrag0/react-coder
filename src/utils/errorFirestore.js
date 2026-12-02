/*
  Traduce un error de Firestore a algo que se pueda leer y, sobre todo, que
  diga QUE HACER.

  El panel mostraba "No se pudo guardar. Probá de nuevo" para todo, y "de
  nuevo" es justo lo que no hay que hacer cuando faltan desplegar las
  reglas: el segundo intento falla igual, y el tercero.

  Dos casos que pasan de verdad en este proyecto:

  - PERMISSION_DENIED. Se agregó una colección al código y las reglas
    todavía no se desplegaron. Firestore niega por defecto lo que no tiene
    regla, así que la colección entera queda cerrada y no hay nada del lado
    del navegador que lo arregle.

  - La conexión cortada. Un bloqueador de anuncios cortando los canales de
    Firestore: en la consola se lee ERR_BLOCKED_BY_CLIENT, que no se parece
    en nada a un problema de permisos y manda a buscar el error al lugar
    equivocado.
*/

const DE_SIEMPRE = "No se pudo guardar. Probá de nuevo.";

const codigoDe = (error) => {
  const code = String(error?.code ?? "");
  // Firebase devuelve "permission-denied" en algunos caminos y
  // "firestore/permission-denied" en otros.
  return code.includes("/") ? code.split("/").pop() : code;
};

/**
 * @param {unknown} error el error que tiró Firestore
 * @param {string} prefijo qué se estaba haciendo, para los casos sin
 *   diagnóstico: "No se pudo borrar", "No se pudo guardar"...
 */
export const mensajeDeError = (error, prefijo = "No se pudo guardar") => {
  switch (codigoDe(error)) {
    case "permission-denied":
      return (
        "Firestore rechazó la escritura: falta desplegar las reglas. " +
        "Corré `npm run rules`."
      );

    case "unavailable":
    case "deadline-exceeded":
    case "cancelled":
      return (
        "No se pudo llegar a Firestore. Si tenés un bloqueador de anuncios, " +
        "puede estar bloqueando la conexión: probá en una ventana sin extensiones."
      );

    case "unauthenticated":
      return "Se cerró la sesión. Volvé a iniciarla y probá otra vez.";

    default:
      return prefijo === "No se pudo guardar"
        ? DE_SIEMPRE
        : `${prefijo}. Probá de nuevo.`;
  }
};
