import {
  asuntoDeAviso,
  cuerpoDeAviso,
  asuntoDeConfirmacion,
  cuerpoDeConfirmacion,
} from "./mailPedido.js";

/*
  Manda el aviso de pedido nuevo, por Resend.

  DOS REGLAS, y las dos son sobre lo que NO puede pasar:

  1. UN FALLO DEL MAIL NO VOLTEA EL PEDIDO. Cuando esto corre, el pedido
     ya esta escrito y el cliente ya vio que salio. Tirar un error porque
     no se pudo avisar le haria creer que no se mando, y lo volveria a
     mandar. Todo lo que falle termina en los logs de Vercel y nada mas.

  2. SIN CONFIGURAR NO MANDA NADA Y NO ROMPE. En local y en los deploys de
     prueba no hay API key: ahi el pedido tiene que entrar igual.

  Se usa fetch directo y no el SDK de Resend: es un POST con un JSON, y
  una dependencia mas en una funcion serverless es tiempo de arranque en
  cada pedido.
*/

const API = "https://api.resend.com/emails";

// Cualquier buzon del dominio verificado sirve; nadie responde a este
// —para eso esta el Reply-To, que apunta al cliente—.
const REMITENTE = "PiroMAD <pedidos@piromad.com>";

/** Un POST a Resend. Devuelve si salio, sin tirar nunca. */
const mandar = async (clave, cuerpo, queEs) => {
  try {
    const respuesta = await fetch(API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: REMITENTE, ...cuerpo }),
    });

    if (respuesta.ok) return true;

    // El detalle importa: casi siempre es el dominio sin verificar o la
    // clave vencida, y sin el cuerpo de la respuesta no se sabe cual.
    const detalle = await respuesta.text().catch(() => "");
    console.error(
      `Resend rechazó ${queEs} (${respuesta.status}):`,
      detalle.slice(0, 300),
    );
    return false;
  } catch (error) {
    console.error(`No se pudo enviar ${queEs}:`, error);
    return false;
  }
};

/**
 * Manda los DOS mails de un pedido: el aviso a Max y la confirmacion al
 * cliente.
 *
 * Van por separado y no se esperan entre si: que el cliente no reciba su
 * confirmacion no puede dejar a Max sin enterarse del pedido, ni al reves.
 */
export const avisarPedido = async (pedido) => {
  const clave = process.env.RESEND_API_KEY;
  const destino = process.env.MAIL_AVISOS;
  const sitio = process.env.SITIO_URL || "https://www.piromad.com";

  if (!clave) {
    console.warn("Mails del pedido no enviados: falta RESEND_API_KEY.");
    return;
  }

  const mailCliente = pedido?.buyer?.email;
  const tareas = [];

  // 1. El aviso para Max.
  if (destino) {
    const { html, texto } = cuerpoDeAviso(pedido, sitio);
    tareas.push(
      mandar(
        clave,
        {
          to: [destino],
          subject: asuntoDeAviso(pedido),
          html,
          text: texto,
          /*
            El Reply-To es el CLIENTE. Es lo que convierte el aviso en una
            herramienta: se contesta el mail y la respuesta le llega a la
            persona que hizo el pedido, sin copiar la direccion a mano.
          */
          ...(mailCliente ? { reply_to: mailCliente } : {}),
        },
        "el aviso del pedido",
      ),
    );
  } else {
    console.warn("Aviso a la tienda no enviado: falta MAIL_AVISOS.");
  }

  // 2. La confirmacion para el cliente.
  if (mailCliente) {
    const { html, texto } = cuerpoDeConfirmacion(pedido);
    tareas.push(
      mandar(
        clave,
        {
          to: [mailCliente],
          subject: asuntoDeConfirmacion(pedido),
          html,
          text: texto,
          /*
            Y aca al reves: si el cliente contesta su confirmacion, la
            respuesta tiene que llegarle a Max y no a un buzon que nadie
            lee.
          */
          ...(destino ? { reply_to: destino } : {}),
        },
        "la confirmación al cliente",
      ),
    );
  }

  await Promise.all(tareas);
};
