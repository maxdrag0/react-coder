import { precioDe } from "@/constants/unidades";

/*
  Vuelve a cotizar los renglones del carrito contra el catálogo de hoy.

  El carrito vive en localStorage con el precio que tenía cada cosa cuando se
  agregó. Eso alcanzaba mientras el precio guardado en el producto era el de
  lista: el servidor avisaba con un 409 y el cliente veía la diferencia. Con
  los costos separados dejó de alcanzar, porque un carrito armado antes de la
  separación guarda lo que entonces estaba publicado, que era EL COSTO.

  La cantidad no se toca: es lo único del renglón que puso el cliente.

  Si no cambia ningún precio devuelve EL MISMO array. Eso es lo que lo hace
  seguro de llamar desde un efecto: un array nuevo cada vuelta vuelve a
  disparar el efecto que lo calculó.
*/

/**
 * @param {Array} cartList los renglones guardados
 * @param {Map<string, object>} productos el catálogo publicado, por código.
 *   Vacío o nulo significa "todavía no cargó", y entonces no se toca nada:
 *   no se puede distinguir de "se borraron todos los productos".
 * @returns {Array} la lista repreciada, o la misma si no cambió
 */
export const repreciar = (cartList = [], productos) => {
  const lista = Array.isArray(cartList) ? cartList : [];
  if (!productos || productos.size === 0) return lista;

  let cambio = false;

  const salida = lista.map((item) => {
    const producto = productos.get(item?.codigo);
    const precio = producto
      ? precioDe(producto, item?.unidad, item?.modelo ?? null)
      : null;

    /*
      Sin precio el renglón queda marcado y conserva el que tenía. Borrarlo
      solo dejaría un carrito más barato sin explicación, y poner cero
      cotizaría un regalo.
    */
    const sinCatalogo = precio === null;
    const precioElegido = sinCatalogo ? item.precioElegido : precio;

    if (
      precioElegido === item.precioElegido &&
      sinCatalogo === (item.sinCatalogo ?? false)
    ) {
      return item;
    }

    cambio = true;
    return { ...item, precioElegido, sinCatalogo };
  });

  return cambio ? salida : lista;
};
