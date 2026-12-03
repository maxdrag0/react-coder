import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FilePlus,
  Pencil,
  Trash2,
  MessageCircle,
  ChevronDown,
} from "lucide-react";
import { formatearPrecio } from "@/utils/formatearPrecio";
import { paraWhatsapp } from "@/utils/telefono";
import { estadoDePedido, etiquetaDePedido } from "@/constants/estadoPedido";

/*
  Un contacto abierto: sus datos y sus pedidos.

  Los datos de una CUENTA no se editan desde acá y el botón no aparece: son
  de esa persona, que los cambia en su perfil. Editárselos por atrás dejaría
  la base diciendo una cosa y la pantalla de esa persona otra.
*/
const fecha = (iso) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-AR");
};

const DetalleContacto = ({
  contacto,
  pedidos = [],
  onEditar,
  onBorrar,
  onNuevoPedido,
  creando,
}) => {
  const [abiertos, setAbiertos] = useState(false);

  const suyos = pedidos.filter((p) =>
    contacto.uid
      ? p?.buyer?.uid === contacto.uid
      : p?.buyer?.clienteId === contacto.clienteId,
  );

  return (
    <section className="contacto-detalle">
      <header>
        <div>
          <h3>{contacto.nombre || "—"}</h3>
          <span className={`contacto-origen contacto-origen-${contacto.origen}`}>
            {contacto.origen === "cuenta" ? "Tiene cuenta" : "Ficha tuya"}
          </span>
        </div>

        <div className="contacto-botones">
          <button
            type="button"
            className="boton boton-primario"
            onClick={() => onNuevoPedido(contacto)}
            disabled={creando}
          >
            <FilePlus size={18} />
            {creando ? "Creando..." : "Nuevo pedido"}
          </button>

          {/* Editar y borrar solo una ficha: una cuenta es de su dueño. */}
          {contacto.origen === "ficha" && (
            <>
              <button
                type="button"
                className="boton boton-secundario"
                onClick={() => onEditar(contacto)}
              >
                <Pencil size={18} />
                Editar
              </button>
              <button
                type="button"
                className="boton boton-peligro"
                onClick={() => onBorrar(contacto)}
              >
                <Trash2 size={16} />
                Borrar
              </button>
            </>
          )}
        </div>
      </header>

      <dl className="contacto-datos">
        <div>
          <dt>Teléfono</dt>
          <dd>
            {contacto.telefono ? (
              <a
                href={`https://wa.me/${paraWhatsapp(contacto.telefono)}`}
                target="_blank"
                rel="noreferrer"
                className="contacto-wa"
              >
                <MessageCircle size={16} />
                {contacto.telefono}
              </a>
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div>
          <dt>Mail</dt>
          <dd>{contacto.email || "—"}</dd>
        </div>
        <div>
          <dt>Dirección</dt>
          <dd>
            {[contacto.direccion, contacto.ciudad].filter(Boolean).join(", ") ||
              "—"}
          </dd>
        </div>
      </dl>

      {contacto.nota && <p className="contacto-nota">{contacto.nota}</p>}

      {/*
        Los pedidos arrancan PLEGADOS. Lo que se viene a hacer acá casi
        siempre es mirar el teléfono o abrirle un pedido nuevo; el
        historial de alguien que compró quince veces empuja todo eso fuera
        de la pantalla.
      */}
      <button
        type="button"
        className="contacto-pedidos-titulo"
        onClick={() => setAbiertos((v) => !v)}
        aria-expanded={abiertos}
        disabled={suyos.length === 0}
      >
        <ChevronDown
          size={18}
          className={abiertos ? "girado" : ""}
          aria-hidden="true"
        />
        Pedidos ({suyos.length})
      </button>

      {suyos.length === 0 ? (
        <p className="contacto-vacio">
          Todavía no tiene pedidos. Con “Nuevo pedido” le armás uno y le
          exportás el presupuesto.
        </p>
      ) : (
        abiertos && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Total</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {suyos.map((p) => (
              <tr key={p.id}>
                <td data-etiqueta="Pedido">
                  <code className="admin-orden-id">{p.id}</code>
                </td>
                <td data-etiqueta="Fecha">{fecha(p.date)}</td>
                <td data-etiqueta="Estado">
                  {etiquetaDePedido(estadoDePedido(p))}
                </td>
                <td data-etiqueta="Total">
                  {/* Un presupuesto todavía no tiene total: un cero ahí se
                      lee como "regalado". */}
                  {formatearPrecio(p.total) ?? "A cotizar"}
                </td>
                <td>
                  <Link
                    to={`/admin/pedido/${p.id}`}
                    state={{ volver: "/admin?tab=clientes" }}
                    className="boton boton-fantasma"
                  >
                    Gestionar
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )
      )}
    </section>
  );
};

export default DetalleContacto;
