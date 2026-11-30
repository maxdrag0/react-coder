import logo from "@/components/NavBar/Logo/assets/logo-pirotecnia.png";
import "./AuthCard.css";

/*
  La pantalla de entrar y la de registrarse.

  En escritorio son dos mitades. La izquierda no es decoración: antes era un
  pseudo-elemento vacío —un rectángulo negro sin nada adentro— que se leía
  como una parte de la página que no cargó. Ahora lleva la marca y lo que
  esta tienda vende, que es lo que hace que entrar se sienta parte del sitio
  y no un formulario suelto.

  La tarjeta tiene que entrar SIN SCROLL en una notebook. Una pantalla de
  entrar que obliga a bajar para encontrar el botón es un trámite más largo
  de lo que es.
*/
const AuthCard = ({ titulo, subtitulo, children }) => (
  <div className="auth">
    <aside className="auth-marca" aria-hidden="true">
      <img className="auth-marca-logo" src={logo} alt="" />
      <p className="auth-marca-nombre">Piromad</p>
      <p className="auth-marca-bajada">
        Tortas, cañas, baterías y todo para que la noche se vea.
      </p>
    </aside>

    <div className="auth-card">
      <h2>{titulo}</h2>
      {subtitulo && <p className="auth-subtitulo">{subtitulo}</p>}
      {children}
    </div>
  </div>
);

export default AuthCard;
