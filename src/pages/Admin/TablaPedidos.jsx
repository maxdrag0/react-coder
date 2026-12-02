import { Link } from "react-router-dom";
import { MessageCircle, SlidersHorizontal, Ban, Trash2 } from "lucide-react";
import { formatearPrecio } from "../../utils/formatearPrecio";
import { linkDeWhatsapp, mensajeDePedido } from "../../utils/mensajeWhatsapp";
import {
  estadoDePedido,
  etiquetaDePedido,
  CANCELADO,
} from "../../constants/estadoPedido";
import { renglonDe } from "../../constants/renglon";
import { esPresupuesto, precioCotizado, estimadoDeHoy } from "./presupuesto";

/*
  Una fila de la tabla es para MIRAR.

  Antes traia un select de estado y un textarea de nota: dos controles por
  pedido que en celular convertian cada tarjeta en un formulario, y que
  partian el trabajo en dos lugares. Ahora el estado se lee de un vistazo,
  la nota se ve, y lo que hay que hacer se hace en Gestionar.
*/
const FilaPedido = ({ pedido, productos, onCancelar, onEliminar }) => {
  const estado = estadoDePedido(pedido);

  /*
    Un presupuesto entro SIN precios, asi que se cotiza con los de hoy: el
    flujo real es actualizar la lista del proveedor y recien despues
    contactar. Un pedido normal, en cambio, conserva el suyo: recalcularlo
    cambiaria lo que ya se acordo con el cliente.
  */
  const aCotizar = esPresupuesto(pedido);
  const estimado = aCotizar ? estimadoDeHoy(pedido, productos ?? []) : null;
  const telefono = pedido.buyer?.telefono;
  /*
    El chat abre con el mensaje del pedido ya escrito: escribir "hola, te
    escribo por tu pedido de..." una vez por pedido es trabajo que la página
    puede hacer sola, y de paso evita mandarle a una persona el pedido de
    otra. Va como texto sugerido: WhatsApp lo deja en el campo y quien
    atiende decide si lo manda así.
  */
  const whatsapp = linkDeWhatsapp(telefono, mensajeDePedido(pedido));

  // Adonde se manda. Va en la fila y no escondido en un detalle: es el dato
  // que hace falta para despachar, al lado del telefono con el que se avisa.
  const envio = [pedido.envio?.direccion, pedido.envio?.ciudad]
    .filter(Boolean)
    .join(", ");

  return (
    <tr className={`admin-pedido-${estado}`}>
      <td data-etiqueta="N° de orden">
        <code className="admin-orden-id">{pedido.id}</code>
      </td>

      <td data-etiqueta="Fecha">
        {new Date(pedido.date).toLocaleString("es-AR")}
      </td>

      <td data-etiqueta="Cliente">
        <div className="admin-cliente">
          <strong>{pedido.buyer?.name || "—"}</strong>
          <span>{pedido.buyer?.email || "—"}</span>
          {telefono ? (
            whatsapp ? (
              <a
                className="admin-whatsapp"
                href={whatsapp}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={14} />
                {telefono}
              </a>
            ) : (
              <span>{telefono}</span>
            )
          ) : (
            // Los pedidos hechos antes de que el teléfono fuera obligatorio
            // no lo tienen, y por eso no se pueden atender.
            <em className="admin-sin-telefono">sin teléfono</em>
          )}
          {envio ? (
            <span className="admin-envio" title="Dirección de envío">
              {envio}
            </span>
          ) : (
            // Igual que el teléfono: los pedidos anteriores a que la
            // dirección fuera obligatoria no la tienen.
            <em className="admin-sin-telefono">sin dirección</em>
          )}
        </div>
      </td>

      <td data-etiqueta="Total">
        {aCotizar ? (
          <div className="admin-estimado">
            <span className="admin-sello-presupuesto">Presupuesto</span>
            <strong>{formatearPrecio(estimado.total) ?? "—"}</strong>
            <small>con los precios de hoy</small>
            {!estimado.completo && (
              <small className="admin-estimado-falta">
                Falta cotizar algún renglón: el producto ya no está en el
                catálogo.
              </small>
            )}
          </div>
        ) : (
          (formatearPrecio(pedido.total) ?? "—")
        )}
      </td>

      <td data-etiqueta="Items">
        <ul className="admin-items-pedido">
          {pedido.items?.map((item, i) => {
            /*
              Al lado de cada renglon, lo que se cotiza: el precio escrito
              a mano si lo tiene, y si no el del catalogo de hoy.
            */
            const hoy = aCotizar ? precioCotizado(item, productos ?? []) : null;

            return (
              <li key={i}>
                {renglonDe(item)}
                {aCotizar && (
                  <span className="admin-precio-hoy">
                    {" "}
                    {formatearPrecio(hoy) ?? "sin precio"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </td>

      <td data-etiqueta="Estado">
        <span className={`admin-sello admin-sello-${estado}`}>
          {etiquetaDePedido(estado)}
        </span>
      </td>

      <td data-etiqueta="Nota">
        {pedido.nota ? (
          <span className="admin-nota-texto">{pedido.nota}</span>
        ) : (
          <em className="admin-sin-telefono">—</em>
        )}
      </td>

      {/*
        Cancelar y eliminar SIN entrar a gestionar: cuando ya sabés que un
        pedido se cayó, abrir la pantalla entera para mover un select es un
        viaje de ida y vuelta por cada uno.

        Son dos cosas distintas. CANCELADO es una venta que no se concretó y
        hay que poder mirarla después —cuántas se caen, de quién—. ELIMINAR
        es un pedido que nunca debió existir: una prueba, un duplicado. Por
        eso cancelar está siempre a mano y eliminar pide confirmación.
      */}
      <td data-etiqueta="Acciones" className="admin-acciones-pedido">
        <Link
          to={`/admin/pedido/${pedido.id}`}
          // Para que Volver caiga en Pedidos y no en Productos.
          state={{ volver: "/admin?tab=pedidos" }}
          className="boton boton-secundario admin-gestionar"
        >
          <SlidersHorizontal size={16} />
          Gestionar
        </Link>

        {/* Un pedido ya cancelado no se vuelve a cancelar. */}
        {onCancelar && estado !== CANCELADO && (
          <button
            type="button"
            className="boton boton-fantasma"
            onClick={() => onCancelar(pedido)}
            title="Marcarlo como cancelado, sin borrarlo"
          >
            <Ban size={16} />
            Cancelar
          </button>
        )}

        {onEliminar && (
          <button
            type="button"
            className="boton boton-peligro"
            onClick={() => onEliminar(pedido)}
            title="Borrarlo de la base. No se puede deshacer"
          >
            <Trash2 size={16} />
            Eliminar
          </button>
        )}
      </td>
    </tr>
  );
};

/**
 * @param {Array} productos el catalogo PUBLICADO de hoy, para cotizar
 *   presupuestos: lo que se cotiza es lo que va a pagar el cliente
 */
const TablaPedidos = ({ pedidos, productos, onCancelar, onEliminar }) => (
  <table className="admin-table">
    <thead>
      <tr>
        <th>N° de orden</th>
        <th>Fecha</th>
        <th>Cliente</th>
        <th>Total</th>
        <th>Items</th>
        <th>Estado</th>
        <th>Nota</th>
        <th>Acciones</th>
      </tr>
    </thead>
    <tbody>
      {pedidos.map((pedido) => (
        <FilaPedido
          key={pedido.id}
          pedido={pedido}
          productos={productos}
          onCancelar={onCancelar}
          onEliminar={onEliminar}
        />
      ))}
      {pedidos.length === 0 && (
        <tr>
          <td colSpan="8" className="empty-state">
            No hay pedidos registrados.
          </td>
        </tr>
      )}
    </tbody>
  </table>
);

export default TablaPedidos;
