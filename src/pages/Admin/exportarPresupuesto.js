import {
  lineasDePresupuesto,
  etiquetaDeDescuento,
} from "./lineasPresupuesto";

/*
  El presupuesto para mandarle al cliente.

  ES EL ÚNICO ARCHIVO QUE SALE DE ACÁ HACIA AFUERA. Todo lo demás que
  exporta el panel lo lee Max; esto se lo manda a una persona. Así que lleva
  el precio de página y NADA más: ni el costo, ni el porcentaje. Las
  columnas se eligen una por una en vez de volcar el renglón, que trae
  campos de más porque viene del pedido.

  Una fila por producto —es lo que la persona quiere revisar— y el total
  abajo, que es lo primero que va a mirar.

  Mismo formato que el resto de las exportaciones, por las mismas razones:
  separador punto y coma, que es el que Excel en español usa como separador
  de listas; BOM al principio, o "Córdoba" se abre como "CÃ³rdoba"; y los
  números pelados, sin símbolo ni separador de miles, porque con "$ 14.000"
  Excel los lee como texto y la columna no suma.
*/

const SEPARADOR = ";";
const COLUMNAS = ["Producto", "Precio", "Cantidad", "Total"];

// U+FEFF por código y no como caracter: un BOM literal en el fuente es
// invisible al leer el archivo y lo marca el linter.
const BOM = String.fromCharCode(0xfeff);

const celda = (valor) => {
  if (valor === null || valor === undefined) return "";
  const texto = String(valor);
  if (!/[;"\n\r]/.test(texto)) return texto;
  return `"${texto.replace(/"/g, '""')}"`;
};

const fila = (valores) => valores.map(celda).join(SEPARADOR);

const fechaDe = (iso) => {
  const fecha = new Date(iso ?? "");
  return Number.isNaN(fecha.getTime()) ? "" : fecha.toLocaleDateString("es-AR");
};

/**
 * @param {object} pedido para el encabezado: de quién es y de cuándo
 * @param {Array} items los renglones COMO ESTÁN EN PANTALLA, para que el
 *   archivo coincida con lo que se está mirando
 * @returns {string} el CSV
 */
export const aCsvPresupuesto = (pedido, items = []) => {
  /*
    Los renglones y los totales los arma `lineasDePresupuesto`, que es el
    mismo módulo que usan la hoja imprimible y el PDF. Con la cuenta
    repetida en cada formato, alcanzaba con tocar uno para que el cliente
    recibiera dos totales distintos del mismo pedido.
  */
  const resumen = lineasDePresupuesto(items, pedido?.descuento);

  const filas = resumen.lineas.map((l) =>
    fila([
      l.nombre,
      l.precio === null ? "" : l.precio,
      l.cantidad,
      l.subtotal === null ? "" : l.subtotal,
    ]),
  );

  const encabezado = [
    fila([pedido?.presupuesto === false ? "Pedido" : "Presupuesto", pedido?.id]),
    fila(["Fecha", fechaDe(pedido?.date)]),
    fila(["Cliente", pedido?.buyer?.name ?? ""]),
    "",
  ];

  /*
    EL DESCUENTO, SI HAY.

    Tres renglones al pie —subtotal, descuento, total— porque un total más
    bajo sin explicación obliga a la persona a rehacer la cuenta para
    entender qué pasó.

    Si no hay, no se menciona: un "Descuento: 0%" al pie de un presupuesto
    es una pregunta que nadie hizo.
  */
  const cierre = [];

  if (resumen.hayDescuento) {
    cierre.push(
      fila(["Subtotal", "", "", resumen.bruto]),
      // El monto cedido y no solo el porcentaje: es el número que la
      // persona quiere ver.
      fila([etiquetaDeDescuento(resumen), "", "", -resumen.cedido]),
      fila(["TOTAL", "", "", resumen.total]),
    );
  } else {
    cierre.push(fila(["TOTAL", "", "", resumen.total]));
  }

  /*
    Un total que deja renglones afuera en silencio cotiza de menos. Si falta
    un precio, el archivo lo dice: quien lo lea tiene que saber que no está
    completo.
  */
  if (resumen.faltaCotizar) {
    cierre.push(
      fila(["", "", "", ""]),
      fila(["Falta cotizar algún producto: el total no está completo."]),
    );
  }

  return `${BOM}${[...encabezado, COLUMNAS.join(SEPARADOR), ...filas, ...cierre].join("\n")}\n`;
};

/**
 * El nombre del archivo lleva el número de pedido: con tres presupuestos en
 * Descargas, "presupuesto.csv" no distingue uno de otro.
 */
export const nombreDePresupuesto = (pedido, fecha = new Date()) => {
  const dia = [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("-");

  // Un id puede traer barras o espacios —"2302/MI"— y eso no es un nombre
  // de archivo válido.
  const id = String(pedido?.id ?? "sin-id").replace(/[^A-Za-z0-9_-]+/g, "-");

  return `presupuesto-${id}-${dia}.csv`;
};

/** Dispara la descarga. Separado para que la lógica se pruebe sin DOM. */
export const descargarPresupuesto = (pedido, items) => {
  const blob = new Blob([aCsvPresupuesto(pedido, items)], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");

  enlace.href = url;
  enlace.download = nombreDePresupuesto(pedido);
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);

  // Sin esto el blob queda en memoria hasta recargar la página.
  URL.revokeObjectURL(url);
};
