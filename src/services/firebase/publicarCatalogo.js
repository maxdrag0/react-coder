import { marcarCatalogoCambiado } from "./configFirebase";
import { invalidarCatalogo } from "./cacheCatalogo";

/*
  Avisar que el catálogo cambió. Son dos cosas, y las dos hacen falta:

  - `invalidarCatalogo()` limpia ESTE navegador. Es lo único que existía, y
    por eso el admin veía sus cambios y nadie más.
  - `marcarCatalogoCambiado()` deja un sello en `config/tienda`, que es
    público. El catálogo cacheado de cada visitante guarda con qué sello se
    armó: si no coincide, deja de servir. Es una lectura de un documento
    contra un barrido de trescientos.

  Un sello que no se pudo escribir NO voltea la operación: el producto ya
  está guardado, y el admin que vuelve a apretar lo guardaría dos veces. El
  costo de no sellar es que los visitantes tardan lo que tarde el
  vencimiento, que es lo que pasaba siempre.
*/
export const publicarCambioDeCatalogo = async () => {
  invalidarCatalogo();

  try {
    await marcarCatalogoCambiado();
  } catch (error) {
    console.error("No se pudo sellar el catálogo:", error);
  }
};
