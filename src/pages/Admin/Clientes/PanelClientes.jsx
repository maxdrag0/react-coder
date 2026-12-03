import { Fragment, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserPlus, Search } from "lucide-react";
import { crearPedidoManual } from "@/services/firebase/comprasFirebase";
import { idDePedidoManual, pedidoDeContacto } from "../nuevoPedido";
import { useContactos } from "./useContactos";
import FormularioFicha from "./FormularioFicha";
import DetalleContacto from "./DetalleContacto";
import "./PanelClientes.css";

/*
  La agenda: las cuentas y las fichas juntas, con sus pedidos.

  Para cargar un pedido a mano se arranca de acá y no de la pestaña de
  pedidos: un pedido sin cliente no se puede atender —no hay a quién
  llamar—, así que el primer paso siempre es elegir a la persona.
*/

const coincide = (contacto, texto) => {
  if (!texto) return true;
  const busca = texto.toLowerCase();
  return [contacto.nombre, contacto.telefono, contacto.email]
    .filter(Boolean)
    .some((campo) => String(campo).toLowerCase().includes(busca));
};

const fecha = (iso) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-AR");
};

const PanelClientes = ({ pedidos = [] }) => {
  const navegar = useNavigate();
  const { contactos, cargando, error, guardar, borrar } = useContactos(pedidos);

  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(null);
  const [editando, setEditando] = useState(null);
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState("");

  const visibles = useMemo(
    () => contactos.filter((c) => coincide(c, texto)),
    [contactos, texto],
  );

  const guardarFicha = async (datos) => {
    const ficha = await guardar(editando?.id ?? null, datos);
    setEditando(null);
    setAbierto(ficha.id);
  };

  const borrarFicha = async (contacto) => {
    /*
      Borrar la ficha no borra sus pedidos: cada pedido guarda el nombre y
      el teléfono adentro, así que sigue siendo legible. Lo que se pierde es
      el historial agrupado, y eso hay que decirlo antes.
    */
    const seguro = window.confirm(
      `¿Borrar la ficha de ${contacto.nombre}? Sus pedidos quedan, pero dejan de aparecer agrupados acá.`,
    );
    if (!seguro) return;

    await borrar(contacto.id);
    if (abierto === contacto.id) setAbierto(null);
  };

  const nuevoPedido = async (contacto) => {
    setAviso("");
    setCreando(true);
    try {
      const id = idDePedidoManual();
      await crearPedidoManual(id, pedidoDeContacto(contacto));
      // Derecho a gestionar: el pedido está vacío y lo que sigue es
      // ponerle los productos.
      navegar(`/admin/pedido/${id}`, {
        state: { volver: "/admin?tab=clientes" },
      });
    } catch {
      setAviso("No se pudo crear el pedido. Probá de nuevo.");
    } finally {
      setCreando(false);
    }
  };

  if (editando !== null) {
    return (
      <FormularioFicha
        ficha={editando}
        onGuardar={guardarFicha}
        onCancelar={() => setEditando(null)}
      />
    );
  }

  return (
    <div className="clientes">
      <div className="clientes-barra">
        <div className="clientes-buscador">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por nombre, teléfono o mail"
            aria-label="Buscar cliente"
          />
        </div>

        <button
          type="button"
          className="boton boton-primario"
          onClick={() => setEditando({})}
        >
          <UserPlus size={18} />
          Cliente nuevo
        </button>
      </div>

      {error && (
        <p className="campo-error" role="alert">
          {error}
        </p>
      )}
      {aviso && (
        <p className="campo-error" role="alert">
          {aviso}
        </p>
      )}

      {cargando ? (
        <p className="clientes-cargando">Cargando clientes...</p>
      ) : (
        <>
          <p className="clientes-cuenta">
            {visibles.length} de {contactos.length}
          </p>

          <div className="admin-products">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Teléfono</th>
                  <th>Origen</th>
                  <th>Pedidos</th>
                  <th>Último</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => (
                  /*
                    La ficha se abre JUSTO DEBAJO de su fila y no al final
                    de la lista: con treinta clientes, abrir el quinto y
                    tener que bajar hasta el final para verlo —y volver a
                    subir— es scroll puro, y en el celular es peor.
                  */
                  <Fragment key={c.id}>
                    <tr
                      className={abierto === c.id ? "clientes-fila-abierta" : ""}
                    >
                      <td data-etiqueta="Cliente">
                        <button
                          type="button"
                          className="clientes-nombre"
                          aria-expanded={abierto === c.id}
                          onClick={() =>
                            setAbierto(abierto === c.id ? null : c.id)
                          }
                        >
                          {c.nombre || "—"}
                        </button>
                      </td>
                      <td data-etiqueta="Teléfono">{c.telefono || "—"}</td>
                      <td data-etiqueta="Origen">
                        {c.origen === "cuenta" ? "Cuenta" : "Ficha"}
                      </td>
                      <td data-etiqueta="Pedidos">{c.pedidos}</td>
                      <td data-etiqueta="Último">
                        {c.ultimo ? fecha(c.ultimo) : "—"}
                      </td>
                    </tr>

                    {abierto === c.id && (
                      <tr className="clientes-fila-detalle">
                        <td colSpan={5}>
                          <DetalleContacto
                            contacto={c}
                            pedidos={pedidos}
                            creando={creando}
                            onEditar={setEditando}
                            onBorrar={borrarFicha}
                            onNuevoPedido={nuevoPedido}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {visibles.length === 0 && (
            <p className="clientes-vacio">
              No hay clientes que coincidan. Con “Cliente nuevo” cargás a
              alguien que te escribió por fuera de la página.
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default PanelClientes;
