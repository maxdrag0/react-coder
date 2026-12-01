/*
  Dónde se guarda el carrito.

  UNA CLAVE POR CUENTA. Antes era una sola, "carrito", para todo el
  navegador: dos personas en la misma máquina —o la misma persona con dos
  cuentas— compartían el carrito. Iniciabas sesión con otra cuenta y veías
  los productos que había cargado la anterior.

  El carrito sin sesión también tiene la suya: alguien que arma un pedido y
  recién después inicia sesión no tiene por qué ver mezclado lo que cargó
  otro visitante de esa misma máquina.
*/

const PREFIJO = "carrito";

/*
  La clave vieja, compartida. No se adopta: adoptarla es el bug, porque el
  primero que inicia sesión se queda con lo que cargó cualquiera. Se borra,
  y de paso se va con los precios que tenía guardados de antes de separar
  los costos.
*/
const CLAVE_COMPARTIDA = PREFIJO;

/** @param {string|null} uid */
export const claveDeCuenta = (uid) => `${PREFIJO}:${uid || "anon"}`;

/*
  Lo guardado viene del navegador de alguien, que pudo editarlo, y del
  formato que tenía la app la última vez. Se valida renglón por renglón en
  vez de confiar: un carrito corrupto no puede dejar la tienda en blanco.
*/
const esRenglonValido = (r) =>
  r &&
  typeof r.clave === "string" &&
  typeof r.codigo !== "undefined" &&
  typeof r.precioElegido === "number" &&
  r.precioElegido > 0 &&
  typeof r.cantidad === "number" &&
  r.cantidad > 0;

export const leerGuardado = (uid) => {
  try {
    const crudo = localStorage.getItem(claveDeCuenta(uid));
    if (!crudo) return [];
    const datos = JSON.parse(crudo);
    if (!Array.isArray(datos)) return [];
    return datos.filter(esRenglonValido);
  } catch {
    // localStorage puede fallar en modo privado o con el almacenamiento
    // bloqueado. El carrito vacío es un estado válido; romper no.
    return [];
  }
};

export const escribirGuardado = (uid, lista) => {
  try {
    localStorage.setItem(claveDeCuenta(uid), JSON.stringify(lista));
  } catch {
    // Sin persistencia la tienda sigue andando; solo se pierde al refrescar.
  }
};

export const borrarCompartido = () => {
  try {
    localStorage.removeItem(CLAVE_COMPARTIDA);
  } catch {
    // Nada que hacer: si no se puede borrar, tampoco se lee.
  }
};
