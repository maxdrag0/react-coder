import { createContext } from "react";

/*
  Si la tienda muestra precios.

  Tres estados y no dos:
    null  todavía no se sabe (la config viaja desde Firestore)
    true  modo presupuesto: no se muestra ningún importe
    false la tienda muestra sus precios

  El valor por defecto —sin proveedor— es `false`, que es una tienda normal.
  La regla de "ante la duda, no mostrar" vive en el proveedor, que es quien
  sabe si la lectura falló; acá abajo, sin proveedor, no hay ninguna duda:
  es un componente suelto, casi siempre en un test.
*/
export const PreciosContext = createContext({ sinPrecios: false });
