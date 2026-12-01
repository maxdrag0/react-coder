import { NavLink } from "react-router-dom";
import logo from "./assets/logo-pirotecnia.png";
import "./Logo.css";

function Logo() {
  return (
    <NavLink to="/" className="nav-logo" aria-label="Inicio">
      <img src={logo} alt="PiroMAD" />
    </NavLink>
  );
}

export default Logo;
