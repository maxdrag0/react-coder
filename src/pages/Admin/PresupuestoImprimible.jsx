import { formatearPrecio } from "@/utils/formatearPrecio";
import { hayDescuento } from "@/constants/descuento";
import {
  lineasDePresupuesto,
  etiquetaDeDescuento,
} from "./lineasPresupuesto";
import "./PresupuestoImprimible.css";

/*
  EL PRESUPUESTO PARA MANDAR, como documento.

  El Excel sirve para que el cliente revise renglón por renglón; esto es lo
  que se imprime o se guarda como PDF desde el navegador, con Ctrl+P: una
  hoja con la marca, los productos y el total.

  Para MANDARLO por WhatsApp está `pdfPresupuesto`, que arma el archivo de
  verdad. Los dos dibujan lo mismo porque los dos toman los renglones de
  `lineasDePresupuesto`; lo único propio de cada uno es el layout.

  NO LLEVA EL COSTO NI EL PORCENTAJE DE MARGEN. Es lo mismo que cuida el
  Excel, por la misma razón: es el único papel que sale del panel hacia
  afuera.

  En pantalla no se ve: existe solo para imprimirse. El CSS lo esconde y lo
  muestra únicamente al imprimir, y de paso esconde todo lo demás.
*/

const fechaDe = (iso) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime())
    ? new Date().toLocaleDateString("es-AR")
    : d.toLocaleDateString("es-AR");
};

const PresupuestoImprimible = ({
  pedido,
  items = [],
  descuento = 0,
  tope = 0,
}) => {
  /*
    Los renglones y los totales salen del mismo módulo que usan el Excel y
    el PDF: los tres documentos tienen que decir exactamente lo mismo, y
    con la cuenta repetida alcanzaba con tocar uno para que el cliente
    recibiera dos totales distintos del mismo pedido.
  */
  const resumen = lineasDePresupuesto(items, descuento, tope);
  const { lineas, bruto, total, faltaCotizar } = resumen;
  const pct = resumen.descuento;

  return (
    <section className="presupuesto-print" aria-hidden="true">
      <header>
        <h1>PiroMAD</h1>
        {/* Un pedido ya confirmado no es un presupuesto: tiene su precio
            acordado, y llamarlo presupuesto invita a renegociarlo. */}
        <p>{pedido?.presupuesto === false ? "Pedido" : "Presupuesto"}</p>
      </header>

      <dl className="presupuesto-print-datos">
        <div>
          <dt>Número</dt>
          <dd>{pedido?.id}</dd>
        </div>
        <div>
          <dt>Fecha</dt>
          <dd>{fechaDe(pedido?.date)}</dd>
        </div>
        <div>
          <dt>Cliente</dt>
          <dd>{pedido?.buyer?.name || "—"}</dd>
        </div>
        {pedido?.buyer?.telefono && (
          <div>
            <dt>Teléfono</dt>
            <dd>{pedido.buyer.telefono}</dd>
          </div>
        )}
      </dl>

      <table>
        <thead>
          <tr>
            <th>Producto</th>
            <th>Precio</th>
            <th>Cantidad</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {lineas.map(({ nombre, precio, cantidad, subtotal }, i) => (
            <tr key={i}>
              <td>{nombre}</td>
              <td>{formatearPrecio(precio) ?? "a cotizar"}</td>
              <td>{cantidad}</td>
              <td>{formatearPrecio(subtotal) ?? "—"}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {/* El subtotal y el descuento SOLO si hay descuento: un total más
              bajo sin explicación obliga a rehacer la cuenta, y un
              "Descuento 0%" es una pregunta que nadie hizo. */}
          {hayDescuento(pct) && (
            <>
              <tr>
                <th colSpan={3}>Subtotal</th>
                <td>{formatearPrecio(bruto)}</td>
              </tr>
              <tr>
                <th colSpan={3}>{etiquetaDeDescuento(resumen)}</th>
                <td>-{formatearPrecio(bruto - total)}</td>
              </tr>
            </>
          )}
          <tr className="presupuesto-print-total">
            <th colSpan={3}>TOTAL</th>
            <td>{formatearPrecio(total)}</td>
          </tr>
        </tfoot>
      </table>

      {faltaCotizar && (
        <p className="presupuesto-print-aviso">
          Hay productos sin cotizar: el total no está completo.
        </p>
      )}

      <footer>
        <p>
          Los precios pueden cambiar sin aviso. Este presupuesto no reserva
          stock.
        </p>
      </footer>
    </section>
  );
};

export default PresupuestoImprimible;
