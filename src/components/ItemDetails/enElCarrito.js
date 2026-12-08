/*
  Cuánto de ESTE producto hay ya en el carrito.

  Un pedido de pirotecnia se arma en varias vueltas y el catálogo se recorre
  más de una vez; sin este dato, volver a un producto no dice si ya se
  agregó, y lo que queda es el mismo producto dos veces en el pedido.

  Devuelve los renglones además del total porque un producto puede estar en
  varios a la vez —dos displays y tres unidades, o dos colores distintos— y
  un número solo haría agregar de más o de menos.

  El archivo NO se llama yaEnCarrito.js, que sería el nombre obvio al lado
  de YaEnCarrito.jsx: Windows y macOS no distinguen mayúsculas en los
  nombres de archivo, así que `./yaEnCarrito` resolvía al JSX y el
  componente se importaba a sí mismo. React decía "Element type is invalid"
  y la pantalla del producto no se dibujaba.
*/

/**
 * @param {Array<{codigo: string, cantidad: number}>} cartList
 * @param {string} codigo
 * @returns {{total: number, renglones: Array}}
 */
export const enElCarrito = (cartList, codigo) => {
  const renglones = Array.isArray(cartList)
    ? cartList.filter((i) => i?.codigo === codigo)
    : [];

  // Una cantidad que no es un número no se suma: un NaN acá se propaga al
  // cartel y deja "Ya tenés NaN en el carrito" a la vista del cliente.
  const total = renglones.reduce(
    (acc, i) => acc + (Number.isFinite(i?.cantidad) ? i.cantidad : 0),
    0,
  );

  return { total, renglones };
};
