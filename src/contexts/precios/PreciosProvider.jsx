import { useEffect, useState } from "react";
import { PreciosContext } from "./PreciosContext";
import { obtenerConfigPrecios } from "../../services/firebase/configFirebase";

/*
  Lee UNA vez si la tienda está en modo presupuesto y se lo da a toda la app.

  Una sola lectura para todas las pantallas: si cada tarjeta preguntara por
  su cuenta, una grilla de treinta productos haría treinta consultas. Además
  así todas cambian a la vez, y no se ve media tienda con precios y media sin.

  Arranca en `null` —no se sabe— a propósito. Si arrancara en "hay precios",
  cada visita mostraría los importes una fracción de segundo antes de
  esconderlos, que es exactamente lo que el modo viene a evitar.

  obtenerConfigPrecios nunca rechaza: ante una lectura fallida devuelve
  `sinPrecios: true`, que es la dirección segura.
*/
const PreciosProvider = ({ children }) => {
  const [sinPrecios, setSinPrecios] = useState(null);

  useEffect(() => {
    let vigente = true;

    obtenerConfigPrecios().then((config) => {
      if (vigente) setSinPrecios(config.sinPrecios);
    });

    return () => {
      vigente = false;
    };
  }, []);

  return (
    <PreciosContext.Provider value={{ sinPrecios }}>
      {children}
    </PreciosContext.Provider>
  );
};

export default PreciosProvider;
