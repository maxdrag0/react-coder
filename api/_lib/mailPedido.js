import { renglonDe } from "../../src/constants/renglon.js";
import { formatearTotal } from "../../src/utils/formatearPrecio.js";

/*
  EL AVISO QUE LE LLEGA A MAX CUANDO ENTRA UN PEDIDO.

  Hasta ahora un pedido entraba en silencio: habia que estar mirando el
  panel para enterarse. Este mail es para que no haga falta.

  VA DIRIGIDO A EL, no al cliente, y eso decide que lleva: lo que necesita
  para atenderlo —con quien es, como contactarlo, que pidio, adonde va— y
  un link directo a la pantalla de ese pedido, que es la mitad del valor:
  se abre desde el telefono y en un toque esta ahi.

  El costo NO entra igual que en los otros documentos: un mail se reenvia
  sin pensarlo.
*/

/*
  El nombre lo escribe una persona y el HTML lo armamos nosotros. Sin
  escapar, un nombre con `<` rompe el mail, o mete marcado que nadie puso.
*/
const escapar = (valor) =>
  String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const esPresupuesto = (pedido) => pedido?.presupuesto === true;

const nombreDe = (pedido) =>
  pedido?.buyer?.name || pedido?.buyer?.email || "alguien";

/** Lo que se lee en la notificacion del telefono, que es donde se decide
 *  si vale la pena abrirlo ahora. */
export const asuntoDeAviso = (pedido) => {
  const quien = nombreDe(pedido);

  // Un presupuesto no tiene total: un "$0" en el asunto se lee como
  // regalado.
  if (esPresupuesto(pedido)) return `Presupuesto pedido por ${quien}`;

  return `Pedido nuevo de ${quien} — ${formatearTotal(pedido?.total ?? 0)}`;
};

/**
 * @param {object} pedido el documento como quedo escrito
 * @param {string} sitio la base del sitio, para armar el link al panel
 * @returns {{html: string, texto: string}} las dos versiones: hay clientes
 *   de correo que no muestran HTML, y el texto plano tambien decide si el
 *   mail cae en spam
 */
export const cuerpoDeAviso = (pedido, sitio = "") => {
  const items = Array.isArray(pedido?.items) ? pedido.items : [];
  const productos = items.map((i) => renglonDe(i));

  const envio = [pedido?.envio?.direccion, pedido?.envio?.ciudad]
    .filter(Boolean)
    .join(", ");

  const total = esPresupuesto(pedido)
    ? "A cotizar"
    : formatearTotal(pedido?.total ?? 0);

  const enlace = `${sitio}/admin/pedido/${pedido?.id ?? ""}`;

  const datos = [
    ["Cliente", nombreDe(pedido)],
    ["Mail", pedido?.buyer?.email || "—"],
    ["Teléfono", pedido?.buyer?.telefono || "sin teléfono"],
    ["Envío", envio || "sin dirección"],
  ];

  const texto = [
    esPresupuesto(pedido)
      ? "Entró un presupuesto para cotizar."
      : "Entró un pedido nuevo.",
    "",
    ...datos.map(([k, v]) => `${k}: ${v}`),
    "",
    "Productos:",
    ...productos.map((p) => `  • ${p}`),
    "",
    `Total: ${total}`,
    "",
    `Gestionarlo: ${enlace}`,
  ].join("\n");

  const html = `
<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;margin:0 auto;color:#111">
  <h1 style="font-size:18px;margin:0 0 4px">
    ${esPresupuesto(pedido) ? "Presupuesto para cotizar" : "Pedido nuevo"}
  </h1>
  <p style="margin:0 0 20px;color:#555;font-size:13px">PiroMAD</p>

  <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px">
    ${datos
      .map(
        ([k, v]) => `<tr>
      <td style="padding:4px 12px 4px 0;color:#555;white-space:nowrap">${escapar(k)}</td>
      <td style="padding:4px 0"><strong>${escapar(v)}</strong></td>
    </tr>`,
      )
      .join("")}
  </table>

  <table style="width:100%;border-collapse:collapse;font-size:14px">
    <tbody>
      ${productos
        .map(
          (p) =>
            `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${escapar(p)}</td></tr>`,
        )
        .join("")}
    </tbody>
  </table>

  <p style="font-size:18px;font-weight:bold;margin:16px 0 24px">
    Total: ${escapar(total)}
  </p>

  <a href="${escapar(enlace)}"
     style="display:inline-block;padding:12px 20px;background:#111;color:#fff;
            text-decoration:none;border-radius:6px;font-weight:600">
    Gestionar el pedido
  </a>
</div>`.trim();

  return { html, texto };
};

