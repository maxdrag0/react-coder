import { useState, useEffect } from "react";
import { useCart } from "@/contexts/cart/useCart";
import { Counter } from "@/components/common/Counter/Counter";
import { unidadesDisponibles } from "@/constants/unidades";
import { sePuedeComprar } from "@/constants/estadoProducto";
import { modelosDe } from "@/constants/modelos";
import "./AgregarRapido.css";

/*
  Agregar al carrito desde la grilla, sin entrar al producto.

  Quien compra pirotecnia arma un pedido de muchas cosas chicas, y entrar al
  detalle, elegir, agregar y volver —por cada una— es el camino largo para
  una decisión que ya está tomada al ver la card.

  El atajo existe solo cuando no hay NADA que elegir. Con varios modelos
  habría que adivinar el color, y un pedido con el color equivocado cuesta
  mucho más que un click de más.
*/

// Cuánto dura el "Agregado" antes de volver a ser un botón.
const CONFIRMACION_MS = 2000;

const AgregarRapido = ({ item }) => {
  const { addToCart } = useCart();

  const modelos = modelosDe(item);
  /*
    Un modelo solo no es una elección —el detalle tampoco muestra el
    selector—, pero viaja igual: el renglón del carrito tiene que poder
    decir "3 pulgadas" sin volver a buscar el producto.
  */
  const modelo = modelos.length === 1 ? modelos[0] : null;
  const unidades = unidadesDisponibles(item, modelo?.id ?? null);
  const unidad = unidades[0] ?? null;

  const [cantidad, setCantidad] = useState(1);
  const [confirmado, setConfirmado] = useState(false);

  // El cartel se apaga solo. El timer se limpia al desmontar: en una grilla
  // de cien cards, scrollear desmonta la que acabás de tocar.
  useEffect(() => {
    if (!confirmado) return;
    const timer = setTimeout(() => setConfirmado(false), CONFIRMACION_MS);
    return () => clearTimeout(timer);
  }, [confirmado]);

  // Nada que agregar: con varios modelos hay que elegir, sin stock no se
  // vende, y sin presentaciones no se sabe qué se estaría pidiendo.
  if (modelos.length > 1 || !sePuedeComprar(item) || !unidad) return null;

  const agregar = () => {
    addToCart(item, cantidad, unidad.clave, modelo);
    /*
      Vuelve a uno. Si quedara en tres, el próximo click en el mismo botón
      agregaría otros tres sin que nadie lo pidiera, y la card no tiene
      lugar para un cartel que lo explique.
    */
    setCantidad(1);
    setConfirmado(true);
  };

  return (
    <div className="agregar-rapido">
      <Counter
        count={cantidad}
        sumar={() => setCantidad(cantidad + 1)}
        restar={() => setCantidad(Math.max(1, cantidad - 1))}
      />
      <button
        type="button"
        className={`boton boton-primario agregar-rapido-boton ${
          confirmado ? "agregar-rapido-listo" : ""
        }`}
        onClick={agregar}
      >
        {confirmado ? (
          "Agregado"
        ) : (
          <>
            Agregar
            {/* Las bengalas de humo se venden solo por display: "Agregar" a
                secas haría pensar que se agrega una. */}
            {unidad.clave !== "unitario" && (
              <span className="agregar-rapido-unidad">
                {" "}
                {unidad.etiqueta.toLowerCase()}
              </span>
            )}
          </>
        )}
      </button>
    </div>
  );
};

export default AgregarRapido;
