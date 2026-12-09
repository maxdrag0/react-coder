import { usePrecios } from "@/contexts/precios/usePrecios";
import "./AvisoPrecios.css";

/*
  "Los precios pueden sufrir modificaciones sin previo aviso."

  No es un adorno legal: en pirotecnia la lista del proveedor se mueve
  durante la temporada, y el pedido se arma sin pagar —Max contacta
  después para coordinar—. Entre que alguien manda el pedido y se cierra
  la venta, el precio puede no ser el mismo, y eso hay que decirlo ANTES y
  no cuando se llama por teléfono.

  En minúscula y chico. En mayúsculas se lee como un grito, y un lector de
  pantalla deletrea las siglas: el aviso tiene que estar, no imponerse
  sobre el producto.

  Con el modo presupuesto prendido no se dibuja: no hay ningún precio a la
  vista sobre el que avisar.
*/
const AvisoPrecios = () => {
  const { sinPrecios } = usePrecios();
  if (sinPrecios !== false) return null;

  return (
    <p className="aviso-precios">
      Los precios pueden sufrir modificaciones sin previo aviso.
    </p>
  );
};

export default AvisoPrecios;
