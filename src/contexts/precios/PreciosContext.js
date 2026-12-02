import { createContext } from "react";

/*
  Si la tienda muestra precios, y con qué versión del catálogo.

  `sinPrecios`, tres estados y no dos:
    null  todavía no se sabe (la config viaja desde Firestore)
    true  modo presupuesto: no se muestra ningún importe
    false la tienda muestra sus precios

  `sello`, también tres:
    undefined  la config todavía no llegó: el catálogo espera
    null       no hay sello, o no se pudo leer: manda el vencimiento
    "..."      con qué versión se publicaron los precios de hoy

  Es lo que hace que un cambio de porcentaje llegue al navegador de alguien
  que ya tiene la tienda abierta: su catálogo cacheado guarda el sello con
  el que se armó, y si no coincide, no sirve.

  El valor por defecto —sin proveedor— es una tienda normal y sin sello, que
  es lo que corresponde a un componente suelto, casi siempre en un test. La
  regla de "ante la duda, no mostrar" vive en el proveedor, que es quien
  sabe si la lectura falló.
*/
export const PreciosContext = createContext({
  sinPrecios: false,
  sello: null,
});
