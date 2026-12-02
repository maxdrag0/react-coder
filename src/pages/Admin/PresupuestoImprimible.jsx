import { formatearPrecio } from "@/utils/formatearPrecio";
import { nombreDeItem } from "@/constants/renglon";
import { UNIDADES } from "@/constants/unidades";
import { descuentoValido, hayDescuento, aplicarDescuento } from "@/constants/descuento";
import "./PresupuestoImprimible.css";

/*
  EL PRESUPUESTO PARA MANDAR, como documento.

  El Excel sirve para que el cliente revise renglón por renglón; esto es lo
  que se manda por WhatsApp o por mail: una hoja con la marca, los
  productos, el total y nada más. El navegador lo convierte en PDF con
  Ctrl+P → "Guardar como PDF", así que no hace falta ninguna librería
  —cien kilobytes menos en la tienda— y el resultado se ve igual en todos
  lados.

  NO LLEVA EL COSTO NI EL PORCENTAJE DE MARGEN. Es lo mismo que cuida el
  Excel, por la misma razón: es el único papel que sale del panel hacia
  afuera.

  En pantalla no se ve: existe solo para imprimirse. El CSS lo esconde y lo
  muestra únicamente al imprimir, y de paso esconde todo lo demás.
*/

const nombreCompleto = (item) => {
  const unidad =
    UNIDADES.find((u) => u.clave === item?.unidad)?.etiqueta ?? null;
  const extras = [item?.modeloEtiqueta, unidad].filter(Boolean);
  const detalle = extras.length > 0 ? ` (${extras.join(", ")})` : "";
  return `${nombreDeItem(item)}${detalle}`;
};

const fechaDe = (iso) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime())
    ? new Date().toLocaleDateString("es-AR")
    : d.toLocaleDateString("es-AR");
};

const PresupuestoImprimible = ({ pedido, items = [], descuento = 0 }) => {
  const pct = descuentoValido(descuento);

  let bruto = 0;
  let faltaCotizar = false;

  const renglones = items.map((item) => {
    const precio =
      typeof item?.precioUnidad === "number" ? item.precioUnidad : null;
    const cantidad = Number(item?.cantidad) || 0;
    if (precio === null) faltaCotizar = true;
    else bruto += precio * cantidad;

    return { item, precio, cantidad, subtotal: precio === null ? null : precio * cantidad };
  });

  const total = aplicarDescuento(bruto, pct) ?? bruto;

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
          {renglones.map(({ item, precio, cantidad, subtotal }, i) => (
            <tr key={i}>
              <td>{nombreCompleto(item)}</td>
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
                <th colSpan={3}>Descuento {pct}%</th>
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
