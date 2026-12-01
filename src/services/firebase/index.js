import {
  obtenerProductos,
  obtenerProductosPorCodigo,
  crearProducto,
} from "./productosFirebase";

import { obtenerTodasLasCompras } from "./comprasFirebase";
import {
  crearContacto,
  obtenerMensajes,
  marcarMensajeComoLeido,
  eliminarMensaje,
} from "./contactoFirebase";

/*
  ESTA FACHADA ES POR DONDE LEE LA TIENDA, y ya no le hace nada a los
  precios.

  El precio guardado en el producto ES el que paga el cliente: la cuenta
  con el margen se hace AL GUARDAR, en el panel. Si se hiciera acá, el
  margen tendría que viajar al navegador, y con el precio final a la vista
  eso revela el costo —es una división—, que es justo lo que no puede pasar.

  El costo vive en la colección `costos`, que solo lee el admin. El panel lo
  trae por su cuenta y nunca pasa por acá.
*/
export const firebase = {
  obtenerTodasLasCompras,
  crearContacto,
  obtenerMensajes,
  marcarMensajeComoLeido,
  eliminarMensaje,
  crearProducto,

  obtenerProductos,
  obtenerProductosPorCodigo,
};
