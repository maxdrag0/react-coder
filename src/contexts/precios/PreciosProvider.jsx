import { useEffect, useState } from "react";
import { PreciosContext } from "./PreciosContext";
import { obtenerConfigTienda } from "../../services/firebase/configFirebase";

/*
  Lee UNA vez la config pública de la tienda y se la da a toda la app: si
  está en modo presupuesto, y con qué versión se publicaron los precios.

  Una sola lectura para todas las pantallas: si cada tarjeta preguntara por
  su cuenta, una grilla de treinta productos haría treinta consultas. Además
  así todas cambian a la vez, y no se ve media tienda con precios y media sin.

  Arranca sin saber nada —`sinPrecios: null`, `sello: undefined`— a
  propósito. Si arrancara en "hay precios", cada visita mostraría los
  importes una fracción de segundo antes de esconderlos, que es exactamente
  lo que el modo viene a evitar; y si el catálogo arrancara sin esperar el
  sello, cada primera visita barrería el catálogo dos veces.

  obtenerConfigTienda nunca rechaza: ante una lectura fallida devuelve
  `sinPrecios: true` —la dirección segura— y `sello: null`, que deja al
  catálogo andando por vencimiento.
*/
const PreciosProvider = ({ children }) => {
  const [config, setConfig] = useState({
    sinPrecios: null,
    sello: undefined,
  });

  useEffect(() => {
    let vigente = true;

    obtenerConfigTienda().then((leida) => {
      if (vigente) {
        setConfig({ sinPrecios: leida.sinPrecios, sello: leida.sello ?? null });
      }
    });

    return () => {
      vigente = false;
    };
  }, []);

  return (
    <PreciosContext.Provider value={config}>{children}</PreciosContext.Provider>
  );
};

export default PreciosProvider;
