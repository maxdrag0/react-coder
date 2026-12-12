import { jsPDF } from "jspdf";
import { formatearTotal } from "@/utils/formatearPrecio";
import { etiquetaDeDescuento } from "./lineasPresupuesto";

/*
  El presupuesto como PDF, para mandarlo por WhatsApp.

  ESTE MODULO SE CARGA SOLO CUANDO SE LO PIDE. La librería pesa unos cien
  kilobytes, y el noventa y nueve por ciento de quien entra a la tienda es
  un cliente que nunca va a generar un presupuesto. Por eso quien lo usa lo
  importa con `import()` y no arriba de todo.

  Dibuja los mismos renglones que la hoja imprimible y el Excel: los tres
  consumen `lineasDePresupuesto`, así que los números no pueden divergir.
  Lo único propio de acá es dónde va cada cosa en la página.

  NO LLEVA EL COSTO NI EL MARGEN: es un papel que sale hacia afuera.
*/

const MARGEN = 18;
const ANCHO = 210; // A4 en milímetros.
const DERECHA = ANCHO - MARGEN;

// Las columnas, por donde empieza cada una. La última va alineada a la
// derecha porque es plata y se lee comparando las unidades.
const COL_PRECIO = 112;
const COL_CANTIDAD = 142;

const fechaDe = (iso) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime())
    ? new Date().toLocaleDateString("es-AR")
    : d.toLocaleDateString("es-AR");
};

/**
 * @param {object} pedido de quién es y qué número tiene
 * @param {object} resumen lo que devuelve lineasDePresupuesto
 * @returns {Blob} el PDF
 */
export const pdfDePresupuesto = (pedido, resumen) => {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = MARGEN;

  // --- Encabezado ---
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("PiroMAD", MARGEN, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  /*
    Un pedido ya confirmado no es un presupuesto: tiene su precio acordado,
    y llamarlo presupuesto invita a renegociarlo.
  */
  doc.text(
    pedido?.presupuesto === false ? "PEDIDO" : "PRESUPUESTO",
    DERECHA,
    y,
    { align: "right" },
  );

  y += 3;
  doc.setLineWidth(0.6);
  doc.line(MARGEN, y, DERECHA, y);

  // --- De quién es ---
  y += 8;
  doc.setFontSize(10);
  doc.text(`Número: ${pedido?.id ?? "—"}`, MARGEN, y);
  doc.text(`Fecha: ${fechaDe(pedido?.date)}`, COL_CANTIDAD, y);

  y += 5;
  doc.text(`Cliente: ${pedido?.buyer?.name || "—"}`, MARGEN, y);
  if (pedido?.buyer?.telefono) {
    doc.text(`Tel: ${pedido.buyer.telefono}`, COL_CANTIDAD, y);
  }

  // --- Encabezado de la tabla ---
  y += 10;
  doc.setFont("helvetica", "bold");
  doc.text("Producto", MARGEN, y);
  doc.text("Precio", COL_PRECIO, y);
  doc.text("Cant.", COL_CANTIDAD, y);
  doc.text("Total", DERECHA, y, { align: "right" });

  y += 2;
  doc.setLineWidth(0.3);
  doc.line(MARGEN, y, DERECHA, y);
  doc.setFont("helvetica", "normal");

  // --- Un renglón por producto ---
  for (const linea of resumen?.lineas ?? []) {
    y += 6;

    /*
      Hoja nueva antes de que el renglón se salga: cortarlo a la mitad
      deja un presupuesto que parece roto.
    */
    if (y > 265) {
      doc.addPage();
      y = MARGEN;
    }

    // El nombre se recorta: uno muy largo se montaría sobre la columna de
    // precio y quedarían dos números encimados.
    doc.text(String(linea.nombre).slice(0, 52), MARGEN, y);
    doc.text(linea.precio === null ? "a cotizar" : formatearTotal(linea.precio), COL_PRECIO, y);
    doc.text(String(linea.cantidad), COL_CANTIDAD, y);
    doc.text(
      linea.subtotal === null ? "—" : formatearTotal(linea.subtotal),
      DERECHA,
      y,
      { align: "right" },
    );
  }

  // --- Los totales ---
  y += 4;
  doc.setLineWidth(0.3);
  doc.line(MARGEN, y, DERECHA, y);

  /*
    El subtotal y el descuento SOLO si hay descuento: un total más bajo sin
    explicación obliga a la persona a rehacer la cuenta, y un "Descuento
    0%" es una pregunta que nadie hizo.
  */
  if (resumen?.hayDescuento) {
    y += 6;
    doc.text("Subtotal", COL_PRECIO, y);
    doc.text(formatearTotal(resumen.bruto), DERECHA, y, { align: "right" });

    y += 6;
    doc.text(etiquetaDeDescuento(resumen), COL_PRECIO, y);
    doc.text(`-${formatearTotal(resumen.cedido)}`, DERECHA, y, {
      align: "right",
    });
  }

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TOTAL", COL_PRECIO, y);
  doc.text(formatearTotal(resumen?.total ?? 0), DERECHA, y, { align: "right" });

  // --- Avisos y pie ---
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  if (resumen?.faltaCotizar) {
    y += 8;
    doc.text(
      "Falta el precio de algún producto: el total no está completo.",
      MARGEN,
      y,
    );
  }

  y += 12;
  doc.text(
    "Los precios pueden cambiar sin aviso. Este presupuesto no reserva stock.",
    MARGEN,
    y,
  );

  return doc.output("blob");
};
