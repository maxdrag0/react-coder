import { useContext } from "react";
import { PreciosContext } from "./PreciosContext";

/** @returns {{sinPrecios: boolean|null}} null mientras no se sabe */
export const usePrecios = () => useContext(PreciosContext);