/*
  Y EL MAIL QUE RECIBE EL CLIENTE.

  Es otro mail, no el mismo con otro destinatario: a Max le importa COMO
  atender el pedido, al cliente le importa si entro y que pasa ahora.

  Lo segundo es lo que mas vale. Esta tienda NO COBRA ONLINE —Max contacta
  despues para coordinar pago y envio— y eso hay que decirlo aca, o la
  persona se queda esperando una pantalla de pago que no existe, o cree
  que algo fallo.
*/

/** Solo el nombre de pila: "Hola Ana Perez" suena a formulario. */
const nombreDePila = (pedido) =>
  String(pedido?.buyer?.name ?? "").trim().split(/\s+/)[0] || "";

export const asuntoDeConfirmacion = (pedido) =>
  esPresupuesto(pedido)
    ? "Recibimos tu pedido de presupuesto — PiroMAD"
    : "Recibimos tu pedido — PiroMAD";

export const cuerpoDeConfirmacion = (pedido) => {
  const items = Array.isArray(pedido?.items) ? pedido.items : [];
  const productos = items.map((i) => renglonDe(i));

  const nombre = nombreDePila(pedido);
  const saludo = nombre ? `Hola ${nombre}!` : "Hola!";

  const presupuesto = esPresupuesto(pedido);

  /*
    Un presupuesto todavia no tiene precio y decirlo es la mitad del
    mensaje: sin eso, un total vacio se lee como un error.
  */
  const linaTotal = presupuesto
    ? "Te pasamos el precio apenas lo tengamos."
    : `Total: ${formatearTotal(pedido?.total ?? 0)}`;

  const queSigue = presupuesto
    ? "Te contactamos con el precio y, si te sirve, coordinamos la entrega. No se cobra nada ahora."
    : "Te contactamos para coordinar el pago y el envío. No se cobra nada ahora.";

  const texto = [
    saludo,
    "",
    presupuesto
      ? "Recibimos tu pedido de presupuesto. Esto es lo que nos pediste:"
      : "Recibimos tu pedido. Esto es lo que pediste:",
    "",
    ...productos.map((p) => `  • ${p}`),
    "",
    linaTotal,
    "",
    queSigue,
    "",
    "Gracias!",
    "PiroMAD",
  ].join("\n");

  const html = `
<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;margin:0 auto;color:#111">
  <p style="font-size:16px;margin:0 0 16px">${escapar(saludo)}</p>

  <p style="margin:0 0 16px">
    ${
      presupuesto
        ? "Recibimos tu pedido de presupuesto. Esto es lo que nos pediste:"
        : "Recibimos tu pedido. Esto es lo que pediste:"
    }
  </p>

  <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px">
    <tbody>
      ${productos
        .map(
          (p) =>
            `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${escapar(p)}</td></tr>`,
        )
        .join("")}
    </tbody>
  </table>

  <p style="font-size:17px;font-weight:bold;margin:0 0 20px">
    ${escapar(linaTotal)}
  </p>

  <p style="margin:0 0 24px;padding:12px 14px;background:#f5f5f5;border-radius:6px">
    ${escapar(queSigue)}
  </p>

  <p style="margin:0;color:#555;font-size:13px">Gracias!<br>PiroMAD</p>
</div>`.trim();

  return { html, texto };
};
