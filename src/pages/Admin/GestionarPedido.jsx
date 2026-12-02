import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Plus, Save, FileDown } from "lucide-react";
import {
  obtenerCompraPorId,
  actualizarCompra,
} from "@/services/firebase/comprasFirebase";
import { obtenerProductos } from "@/services/firebase/productosFirebase";
import { obtenerCostos } from "@/services/firebase/costosFirebase";
import { ESTADOS_PEDIDO, estadoDePedido } from "@/constants/estadoPedido";
import { formatearPrecio } from "@/utils/formatearPrecio";
import { costoDe, cuentaDe } from "./cuentaPedido";
import { descargarPresupuesto } from "./exportarPresupuesto";
import {
  cambiarCantidad,
  normalizarCantidad,
  cambiarPrecio,
  cambiarProducto,
  agregarRenglon,
  quitarRenglon,
  totalDe,
} from "./editarRenglones";
import FilaGestion from "./FilaGestion";
import "./GestionarPedido.css";

/*
  Gestionar un pedido: qué costó contra qué se cobra, editar los renglones,
  agregar productos, mover el estado y dejar notas.

  Tiene su propia ruta —el pedido va en la URL— para que recargar la página
  o guardar el link sigan funcionando. Desde la lista se llega con el botón
  Gestionar.

  EL ESTADO Y LA NOTA SE GUARDAN SOLOS, apenas se tocan: son un clic y un
  texto corto, y pedir un botón para cada uno agrega un paso a lo que más se
  hace. LOS RENGLONES NO: cambiar lo que una persona compró se confirma a
  propósito, con el botón, que además queda apagado si no hay nada que
  guardar.
*/
const GestionarPedido = () => {
  const { id } = useParams();

  const [pedido, setPedido] = useState(null);
  /*
    Dos catalogos: el PUBLICADO dice que paga el cliente, y los COSTOS que
    sale cada cosa. Viven separados porque el costo no puede ser publico:
    las reglas de Firestore son por documento, no por campo.
  */
  const [productos, setProductos] = useState([]);
  const [costos, setCostos] = useState(new Map());
  const [cargando, setCargando] = useState(true);

  const [items, setItems] = useState([]);
  const [nota, setNota] = useState("");
  const [estado, setEstado] = useState("nuevo");
  const [aAgregar, setAAgregar] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;

    /*
      El margen NO se lee acá: el precio del catálogo publicado ya es el
      final y el costo viene de su propia colección. Una lectura menos, y
      un lugar menos por donde el porcentaje podría salir del panel.
    */
    Promise.all([
      obtenerCompraPorId(id),
      obtenerProductos(null, null, 500),
      obtenerCostos(),
    ])
      .then(([compra, catalogo, costosActuales]) => {
        if (!vigente) return;
        setPedido(compra);
        setProductos(catalogo?.items ?? []);
        setCostos(costosActuales ?? new Map());
        setItems(compra?.items ?? []);
        setNota(compra?.nota ?? "");
        setEstado(estadoDePedido(compra ?? {}));
      })
      .catch(() => vigente && setError("No se pudo leer el pedido."))
      .finally(() => vigente && setCargando(false));

    return () => {
      vigente = false;
    };
  }, [id]);

  const cuenta = useMemo(
    () => cuentaDe({ items }, productos, costos),
    [items, productos, costos],
  );

  /*
    Hay cambios cuando los renglones dejaron de ser los que vinieron. Se
    compara el contenido y no la referencia: las funciones de edición
    devuelven un array nuevo siempre, así que por referencia el botón
    quedaría encendido desde el primer clic aunque se vuelva atrás.
  */
  const hayCambios =
    pedido !== null && JSON.stringify(items) !== JSON.stringify(pedido.items);

  const productoPorCodigo = (codigo) =>
    productos.find((p) => p.codigo === codigo);

  const guardarCampos = async (campos) => {
    setError("");
    try {
      await actualizarCompra(id, campos);
    } catch {
      setError("No se pudo guardar. Probá de nuevo.");
    }
  };

  const guardarRenglones = async () => {
    setGuardando(true);
    await guardarCampos({
      items,
      total: totalDe(items),
      /*
        Queda escrito que el pedido se tocó a mano: el total ya no es el que
        armó el cliente, y eso tiene que poder verse después.
      */
      editado: true,
    });
    setPedido((actual) => ({ ...actual, items }));
    setGuardando(false);
  };

  const cambiarEstado = (valor) => {
    setEstado(valor);
    guardarCampos({ estado: valor });
  };

  const guardarNota = () => {
    if ((pedido?.nota ?? "") === nota) return;
    setPedido((actual) => ({ ...actual, nota }));
    guardarCampos({ nota });
  };

  if (cargando) {
    return <div className="loader-container">Cargando el pedido...</div>;
  }

  if (!pedido) {
    return (
      <div className="gestion">
        <p>No encontramos ese pedido.</p>
        <Link to="/admin" className="boton boton-secundario">
          Volver al panel
        </Link>
      </div>
    );
  }

  const envio = [pedido.envio?.direccion, pedido.envio?.ciudad]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="gestion">
      <header className="gestion-cabecera">
        <Link to="/admin" className="boton boton-fantasma">
          <ArrowLeft size={18} />
          Volver
        </Link>

        <div className="gestion-titulo">
          <h2>Pedido</h2>
          <code className="admin-orden-id">{pedido.id}</code>
        </div>

        <label className="gestion-estado">
          <span>Estado</span>
          <select
            className="admin-estado-select"
            value={estado}
            onChange={(e) => cambiarEstado(e.target.value)}
          >
            {ESTADOS_PEDIDO.map((e) => (
              <option key={e.clave} value={e.clave}>
                {e.etiqueta}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="gestion-cliente">
        <strong>{pedido.buyer?.name || "—"}</strong>
        <span>{pedido.buyer?.email}</span>
        <span>{pedido.buyer?.telefono}</span>
        {envio && <span>{envio}</span>}
      </section>

      {error && (
        <p className="campo-error" role="alert">
          {error}
        </p>
      )}

      <div className="admin-products">
        <table className="admin-table gestion-tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Costo</th>
              <th>Página</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <FilaGestion
                key={`${item.codigo}-${item.modelo ?? ""}-${i}`}
                item={item}
                indice={i}
                productos={productos}
                costo={costoDe(item, costos)}
                puedeQuitar={items.length > 1}
                onProducto={(indice, codigo) =>
                  setItems((actual) =>
                    cambiarProducto(
                      actual,
                      indice,
                      productoPorCodigo(codigo) ?? {},
                    ),
                  )
                }
                onModelo={(indice, modeloId) =>
                  setItems((actual) =>
                    cambiarProducto(
                      actual,
                      indice,
                      productoPorCodigo(actual[indice].codigo) ?? {},
                      modeloId,
                    ),
                  )
                }
                onUnidad={(indice, unidad) =>
                  setItems((actual) =>
                    actual.map((it, j) =>
                      j === indice ? { ...it, unidad } : it,
                    ),
                  )
                }
                onCantidad={(indice, valor) =>
                  setItems((actual) => cambiarCantidad(actual, indice, valor))
                }
                onSalirCantidad={(indice) =>
                  setItems((actual) => normalizarCantidad(actual, indice))
                }
                onPrecio={(indice, valor) =>
                  setItems((actual) => cambiarPrecio(actual, indice, valor))
                }
                onQuitar={(indice) =>
                  setItems((actual) => quitarRenglon(actual, indice))
                }
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="gestion-agregar">
        <label htmlFor="gestion-agregar">Producto a agregar</label>
        <select
          id="gestion-agregar"
          className="gestion-select"
          value={aAgregar}
          onChange={(e) => setAAgregar(e.target.value)}
        >
          <option value="">Elegir producto</option>
          {productos.map((p) => (
            <option key={p.codigo} value={p.codigo}>
              {p.nombre}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="boton boton-secundario"
          disabled={!aAgregar}
          onClick={() => {
            const producto = productoPorCodigo(aAgregar);
            if (producto) {
              setItems((actual) => agregarRenglon(actual, producto));
            }
            setAAgregar("");
          }}
        >
          <Plus size={18} />
          Agregar
        </button>
      </div>

      {/* Las tres cuentas juntas: lo que costó, lo que se cobra y lo que
          queda. La diferencia es el dato por el que existe esta pantalla. */}
      <section className="gestion-cuenta" data-testid="cuenta">
        <div>
          <span>Costo</span>
          <strong>{formatearPrecio(cuenta.costo) ?? "—"}</strong>
        </div>
        <div>
          <span>Página</span>
          <strong>{formatearPrecio(cuenta.pagina) ?? "—"}</strong>
        </div>
        <div className="gestion-diferencia">
          <span>Diferencia</span>
          <strong>{formatearPrecio(cuenta.diferencia) ?? "—"}</strong>
          {cuenta.porcentaje !== null && <small>{cuenta.porcentaje}%</small>}
        </div>
        {!cuenta.completo && (
          <p className="gestion-incompleto">
            Falta el costo de algún renglón: el producto ya no está en el
            catálogo, así que la diferencia es mayor que la real.
          </p>
        )}
      </section>

      <div className="gestion-acciones">
        <button
          type="button"
          className="boton boton-primario"
          onClick={guardarRenglones}
          disabled={!hayCambios || guardando}
        >
          <Save size={18} />
          {guardando ? "Guardando..." : "Guardar cambios"}
        </button>

        {/*
          Lo que se le manda al cliente: los renglones COMO ESTÁN EN
          PANTALLA, así el archivo coincide con lo que se está mirando sin
          obligar a guardar primero. Lleva el precio de página y nada más:
          ni el costo ni el porcentaje.
        */}
        <button
          type="button"
          className="boton boton-secundario"
          onClick={() => descargarPresupuesto({ ...pedido, items }, items)}
          disabled={items.length === 0}
        >
          <FileDown size={18} />
          Exportar presupuesto
        </button>
      </div>

      <section className="gestion-notas">
        <label htmlFor="gestion-nota">Notas</label>
        <textarea
          id="gestion-nota"
          className="admin-nota"
          rows={4}
          placeholder="Lo que haya que tener en cuenta: cuándo llamar, qué quedó hablado, cómo lo retira..."
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          onBlur={guardarNota}
        />
        <small className="campo-ayuda">
          Se guarda sola al salir del campo.
        </small>
      </section>
    </div>
  );
};

export default GestionarPedido;
