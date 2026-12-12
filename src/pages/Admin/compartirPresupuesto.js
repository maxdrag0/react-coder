import { formatearTotal } from "@/utils/formatearPrecio";
import { linkDeWhatsapp } from "@/utils/mensajeWhatsapp";
import { nombreDePresupuesto } from "./exportarPresupuesto";
import { etiquetaDeDescuento } from "./lineasPresupuesto";

/*
  MANDAR EL PRESUPUESTO POR WHATSAPP.

  UN LINK DE WHATSAPP SOLO LLEVA TEXTO. No hay forma de adjuntarle un
  archivo desde el navegador: es un límite de WhatsApp, no algo que se
  pueda programar alrededor.

  Lo que sí existe es el menú de compartir del sistema. En el celular,
  `navigator.share` con un archivo abre WhatsApp con el PDF YA ADJUNTO, que
  es exactamente lo que hace falta. En la computadora casi nunca está
  disponible, así que ahí se baja el PDF y se abre el chat con el texto
  para adjuntarlo a mano: dos pasos, pero el mismo resultado.

  EL TEXTO VA SIEMPRE, con o sin PDF: es lo que la persona lee en la
  notificación, y un adjunto sin una palabra se parece a un spam.
*/

/** El PDF se arma recién cuando se lo pide: la librería pesa. */
const generarPdf = async (pedido, resumen) => {
  const { pdfDePresupuesto } = await import("./pdfPresupuesto");
  return pdfDePresupuesto(pedido, resumen);
};

/**
 * El mensaje que acompaña al presupuesto.
 *
 * Lleva los productos y el total, no el detalle completo: el detalle está
 * en el PDF, y un WhatsApp de treinta renglones no se lee.
 */
export const mensajeDePresupuesto = (pedido, resumen) => {
  const nombre = pedido?.buyer?.name?.split(" ")[0] ?? "";
  const saludo = nombre ? `Hola ${nombre}!` : "Hola!";

  const productos = (resumen?.lineas ?? [])
    .map((l) => `• ${l.cantidad}x ${l.nombre}`)
    .join("\n");

  const partes = [
    `${saludo} Te paso el presupuesto:`,
    productos || "(sin productos)",
  ];

  if (resumen?.hayDescuento) {
    partes.push(
      `Subtotal: ${formatearTotal(resumen.bruto)}`,
      `${etiquetaDeDescuento(resumen)}: -${formatearTotal(resumen.cedido)}`,
    );
  }

  partes.push(`*Total: ${formatearTotal(resumen?.total ?? 0)}*`);

  /*
    Si falta cotizar un renglón se dice. Mandar un total que deja uno
    afuera en silencio es cotizar de menos, y lo descubre el cliente.
  */
  if (resumen?.faltaCotizar) {
    partes.push("(Falta el precio de algún producto, te lo confirmo.)");
  }

  partes.push("Los precios pueden cambiar. Cualquier duda, avisame.");

  return partes.join("\n\n");
};

/**
 * Si este navegador puede mandar un archivo por el menú de compartir.
 *
 * Safari tira cuando se le pregunta por un tipo que no acepta, así que la
 * pregunta va envuelta: si explota, se cae al camino de siempre en vez de
 * quedarse sin botón.
 */
export const puedeCompartirArchivos = () => {
  const nav = globalThis.navigator;
  if (!nav?.share || typeof nav.canShare !== "function") return false;

  try {
    const prueba = new File(["x"], "p.pdf", { type: "application/pdf" });
    return nav.canShare({ files: [prueba] }) === true;
  } catch {
    return false;
  }
};

const bajar = (blob, nombre) => {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
};

/**
 * Manda el presupuesto. Devuelve cómo terminó, para que la pantalla lo
 * cuente: los dos caminos dejan a la persona en lugares distintos.
 *
 * @returns {Promise<"compartido"|"descargado"|"cancelado">}
 */
export const compartirPresupuesto = async (pedido, resumen) => {
  const texto = mensajeDePresupuesto(pedido, resumen);
  const nombre = nombreDePresupuesto(pedido).replace(/\.csv$/, ".pdf");
  const blob = await generarPdf(pedido, resumen);

  if (puedeCompartirArchivos()) {
    const archivo = new File([blob], nombre, { type: "application/pdf" });
    try {
      await navigator.share({ files: [archivo], text: texto });
      return "compartido";
    } catch (error) {
      // Cerrar el menú de compartir tira AbortError: no es un fallo, es
      // alguien que se arrepintió, y no tiene que terminar en una descarga.
      if (error?.name === "AbortError") return "cancelado";
      console.error("No se pudo compartir, se baja el archivo:", error);
    }
  }

  /*
    En la computadora: se baja el PDF y se abre el chat con el texto. Son
    dos pasos —arrastrar el archivo al chat— porque el navegador no puede
    adjuntarlo solo.
  */
  bajar(blob, nombre);

  const link = linkDeWhatsapp(pedido?.buyer?.telefono, texto);
  if (link) window.open(link, "_blank", "noopener");

  return "descargado";
};
