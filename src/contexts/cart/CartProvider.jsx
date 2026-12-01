import { useState, useEffect, useMemo } from "react";
import { precioDe } from "@/constants/unidades";
import { services } from "@/services/index.js";
import { useAuth } from "@/contexts/auth/useAuth";
import { CartContext } from "./CartContext.js";
import {
  leerGuardado,
  escribirGuardado,
  borrarCompartido,
} from "./guardadoCarrito.js";
import { repreciar } from "./repreciar.js";

// Un mismo producto puede estar en el carrito en más de una unidad de compra
// (dos bultos y tres unidades sueltas) y en más de un modelo (dos bengalas
// rojas y una verde), así que la clave combina los tres.
//
// Las claves viejas (codigo__unidad) siguen siendo válidas: la clave solo se
// usa para identificar el renglón, así que un carrito guardado antes de los
// modelos no necesita migración.
const claveDe = (codigo, unidad, modeloId) =>
  `${codigo}__${modeloId ?? ""}__${unidad}`;

/*
  El uid viaja JUNTO a los renglones en un solo estado, y no en dos.

  Separados hay una ventana: cambia la cuenta, el efecto que guarda corre
  con los renglones de la cuenta anterior y los escribe bajo la clave de la
  nueva. Guardados juntos, lo que se escribe siempre pertenece a la cuenta
  que está al lado.
*/
const SIN_CARGAR = undefined;

const CartProvider = ({ children }) => {
  /*
    Sin sesión resuelta todavía —o montado fuera del AuthProvider, como en
    algunos tests— el carrito es el del visitante. No se desestructura
    directo: useAuth devuelve null fuera del provider y eso tiraría.
  */
  const sesion = useAuth();
  const uid = sesion?.user?.uid ?? null;

  const [estado, setEstado] = useState({ uid: SIN_CARGAR, items: [] });
  const cartList = estado.items;

  const cambiarItems = (fn) =>
    setEstado((actual) => ({ ...actual, items: fn(actual.items) }));

  // 1. Al entrar y al cambiar de cuenta: traer el carrito de ESA cuenta.
  useEffect(() => {
    setEstado({ uid, items: leerGuardado(uid) });
    borrarCompartido();
  }, [uid]);

  // 2. Guardar. Nunca antes de haber cargado: escribiría un carrito vacío
  //    encima del que la persona tenía.
  useEffect(() => {
    if (estado.uid === SIN_CARGAR) return;
    escribirGuardado(estado.uid, estado.items);
  }, [estado]);

  /*
    3. Reponer los precios con los de hoy.

    Lo guardado trae el precio del día que se agregó, y un carrito armado
    antes de separar los costos guarda EL COSTO. Depende del conjunto de
    códigos y no de los renglones: repreciar no cambia los códigos, así que
    el efecto no se vuelve a disparar por su propio resultado.
  */
  const codigos = useMemo(
    () => [...new Set(cartList.map((i) => i.codigo))].sort(),
    [cartList],
  );
  const huella = codigos.join(",");

  useEffect(() => {
    if (codigos.length === 0) return;
    let vigente = true;

    Promise.all(
      codigos.map((codigo) =>
        services.firebase.obtenerProductosPorCodigo(codigo).catch(() => null),
      ),
    ).then((encontrados) => {
      if (!vigente) return;
      /*
        Los que fallaron quedan afuera del mapa. Un mapa vacío —se cayó la
        red— deja el carrito como estaba: mostrar un precio viejo es malo,
        vaciarle el carrito a alguien por un fallo de red es peor.
      */
      const mapa = new Map(
        encontrados.filter(Boolean).map((p) => [p.codigo, p]),
      );
      cambiarItems((items) => repreciar(items, mapa));
    });

    return () => {
      vigente = false;
    };
    // `huella` es el conjunto de códigos; `codigos` cambia de referencia con
    // cada repreciado y volvería a disparar la consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [huella]);

  const total = cartList.reduce(
    (acc, item) => acc + (item.precioElegido || 0) * item.cantidad,
    0,
  );

  const cantidadItems = cartList.reduce((acc, item) => acc + item.cantidad, 0);

  const addToCart = (item, cantidad, unidad = "unitario", modelo = null) => {
    const clave = claveDe(item.codigo, unidad, modelo?.id);
    const precioElegido = precioDe(item, unidad, modelo?.id) ?? 0;

    cambiarItems((actual) => {
      const existente = actual.find((i) => i.clave === clave);

      if (existente) {
        return actual.map((i) =>
          i.clave === clave ? { ...i, cantidad: i.cantidad + cantidad } : i,
        );
      }

      // La etiqueta se copia: el carrito y el pedido tienen que poder decir
      // "3 pulgadas" sin volver a buscar el producto, y sin romperse si el
      // modelo se renombra o se borra despues.
      return [
        ...actual,
        {
          ...item,
          clave,
          unidad,
          modelo: modelo?.id ?? null,
          modeloEtiqueta: modelo?.etiqueta ?? null,
          precioElegido,
          cantidad,
        },
      ];
    });
  };

  const updateQuantity = (clave, cantidad) => {
    if (cantidad <= 0) return;
    cambiarItems((actual) =>
      actual.map((i) => (i.clave === clave ? { ...i, cantidad } : i)),
    );
  };

  /*
    Cambia el precio de un renglón sin tocar nada más. La usa la pantalla de
    reconciliación: cuando el servidor avisa que un precio cambió, el renglón
    se queda en el carrito con el precio nuevo.
  */
  const actualizarPrecio = (clave, precio) =>
    cambiarItems((actual) =>
      actual.map((i) =>
        i.clave === clave ? { ...i, precioElegido: precio } : i,
      ),
    );

  const removeList = () => cambiarItems(() => []);

  const deleteItem = (clave) =>
    cambiarItems((actual) => actual.filter((i) => i.clave !== clave));

  return (
    <CartContext.Provider
      value={{
        cartList,
        total,
        cantidadItems,
        addToCart,
        updateQuantity,
        actualizarPrecio,
        removeList,
        deleteItem,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export default CartProvider;
