import "./LogoMarca.css";

/*
  El logo con el nombre, en la versión que corresponda al tema.

  POR QUÉ HAY DOS VERSIONES: "Piro" está en blanco. Sobre el fondo claro
  de la tienda eso da un contraste de 1.07:1 —invisible—, y la marca se
  lee "MAD PIROTECNIA". En la versión clara esa palabra va en el azul del
  propio logo, que sobre blanco da 17:1.

  POR QUÉ VA COMO FONDO Y NO COMO <img>: el tema se elige con `data-theme`
  en el <html>, y hay un interruptor manual además de la preferencia del
  sistema. Un <picture media="(prefers-color-scheme: light)"> no se entera
  de ese interruptor. Con un fondo decide el CSS, que sí lo ve.

  Y se baja UN solo archivo. Con dos <img> y display:none el navegador
  descarga los dos, que son 230 KB para mostrar 115.

  El nombre viaja en texto —invisible pero ahí— para los lectores de
  pantalla y para Google: una imagen de fondo no la lee nadie.
*/
const LogoMarca = ({ className = "" }) => (
  <span className={`logo-marca ${className}`}>
    <span className="solo-lectores">PiroMAD</span>
  </span>
);

export default LogoMarca;
