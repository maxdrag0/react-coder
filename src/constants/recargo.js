/*
  El recargo: un solo porcentaje sobre todos los costos.

  El costo vive en la colección `costos` y el porcentaje en `config/margen`,
  los dos de lectura solo para el admin. Lo que se guarda en `products` —el
  catálogo público— es la cuenta de esos dos, o sea el precio final.

  DÓNDE SE APLICA: SOLO EN EL PANEL, al guardar. En
  `src/pages/Admin/conCosto.js` cuando se guarda un producto, y en
  `RecargoEditor` cuando se cambia el porcentaje y se republican todos los
  precios.

  NO se aplica en la tienda ni en el servidor, y eso es el punto: si el
  navegador del cliente hiciera esta cuenta, el porcentaje tendría que
  viajar hasta ahí, y con el precio final a la vista eso revela el costo
  —es una división—. Hay un test, recargoCableado, que falla si alguien lo
  vuelve a conectar del otro lado.

  Y el servidor cotiza leyendo el precio publicado tal cual. Si le sumara un
  margen cobraría distinto de lo que la tienda muestra, y todos los pedidos
  volverían con "tu carrito está desactualizado".
*/

/** Mostrar el precio de lista tal cual. Es el valor seguro ante cualquier duda. */
export const SIN_RECARGO = 0;

/**
 * Si este margen sirve para PUBLICAR un precio.
 *
 * CERO NO SIRVE. Publicar con cero es publicar el costo del negocio como
 * precio de venta, y eso ya pasó dos veces por dos caminos distintos: un
 * panel viejo guardando contra la base migrada, y la subida de lista sin
 * recibir el margen. Las dos veces el catálogo entero quedó con los
 * costos a la vista, sin un error ni un cartel, y se descubrió leyendo la
 * base.
 *
 * Cero llega de dos lados —quien llama se olvidó de pasarlo, o la lectura
 * de `config/margen` falló— y los dos terminan igual de mal, así que no
 * se distingue: con cero no se publica.
 *
 * Es distinto de `recargoValido`, que normaliza para MOSTRAR: ahí cero es
 * una respuesta aceptable. Acá es un freno.
 */
export const margenValidoParaPublicar = (margen) =>
  typeof margen === "number" && Number.isFinite(margen) && margen > 0;

/*
  Un cero de más al tipear no tiene que multiplicar el catálogo por cien.
  1000% es absurdo y a la vez bien lejos de cualquier margen real.
*/
const TECHO = 1000;

/**
 * Normaliza lo que venga de la base o del formulario.
 *
 * Cae en cero ante cualquier cosa rara: cero muestra el precio de lista, que
 * es un error visible y barato. Un recargo inventado cobra de más sin que
 * nadie se entere.
 */
export const recargoValido = (valor) => {
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return SIN_RECARGO;
  return Math.min(n, TECHO);
};

/*
  Para arriba y al múltiplo de cien. Es la misma cuenta que la planilla del
  dueño: =MULTIPLO.SUPERIOR(precio * factor; 100).

  Un 35% sobre $1.310 da $1.768,50. Redondear para abajo sería regalar plata
  en cada venta, y a los diez pesos deja precios como $1.770, que en una
  lista de pirotecnia se leen como un error de carga.
*/
const MULTIPLO = 100;

const redondear = (n) => Math.ceil(n / MULTIPLO) * MULTIPLO;

/**
 * Un precio con el recargo puesto, o null si no había precio.
 *
 * @returns {number|null}
 */
export const precioConRecargo = (precio, recargo) => {
  const base = Number(precio);
  if (!Number.isFinite(base) || base <= 0) return null;

  const pct = recargoValido(recargo);
  if (pct === SIN_RECARGO) return base;

  return redondear(base * (1 + pct / 100));
};

/*
  Las claves que no se venden viajan en null y no se omiten: Firestore hace
  merge profundo de los mapas, así que una clave ausente resucitaría la que
  estaba guardada.
*/
const mapaConRecargo = (presentaciones, recargo) => {
  if (!presentaciones || typeof presentaciones !== "object")
    return presentaciones;

  const salida = {};
  for (const [clave, valor] of Object.entries(presentaciones)) {
    if (!valor || typeof valor !== "object") {
      salida[clave] = valor;
      continue;
    }
    const precio = precioConRecargo(valor.precio, recargo);
    salida[clave] = precio === null ? null : { ...valor, precio };
  }
  return salida;
};

/**
 * El producto como lo tiene que ver el cliente.
 *
 * Devuelve una copia: el panel lee del mismo lugar y mutar acá le cambiaría
 * los precios al formulario de edición.
 */
export const conRecargo = (producto, recargo) => {
  if (!producto) return producto;

  const pct = recargoValido(recargo);
  if (pct === SIN_RECARGO) return producto;

  const salida = { ...producto };

  if (producto.presentaciones) {
    salida.presentaciones = mapaConRecargo(producto.presentaciones, pct);
  }

  if (Array.isArray(producto.modelos)) {
    salida.modelos = producto.modelos.map((m) => ({
      ...m,
      presentaciones: mapaConRecargo(m?.presentaciones, pct),
    }));
  }

  return salida;
};
