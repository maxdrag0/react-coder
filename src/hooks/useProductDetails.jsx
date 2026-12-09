import { useEffect, useState } from "react";
import { services } from "../services/index.js";

/*
  Trae un producto por su código.

  NO NAVEGA A NINGÚN LADO SI FALLA, y eso es el punto.

  Antes, ante un producto que no aparecía o una lectura que tiraba, el hook
  hacía navigate("/not-found"). Resultado: la persona terminaba en otra
  pantalla sin saber por qué, el cartel que la propia ficha ya tenía escrito
  —"No encontramos ese producto"— nunca llegaba a verse, y el motivo real
  quedaba solo en la consola. Un bloqueador de publicidad, una regla de
  Firestore o una caída de red se veían todos igual: como un rebote.

  Ahora el estado se devuelve y la pantalla decide qué mostrar, con el
  mensaje del error a la vista para poder arreglarlo.
*/
function useProductDetails(codigo) {
  const [itemSeleccionado, setItemSeleccionado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!codigo) {
      setLoading(false);
      return;
    }

    // Cambió el código: lo de antes ya no corresponde, y dejarlo mostraría
    // el producto anterior mientras carga el nuevo.
    let vigente = true;
    setLoading(true);
    setError(null);
    setItemSeleccionado(null);

    services.firebase
      .obtenerProductosPorCodigo(codigo)
      .then((producto) => {
        if (!vigente) return;
        setItemSeleccionado(producto ?? null);
      })
      .catch((err) => {
        if (!vigente) return;
        console.error("Error al leer el producto:", err);
        setError(err);
      })
      .finally(() => {
        if (vigente) setLoading(false);
      });

    return () => {
      vigente = false;
    };
  }, [codigo]);

  return { itemSeleccionado, loading, error };
}

export default useProductDetails;
