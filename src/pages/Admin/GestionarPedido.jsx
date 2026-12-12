import { useEffect, useState, useMemo } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Save,
  FileDown,
  CheckCircle2,
  Printer,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import {
  obtenerCompraPorId,
  actualizarCompra,
} from "@/services/firebase/comprasFirebase";
import { obtenerProductos } from "@/services/firebase/productosFirebase";
import { obtenerCostos } from "@/services/firebase/costosFirebase";
import { ESTADOS_PEDIDO, estadoDePedido } from "@/constants/estadoPedido";
import { formatearPrecio, formatearTotal } from "@/utils/formatearPrecio";
import { costoDe, cuentaDe } from "./cuentaPedido";
import { descargarPresupuesto } from "./exportarPresupuesto";
import { esPresupuesto } from "./presupuesto";
import { confirmarPresupuesto } from "./confirmarPresupuesto";
import {
  descuentoValido,
  topeValido,
  hayDescuento,
  aplicarDescuento,
} from "@/constants/descuento";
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
import BuscadorProducto from "./BuscadorProducto";
import PresupuestoImprimible from "./PresupuestoImprimible";
import { volverDesdePedido } from "./navegacionPanel";
import { lineasDePresupuesto } from "./lineasPresupuesto";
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
  /*
    Volver cae donde estabas —la tabla de pedidos o la agenda—, y no en
    Productos, que es donde caía antes porque el panel arrancaba siempre
    en su primera pestaña.
  */
  const { state } = useLocation();
  const volverA = volverDesdePedido(state);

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
  /*
    El descuento es del pedido entero: un porcentaje sobre el total, que es
    lo que se cede para cerrar la venta. Vive acá y no en el catálogo porque
    es un acuerdo con una persona, no un precio nuevo para todos.
  */
  const [descuento, setDescuento] = useState("");
  /*
    El tope: cuanto se puede ceder como maximo, en pesos. Vacio es sin
    limite, que es el descuento de siempre. Existe por la promo de
    primera compra —10% hasta $20.000—: sin tope, un pedido grande se
    lleva mucho mas de lo prometido.
  */
  const [tope, setTope] = useState("");
  const [nota, setNota] = useState("");
  const [estado, setEstado] = useState("nuevo");
  const [guardando, setGuardando] = useState(false);
  const [compartiendo, setCompartiendo] = useState(false);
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
        setDescuento(String(descuentoValido(compra?.descuento) || ""));
        setTope(String(topeValido(compra?.topeDescuento) || ""));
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
    () => cuentaDe({ items, descuento, topeDescuento: tope }, productos, costos),
    [items, descuento, tope, productos, costos],
  );

  /*
    Hay cambios cuando los renglones dejaron de ser los que vinieron. Se
    compara el contenido y no la referencia: las funciones de edición
    devuelven un array nuevo siempre, así que por referencia el botón
    quedaría encendido desde el primer clic aunque se vuelva atrás.
  */
  const hayCambios =
    pedido !== null &&
    (JSON.stringify(items) !== JSON.stringify(pedido.items) ||
      descuentoValido(descuento) !== descuentoValido(pedido.descuento) ||
      topeValido(tope) !== topeValido(pedido.topeDescuento));

  const productoPorCodigo = (codigo) =>
    productos.find((p) => p.codigo === codigo);

  /*
    Una venta a pérdida —o a cero— tiene que gritar. Un descuento grande
    sobre un margen chico termina ahí sin que nadie lo note: el número solo,
    en el mismo gris que el resto, se lee igual que cualquier otra cifra.

    Con el pedido vacío no se avisa nada: cero contra cero no es una
    pérdida, es un pedido que todavía no empezó.
  */
  const enPerdida = items.length > 0 && cuenta.diferencia <= 0;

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
    const pct = descuentoValido(descuento);
    const limite = topeValido(tope);
    await guardarCampos({
      items,
      /*
        El total guardado es el que la persona va a pagar, o sea con el
        descuento puesto: es el número que se lee en la tabla y en el
        Excel.
      */
      total: aplicarDescuento(totalDe(items), pct, limite) ?? totalDe(items),
      descuento: pct,
      topeDescuento: limite,
      /*
        Queda escrito que el pedido se tocó a mano: el total ya no es el que
        armó el cliente, y eso tiene que poder verse después.
      */
      editado: true,
    });
    setPedido((actual) => ({
      ...actual,
      items,
      descuento: pct,
      topeDescuento: limite,
    }));
    setGuardando(false);
  };

  /*
    Confirmar un presupuesto NO crea otro pedido: congela los precios en
    este. Un presupuesto flota con los precios de hoy —se cotiza recién al
    contactar—; un pedido tiene un precio acordado que no se mueve solo.

    Dos documentos serían dos ids para la misma venta, dos historiales que
    pueden divergir, y los dos apareciendo en "Mis pedidos" del cliente.
  */
  const confirmar = async () => {
    setError("");
    try {
      const campos = confirmarPresupuesto(
        items,
        productos,
        descuentoValido(descuento),
        topeValido(tope),
      );
      setGuardando(true);
      await actualizarCompra(id, campos);
      setPedido((actual) => ({ ...actual, ...campos }));
      setItems(campos.items);
      setEstado(campos.estado);
    } catch (e) {
      // El mensaje de confirmarPresupuesto nombra el renglón que falta
      // cotizar: es lo que hay que ir a arreglar.
      setError(e?.message ?? "No se pudo confirmar.");
    } finally {
      setGuardando(false);
    }
  };

  /*
    El PDF y la librería que lo arma se cargan recién acá, con un import
    dinámico: pesa cien kilobytes y el que entra a la tienda es un cliente
    que nunca va a generar un presupuesto.
  */
  const enviarPorWhatsapp = async () => {
    setError("");
    setCompartiendo(true);
    try {
      const { compartirPresupuesto } = await import("./compartirPresupuesto");
      const resumen = lineasDePresupuesto(
        items,
        descuentoValido(descuento),
        topeValido(tope),
      );
      const como = await compartirPresupuesto({ ...pedido, items }, resumen);

      // En la computadora el archivo se baja y hay que arrastrarlo al
      // chat: si no se dice, parece que no pasó nada.
      if (como === "descargado") {
        setError(
          "Se bajó el PDF y se abrió el chat: arrastrá el archivo a la conversación.",
        );
      }
    } catch (e) {
      console.error("No se pudo compartir el presupuesto:", e);
      setError("No se pudo preparar el presupuesto. Probá de nuevo.");
    } finally {
      setCompartiendo(false);
    }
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
        <Link to={volverA} className="boton boton-secundario">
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
        <Link to={volverA} className="boton boton-fantasma">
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

      <section className="gestion-cliente" data-testid="cliente">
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

      {/*
        AGREGAR VA ARRIBA y los renglones se van sumando abajo: en un pedido
        de quince productos, el control quedaba al final y había que bajar
        todo el pedido para cargar el siguiente.

        Se escribe y se elige. Antes era un select: desplegar trescientos
        productos y bajar hasta encontrar uno no se puede usar, y menos con
        alguien esperando del otro lado del teléfono. Elegir ya lo agrega.
      */}
      <div className="gestion-agregar">
        <BuscadorProducto
          productos={productos}
          etiqueta="Agregar un producto"
          onElegir={(producto) =>
            setItems((actual) => agregarRenglon(actual, producto))
          }
        />
      </div>

      <div className="admin-products">
        <table className="admin-table gestion-tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Costo</th>
              <th>Página</th>
              <th>Subtotal</th>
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

      {/* Las tres cuentas juntas: lo que costó, lo que se cobra y lo que
          queda. La diferencia es el dato por el que existe esta pantalla. */}
      {/*
        El descuento va JUNTO a la cuenta y no en otra parte de la pantalla:
        lo que importa de ponerlo es ver al instante cómo queda la
        diferencia. Ceder un 20% puede dejarla en nada.
      */}
      {/*
        PRIMERA COMPRA, justo al lado del descuento: es el dato que
        decide si corresponde la promo, y tenerlo en otra parte de la
        pantalla obligaria a buscarlo cada vez.

        Sale del PEDIDO y no del cliente: el contador del cliente sigue
        subiendo, asi que preguntarle hoy cuantas lleva no dice nada
        sobre el pedido que se esta mirando.
      */}
      {pedido?.primeraCompra && (
        <p className="gestion-primera-compra">
          <Sparkles size={16} aria-hidden="true" />
          Primera compra de este cliente
        </p>
      )}

      <div className="gestion-descuento">
        <div className="gestion-descuento-campos">
          <div>
            <label htmlFor="gestion-descuento">Descuento</label>
            <div className="gestion-descuento-campo">
              <input
                id="gestion-descuento"
                type="number"
                min="0"
                max="100"
                step="1"
                value={descuento}
                onChange={(e) => setDescuento(e.target.value)}
                placeholder="0"
              />
              <span aria-hidden="true">%</span>
            </div>
          </div>

          <div>
            <label htmlFor="gestion-tope">Hasta</label>
            <div className="gestion-descuento-campo">
              <span aria-hidden="true">$</span>
              <input
                id="gestion-tope"
                type="number"
                min="0"
                step="1000"
                value={tope}
                onChange={(e) => setTope(e.target.value)}
                placeholder="sin tope"
              />
            </div>
          </div>
        </div>

        <small className="campo-ayuda">
          Sobre el total. <strong>Hasta</strong> es lo máximo que se cede: con
          10% y $20.000, un pedido de $500.000 cede $20.000 y no $50.000.
          Vacío es sin límite. Si no ponés descuento, el presupuesto no lo
          menciona.
        </small>
      </div>

      <section className="gestion-cuenta" data-testid="cuenta">
        <div>
          <span>Costo</span>
          <strong>{formatearPrecio(cuenta.costo) ?? "—"}</strong>
        </div>
        <div>
          <span>Página</span>
          <strong>{formatearPrecio(cuenta.pagina) ?? "—"}</strong>
          {/* Lo que era antes de descontar: sin eso, el número de al lado no
              se puede leer. */}
          {hayDescuento(descuento) && (
            <small className="gestion-tachado">
              {formatearPrecio(cuenta.paginaSinDescuento)}
            </small>
          )}
        </div>
        {/*
          La diferencia se formatea con formatearTotal y no con
          formatearPrecio: el segundo devuelve null por debajo de cero, así
          que una venta a pérdida se mostraba como "—". Justo el número que
          hay que ver era el único que no se veía.
        */}
        <div
          className={`gestion-diferencia ${enPerdida ? "gestion-perdida" : ""}`}
        >
          <span>Diferencia</span>
          <strong>{formatearTotal(cuenta.diferencia)}</strong>
          {cuenta.porcentaje !== null && <small>{cuenta.porcentaje}%</small>}
        </div>

        {/*
          Acá se decide ceder o no, así que la advertencia va al lado de la
          cuenta y no en otra parte de la pantalla.
        */}
        {enPerdida && (
          <p className="gestion-aviso-perdida" role="alert">
            {cuenta.diferencia < 0
              ? `Con este descuento perdés ${formatearTotal(Math.abs(cuenta.diferencia))}: le estás cobrando menos de lo que te costó.`
              : "Con este descuento no ganás nada: le estás cobrando exactamente lo que te costó."}
          </p>
        )}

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
          onClick={() =>
            descargarPresupuesto(
              { ...pedido, items, descuento: descuentoValido(descuento) },
              items,
            )
          }
          disabled={items.length === 0}
        >
          <FileDown size={18} />
          Excel
        </button>

        {/*
          Y la hoja para mandar. El navegador la convierte en PDF con
          "Guardar como PDF" en el diálogo de impresión: cien kilobytes
          menos de librería y el mismo resultado en todos lados.
        */}
        <button
          type="button"
          className="boton boton-secundario"
          onClick={() => window.print()}
          disabled={items.length === 0}
          title="Se abre el diálogo de impresión: elegí 'Guardar como PDF'"
        >
          <Printer size={18} />
          Presupuesto PDF
        </button>

        {/*
          WhatsApp con el PDF. En el celular el menú de compartir lo adjunta
          solo; en la computadora se baja el archivo y se abre el chat con
          el texto, porque un link de WhatsApp no puede llevar adjuntos.
        */}
        <button
          type="button"
          className="boton boton-secundario"
          onClick={enviarPorWhatsapp}
          disabled={items.length === 0 || compartiendo}
          title="Manda el presupuesto por WhatsApp, con el PDF adjunto"
        >
          <MessageCircle size={18} />
          {compartiendo ? "Preparando..." : "WhatsApp"}
        </button>

        {/*
          Confirmar CONGELA los precios en este mismo pedido, no crea otro.
          Solo aparece mientras es un presupuesto: después ya tiene su
          precio acordado y volver a confirmarlo no significa nada.
        */}
        {esPresupuesto(pedido) && (
          <button
            type="button"
            className="boton boton-primario"
            onClick={confirmar}
            disabled={items.length === 0 || guardando || hayCambios}
            title={
              hayCambios
                ? "Guardá los cambios antes de confirmar"
                : "Fija estos precios y pasa el presupuesto a pedido"
            }
          >
            <CheckCircle2 size={18} />
            Confirmar como pedido
          </button>
        )}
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

      {/*
        No se ve en pantalla: existe para el botón de PDF, que abre el
        diálogo de impresión. Toma los renglones como están acá, igual que
        el Excel.
      */}
      <PresupuestoImprimible
        pedido={pedido}
        items={items}
        descuento={descuentoValido(descuento)}
        tope={topeValido(tope)}
      />
    </div>
  );
};

export default GestionarPedido;
