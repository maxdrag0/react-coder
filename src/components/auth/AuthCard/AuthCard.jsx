import LogoMarca from "@/components/common/LogoMarca/LogoMarca";
import "./AuthCard.css";

/*
  La pantalla de entrar y la de registrarse.

  UNA SOLA PIEZA, no dos. Antes eran dos cajas sueltas: la marca ocupaba
  media pantalla con su propio fondo y el formulario flotaba en la otra
  mitad, y como el fondo de la marca medía lo que medía su contenido,
  terminaba en un borde horizontal en el aire. Se leía como dos pedazos
  que no cerraban.

  Ahora las dos mitades viven adentro del mismo panel redondeado, con un
  solo borde y una sola sombra: la marca a la izquierda, el formulario a
  la derecha, misma altura, el resplandor recortado por las esquinas.

  EN CELULAR LA MARCA NO SE DIBUJA, y es a propósito. Lo que se pidió es
  que la pantalla entre SIN SCROLL, y ahí el alto es lo escaso: entre la
  barra de arriba y la de abajo quedan unos 500px útiles en un teléfono
  común. El logo ya está en la barra de arriba, a diez píxeles de donde
  estaría acá.
*/
const AuthCard = ({ titulo, subtitulo, children }) => (
  <div className="auth">
    <div className="auth-panel">
      {/* aria-hidden: el nombre de la marca ya está en el título de la
          página y en la barra. Repetirlo es ruido para quien escucha. */}
      <aside className="auth-marca" aria-hidden="true">
        <LogoMarca className="auth-marca-logo" />
      </aside>

      <div className="auth-card">
        <h2>{titulo}</h2>
        {subtitulo && <p className="auth-subtitulo">{subtitulo}</p>}
        {children}
      </div>
    </div>
  </div>
);

export default AuthCard;
