import { conRecargo, margenValidoParaPublicar } from "@/constants/recargo";

/*
  El panel trabaja con COSTOS; la tienda publica PRECIOS DE VENTA.

  Max carga lo que le sale el producto —el precio de lista del proveedor— y
  aparte un porcentaje. Lo que el cliente paga es la cuenta de esos dos, y
  esa cuenta ahora se hace AL GUARDAR y no en el navegador de cada visitante:
  si el navegador pudiera calcularla, podria despejarla al reves y quedarse
  con el costo.

  Este modulo es la traduccion entre los dos mundos, en un solo lugar.
*/

/**
 * El producto como lo tiene que ver el panel: con los precios de COSTO.
 *
 * Toma el producto publicado —que tiene el precio de venta— y le pone
 * encima los precios guardados en `costos`. Asi la tabla, el modal y el CSV
 * siguen leyendo un producto con la forma de siempre, sin saber que los
 * precios vienen de otra coleccion.
 *
 * Sin costo guardado devuelve el producto tal cual: es un producto que
 * todavia no paso por el panel nuevo, y mostrar su precio de venta es mejor
 * que mostrarlo sin precio.
 */
export const conCosto = (producto, costos) => {
  const costo = costos?.get?.(producto?.codigo);
  if (!costo) return producto;

  return {
    ...producto,
    presentaciones: costo.presentaciones ?? null,
    ...(Array.isArray(costo.modelos) ? { modelos: costo.modelos } : {}),
  };
};

/** Lo mismo para una lista. */
export const conCostos = (productos = [], costos) =>
  productos.map((p) => conCosto(p, costos));

/**
 * Las dos caras de un producto al guardarlo: lo que se publica y lo que
 * queda guardado como costo.
 *
 * @param {object} datos el producto como lo dejo el formulario, con los
 *   precios de COSTO adentro
 * @param {number} margen el porcentaje que se le carga al cliente
 * @returns {{publico: object, costo: {presentaciones, modelos}}}
 */
export const paraGuardar = (datos, margen) => {
  /*
    SIN MARGEN NO SE PUBLICA NADA.

    Esta funcion es por donde pasan TODOS los caminos que escriben un
    precio publico: guardar un producto desde el modal, crear uno nuevo,
    aplicar la lista del proveedor. Por eso la guarda va aca y no en cada
    uno: siempre hay un camino mas, y el que se olvide publica el costo
    del negocio sin que nadie se entere.

    Tira en vez de devolver el costo a proposito. La diferencia es entre
    un producto que no se guarda —y la pantalla lo dice— y un producto
    publicado al costo que nadie mira hasta que alguien compra.
  */
  if (!margenValidoParaPublicar(margen)) {
    const error = new Error(
      "No se pudo leer el margen, así que no se guardó nada: con margen cero el precio saldría al costo. Revisá la pestaña Precios.",
    );
    // Con codigo propio: quien lo atrapa sabe que este mensaje esta escrito
    // para una persona, y no es el texto en ingles de un error de red.
    error.code = "sin-margen";
    throw error;
  }

  const publico = conRecargo(datos, margen);

  return {
    publico,
    costo: {
      presentaciones: datos?.presentaciones ?? null,
      modelos: Array.isArray(datos?.modelos) ? datos.modelos : null,
    },
  };
};
