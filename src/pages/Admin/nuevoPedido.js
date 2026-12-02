/*
  El pedido cargado a mano desde el panel.

  La mitad de las ventas entra por fuera de la página: alguien escribe por
  WhatsApp, pide cinco cosas y no armó ningún carrito. Hasta ahora eso no
  tenía dónde vivir, así que no quedaba registrado en ningún lado.

  Nace VACÍO y como presupuesto: los renglones y los precios los pone Max en
  la pantalla de gestionar, que ya existe y es la misma para los dos tipos de
  pedido. Lo que arma este módulo es nada más el documento inicial.
*/

const texto = (valor) => String(valor ?? "").trim();

const dia = (fecha) =>
  [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("");

/**
 * El id del documento: `MAN-20261202-a1b2c3`.
 *
 * Con prefijo porque Max lee estos ids en la tabla y tiene que poder
 * distinguir de un vistazo el que cargó él. Con la fecha para que los del
 * mismo día queden juntos al ordenar. Y con una cola al azar porque el id es
 * el nombre del documento: dos iguales serían el segundo pedido escribiendo
 * encima del primero, sin aviso.
 *
 * Solo letras, números y guiones: una barra partiría la ruta del documento
 * en dos segmentos y la escritura tiraría.
 */
export const idDePedidoManual = (fecha = new Date(), azar = null) => {
  const cola = azar ?? Math.random().toString(36).slice(2, 8);
  return `MAN-${dia(fecha)}-${String(cola).replace(/[^A-Za-z0-9]/g, "")}`;
};

/**
 * El documento inicial de un pedido a mano.
 *
 * @param {object} contacto una cuenta o una ficha, como las arma `contactos.js`
 * @param {Date} fecha cuándo se carga
 */
export const pedidoDeContacto = (contacto, fecha = new Date()) => {
  if (!contacto) {
    throw new Error("Hace falta un cliente para armar el pedido.");
  }

  return {
    buyer: {
      /*
        Una cuenta guarda su uid: las reglas dejan leer un pedido a quien
        coincide, así que esa persona lo ve en "Mis pedidos" como cualquier
        otro.

        Una ficha no tiene cuenta, y el uid va en NULL y no ausente: las
        reglas comparan `resource.data.buyer.uid`, y un campo que no existe
        es un error de evaluación. Con null no coincide con nadie.
      */
      uid: contacto.uid ?? null,
      clienteId: contacto.clienteId ?? null,
      name: texto(contacto.nombre),
      email: texto(contacto.email),
      telefono: texto(contacto.telefono),
    },

    items: [],
    // Todavía no hay nada que sumar. La pantalla de gestionar lo completa.
    total: null,
    /*
      Entra como presupuesto porque no tiene precios: la tabla lo muestra
      como tal y lo cotiza con los precios de hoy, igual que uno que entró
      con la tienda en modo presupuesto.
    */
    presupuesto: true,
    /*
      Y marcado como cargado a mano: un pedido que nadie confirmó desde la
      web tiene que poder distinguirse del que armó un cliente con su
      carrito.
    */
    manual: true,

    /*
      El envío va DENTRO del pedido y no se deduce del contacto: si esa
      persona se muda, los pedidos viejos tienen que seguir diciendo adónde
      se mandaron.
    */
    envio: {
      direccion: texto(contacto.direccion),
      ciudad: texto(contacto.ciudad),
    },

    date: fecha.toISOString(),
    estado: "nuevo",
  };
};
