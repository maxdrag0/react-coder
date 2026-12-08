import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Download } from "lucide-react";
import { useAuth } from "../../contexts/auth/useAuth";
import {
  obtenerProductos,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  actualizarEstados,
  eliminarProductos,
  renombrarProducto,
} from "../../services/firebase/productosFirebase";
import {
  obtenerTodasLasCompras,
  actualizarCompra,
  eliminarCompra,
} from "../../services/firebase/comprasFirebase";
import {
  obtenerMensajes,
  marcarMensajeComoLeido,
  eliminarMensaje,
  actualizarMensaje,
} from "../../services/firebase/contactoFirebase";
import {
  uploadFile,
  uploadFiles,
} from "../../services/firebase/storageFirebase";
import { publicarCambioDeCatalogo } from "../../services/firebase/publicarCatalogo";
import { obtenerMargen } from "../../services/firebase/configFirebase";
import {
  obtenerCostos,
  guardarCosto,
  borrarCosto,
} from "../../services/firebase/costosFirebase";
import { conCostos, paraGuardar } from "./conCosto";
import { margenValidoParaPublicar } from "../../constants/recargo";
import { estaAbierto, CANCELADO } from "../../constants/estadoPedido";
import {
  aFormulario,
  aFirestore,
  sinNingunPrecio,
  PRODUCTO_VACIO,
} from "./mapearProducto";
import ProductoModal from "./ProductoModal";
import TablaProductos from "./TablaProductos";
import TablaPedidos from "./TablaPedidos";
import TablaMensajes from "./TablaMensajes";
import ModoPrecios from "./ModoPrecios";
import RecargoEditor from "./RecargoEditor";
import ListaPreciosPanel from "./ListaPrecios/ListaPreciosPanel";
import PanelClientes from "./Clientes/PanelClientes";
import BarraSeleccion from "./BarraSeleccion";
import FiltrosPedidos from "./FiltrosPedidos";
import Confirmar from "../../components/common/Confirmar/Confirmar";
import { useConfirmacion } from "../../hooks/useConfirmacion";
import { mensajeDeError } from "../../utils/errorFirestore";
import {
  filtrarPedidos,
  contarPorEstado,
  ABIERTOS,
  TODOS,
} from "./filtrarPedidos";
import { descargarCsv } from "./exportarProductos";
import { descargarPedidos } from "./exportarPedidos";
import FiltrosProductosAdmin from "./FiltrosProductosAdmin";
import {
  filtrarProductos,
  contarEstadosProducto,
  categoriasPresentes,
  marcasPresentes,
  FILTROS_VACIOS,
} from "./filtrarProductos";
import {
  pestanaDeLaUrl,
  PESTANA_POR_DEFECTO,
} from "./navegacionPanel";
import "./AdminDashboard.css";

const PESTANAS = [
  { clave: "productos", etiqueta: "Productos" },
  { clave: "pedidos", etiqueta: "Pedidos" },
  { clave: "clientes", etiqueta: "Clientes" },
  { clave: "mensajes", etiqueta: "Mensajes" },
  { clave: "precios", etiqueta: "Precios" },
  { clave: "lista", etiqueta: "Subir lista" },
];

const AdminDashboard = () => {
  const { isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  /*
    LA PESTANA VIVE EN LA URL y no en el estado. Guardada en el estado,
    cada vez que el panel se montaba arrancaba en Productos: salir a
    gestionar un pedido y volver te dejaba en Productos. Con cinco pedidos
    para revisar, son cinco veces que hay que buscar la pestana de nuevo.

    De paso funciona el boton de atras del navegador y una pestana se
    puede guardar como link.
  */
  const [params, setParams] = useSearchParams();
  const pestana = pestanaDeLaUrl(params);
  const setPestana = (clave) =>
    setParams(clave === PESTANA_POR_DEFECTO ? {} : { tab: clave });
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [mensajes, setMensajes] = useState([]);
  const [cargando, setCargando] = useState(true);
  /*
    EL PANEL TRABAJA CON COSTOS.

    Lo que Max carga es lo que le sale el producto; lo que el cliente paga
    es eso mas el margen, y esa cuenta se hace AL GUARDAR y no en el
    navegador de cada visitante: si el navegador pudiera calcularla, podria
    despejarla al reves y quedarse con el costo.

    Los costos viven en su propia coleccion porque las reglas de Firestore
    son por documento y no por campo: adentro del producto, que es publico,
    los leeria cualquiera.

    De aca en adelante, "productos" son los productos CON PRECIO DE COSTO,
    que es lo que la tabla y el modal tienen que mostrar. Los publicados
    quedan aparte: los necesita la pantalla de pedidos para saber que paga
    el cliente.
  */
  const [margen, setMargen] = useState(0);
  const [publicados, setPublicados] = useState([]);
  const [costos, setCostos] = useState(new Map());
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [formulario, setFormulario] = useState(PRODUCTO_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState("");

  const [seleccion, setSeleccion] = useState(new Set());
  const [enLote, setEnLote] = useState(false);

  // "Abiertos" por defecto: al entrar, lo que importa es que falta hacer.
  // Confirmaciones propias: el dialogo del navegador bloquea el hilo, no se
  // puede estilar, en celular aparece pegado arriba con la URL del sitio, y
  // algunos navegadores lo suprimen si se repite.
  const confirmacion = useConfirmacion();

  const [filtroEstado, setFiltroEstado] = useState(ABIERTOS);
  const [filtroTexto, setFiltroTexto] = useState("");
  // Arranca en TODOS: separar es una decision que se toma al mirar, no un
  // filtro que convenga tener puesto de entrada.
  const [filtroTipo, setFiltroTipo] = useState(TODOS);

  useEffect(() => {
    if (!authLoading && !isAdmin) navigate("/");
  }, [authLoading, isAdmin, navigate]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [prods, compras, msgs, margenActual, costos] = await Promise.all([
        obtenerProductos(null, null, 500),
        obtenerTodasLasCompras(),
        obtenerMensajes(),
        obtenerMargen(),
        obtenerCostos(),
      ]);
      setPublicados(prods.items);
      setCostos(costos);
      setProductos(conCostos(prods.items, costos));
      setMargen(margenActual);
      setPedidos(compras);
      setMensajes(msgs);
    } catch (error) {
      console.error("Error cargando los datos del panel:", error);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) cargar();
  }, [isAdmin, cargar]);

  /*
    Cancelar y eliminar DESDE LA LISTA, sin entrar a gestionar: cuando ya
    sabés que un pedido se cayó, abrir la pantalla entera para mover un
    select es un viaje de ida y vuelta por cada uno.

    Son dos cosas distintas y por eso son dos botones. CANCELADO es una
    venta que no se concretó y hay que poder mirarla después; ELIMINAR
    borra, y eso no se deshace.
  */
  const cancelarPedido = async (pedido) => {
    const acepta = await confirmacion.pedir({
      titulo: "Cancelar el pedido",
      mensaje: `El pedido de ${pedido.buyer?.name || "este cliente"} va a quedar marcado como cancelado.`,
      detalles: [
        "No se borra: sigue en la lista y en el historial del cliente.",
        "Se puede volver a cambiar el estado desde Gestionar.",
      ],
      textoConfirmar: "Cancelar el pedido",
    });
    if (!acepta) return;

    try {
      await actualizarCompra(pedido.id, { estado: CANCELADO });
      // Se actualiza la lista en memoria en vez de recargar todo: es un
      // campo, y recargar son tres consultas y un parpadeo de la pantalla.
      setPedidos((actuales) =>
        actuales.map((p) =>
          p.id === pedido.id ? { ...p, estado: CANCELADO } : p,
        ),
      );
    } catch (error) {
      console.error("No se pudo cancelar el pedido:", error);
      window.alert(mensajeDeError(error, "No se pudo cancelar el pedido"));
    }
  };

  const eliminarPedido = async (pedido) => {
    const acepta = await confirmacion.pedir({
      titulo: "Eliminar el pedido",
      mensaje: `Se borra el pedido de ${pedido.buyer?.name || "este cliente"} de la base.`,
      detalles: [
        "No se puede deshacer.",
        "Si la venta no se concretó, conviene cancelarlo: así queda el registro.",
      ],
      textoConfirmar: "Eliminar",
      peligro: true,
    });
    if (!acepta) return;

    try {
      await eliminarCompra(pedido.id);
      setPedidos((actuales) => actuales.filter((p) => p.id !== pedido.id));
    } catch (error) {
      console.error("No se pudo eliminar el pedido:", error);
      window.alert(mensajeDeError(error, "No se pudo eliminar el pedido"));
    }
  };

  const cerrarModal = useCallback(() => {
    setModalAbierto(false);
    setErrorModal("");
  }, []);

  // El modal se escribió a mano y no cerraba con Escape.
  useEffect(() => {
    if (!modalAbierto) return;
    const alTeclear = (e) => e.key === "Escape" && cerrarModal();
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [modalAbierto, cerrarModal]);

  const abrirModal = (producto = null) => {
    setEditando(Boolean(producto));
    setFormulario(producto ? aFormulario(producto) : PRODUCTO_VACIO);
    setErrorModal("");
    setModalAbierto(true);
  };

  const cambiarCampo = (campo, valor) =>
    setFormulario((actual) => ({ ...actual, [campo]: valor }));

  const cambiarModelo = (indice, campo, valor) =>
    setFormulario((actual) => ({
      ...actual,
      modelos: actual.modelos.map((m, i) =>
        i === indice ? { ...m, [campo]: valor } : m,
      ),
    }));

  const cambiarModeloPresentacion = (indice, clave, campo, valor) =>
    setFormulario((actual) => ({
      ...actual,
      modelos: actual.modelos.map((m, i) =>
        i === indice
          ? {
              ...m,
              presentaciones: {
                ...m.presentaciones,
                [clave]: { ...m.presentaciones?.[clave], [campo]: valor },
              },
            }
          : m,
      ),
    }));

  /*
    id en null: el definitivo se genera al guardar, a partir del nombre.

    `temporal` es solo para la key de React mientras el modelo vive en el
    formulario: sin un identificador estable, borrar un modelo hacia que los
    de abajo heredaran el DOM del anterior. No se guarda en Firestore.
  */
  const agregarModelo = () =>
    setFormulario((actual) => ({
      ...actual,
      modelos: [
        ...actual.modelos,
        {
          id: null,
          temporal: crypto.randomUUID(),
          etiqueta: "",
          precio: "",
          presentaciones: {},
        },
      ],
    }));

  const borrarModelo = (indice) =>
    setFormulario((actual) => ({
      ...actual,
      modelos: actual.modelos.filter((_, i) => i !== indice),
    }));

  /*
    Las fotos elegidas NO se suben al elegirlas: se acumulan en el formulario
    y se suben al guardar. Subirlas antes dejaria basura en Storage cada vez
    que alguien abre el modal, cambia de idea y cancela.
  */
  const agregarArchivos = (nuevos) =>
    setFormulario((actual) => ({
      ...actual,
      archivosNuevos: [...(actual.archivosNuevos ?? []), ...nuevos],
    }));

  const quitarArchivo = (indice) =>
    setFormulario((actual) => ({
      ...actual,
      archivosNuevos: actual.archivosNuevos.filter((_, i) => i !== indice),
    }));

  const quitarFoto = (indice) =>
    setFormulario((actual) => ({
      ...actual,
      fotos: actual.fotos.filter((_, i) => i !== indice),
    }));

  /*
    Un solo handler para los tres casos del modelo: un File lo deja pendiente
    de subir, "quitar" borra la que ya tenia, y null cancela la pendiente.
  */
  /*
    Tres acciones explicitas, ninguna implicita:
      "quitar"   borra la foto guardada
      "cancelar" descarta la que se eligio y todavia no se subio
      un File    la deja pendiente de subir
  */
  const cambiarFotoModelo = (indice, valor) =>
    setFormulario((actual) => ({
      ...actual,
      modelos: actual.modelos.map((m, i) => {
        if (i !== indice) return m;
        if (valor === "quitar") return { ...m, foto: "", archivoNuevo: null };
        if (valor === "cancelar") return { ...m, archivoNuevo: null };
        return { ...m, archivoNuevo: valor };
      }),
    }));

  const cambiarPresentacion = (clave, campo, valor) =>
    setFormulario((actual) => ({
      ...actual,
      presentaciones: {
        ...actual.presentaciones,
        [clave]: { ...actual.presentaciones?.[clave], [campo]: valor },
      },
    }));

  const guardar = async (e) => {
    e.preventDefault();

    /*
      Al menos una forma de venta con precio. El precio por unidad dejo de
      ser obligatorio —hay productos que se venden solo por display— y con
      eso se perdio la unica validacion que impedia guardar un producto sin
      ningun precio: ese producto sale en la grilla sin precio y en su ficha
      no hay nada que elegir ni que agregar al carrito.
    */
    if (sinNingunPrecio(formulario)) {
      setErrorModal(
        "Poné al menos un precio: por unidad, por display o por bulto.",
      );
      return;
    }

    setGuardando(true);
    setErrorModal("");
    try {
      /*
        Se sube primero y se escribe despues: si una subida falla, el producto
        no se guarda a medias con fotos que no existen.
      */
      const fotos = [...(formulario.fotos ?? [])];
      if (formulario.archivosNuevos?.length) {
        fotos.push(...(await uploadFiles(formulario.archivosNuevos)));
      }

      const modelos = [];
      for (const m of formulario.modelos ?? []) {
        modelos.push(
          m.archivoNuevo ? { ...m, foto: await uploadFile(m.archivoNuevo) } : m,
        );
      }

      /*
        Dos caras del mismo producto: lo que se publica lleva el margen
        aplicado, y lo que se guarda como costo es lo que Max escribio.

        El costo se escribe PRIMERO. Si fallara la segunda escritura, el
        producto publicado queda como estaba —con su precio viejo— y el
        costo nuevo esperando: molesto, pero el cliente nunca ve un precio
        que no corresponde. Al reves, publicaria un precio sin costo que lo
        respalde.
      */
      const delFormulario = aFirestore({ ...formulario, fotos, modelos });
      const { publico, costo } = paraGuardar(delFormulario, margen);
      const datos = publico;
      const codigo = formulario.codigo?.trim();
      const original = formulario.codigoOriginal;
      const cambioElCodigo = editando && codigo !== original;

      if (cambioElCodigo) {
        // El codigo es el id del documento: cambiarlo mueve el producto y
        // deja atras los pedidos y los links que apuntaban al viejo.
        const cuantos = pedidos.filter((p) =>
          p.items?.some((i) => i.codigo === original),
        ).length;

        const acepta = await confirmacion.pedir({
          titulo: "Cambiar el código del producto",
          mensaje: `Se va a mover de "${original}" a "${codigo}". El código es el identificador en la base, así que mover el producto deja atrás lo que apuntaba al viejo.`,
          detalles: [
            "Cualquier link al producto con el código viejo deja de funcionar.",
            cuantos > 0
              ? `${cuantos} pedido${cuantos === 1 ? "" : "s"} ya hecho${cuantos === 1 ? "" : "s"} guarda el código viejo.`
              : "Ningún pedido hecho lo referencia.",
          ],
          textoConfirmar: "Mover el producto",
          peligro: true,
        });

        if (!acepta) {
          setGuardando(false);
          return;
        }

        await guardarCosto(codigo, costo);
        await renombrarProducto(original, codigo, datos);
        // El costo viejo queda huerfano: su producto ya no existe.
        await borrarCosto(original);
      } else if (editando) {
        await guardarCosto(codigo, costo);
        await actualizarProducto(codigo, datos);
      } else {
        // El codigo es obligatorio en el formulario, asi que siempre hay
        // con que guardar el costo.
        await guardarCosto(codigo, costo);
        await crearProducto(datos, codigo || null);
      }

      await publicarCambioDeCatalogo();
      await cargar();
      cerrarModal();
    } catch (error) {
      console.error("Error guardando el producto:", error);
      /*
        El mensaje de `paraGuardar` sale tal cual: dice exactamente qué
        pasó —no se pudo leer el margen— y qué hacer. Un "revisá la
        conexión" ahí mandaría a buscar el problema al lugar equivocado.
      */
      setErrorModal(
        error.code === "codigo-ocupado"
          ? "Ya existe un producto con ese código. Elegí otro."
          : error.code === "sin-margen"
            ? error.message
            : "No se pudo guardar. Revisá la conexión y probá de nuevo.",
      );
    } finally {
      setGuardando(false);
    }
  };

  const borrarUno = async (codigo) => {
    const nombre =
      productos.find((p) => p.codigo === codigo)?.nombre ??
      productos.find((p) => p.codigo === codigo)?.nombre ??
      codigo;

    const acepta = await confirmacion.pedir({
      titulo: "Eliminar el producto",
      // El nombre va en el mensaje: en una tabla de 300 filas conviene saber
      // cual se esta por borrar antes de confirmar.
      mensaje: `"${nombre}" se borra de la base y no se puede recuperar.`,
      detalles: [
        "Si solo querés que deje de venderse, usá Ocultar: se puede volver atrás.",
      ],
      textoConfirmar: "Eliminar",
      peligro: true,
    });
    if (!acepta) return;
    try {
      await eliminarProducto(codigo);
      await publicarCambioDeCatalogo();
      setSeleccion(new Set());
      await cargar();
    } catch (error) {
      console.error("Error eliminando el producto:", error);
    }
  };

  const filtrados = useMemo(
    () => filtrarProductos(productos, filtros),
    [productos, filtros],
  );

  const cuentaProductos = useMemo(
    () => contarEstadosProducto(productos),
    [productos],
  );
  const categorias = useMemo(() => categoriasPresentes(productos), [productos]);
  const marcas = useMemo(() => marcasPresentes(productos), [productos]);

  const cambiarFiltro = (campo, valor) =>
    setFiltros((actual) => ({ ...actual, [campo]: valor }));

  // Al cambiar un filtro, lo que estaba seleccionado puede dejar de estar a
  // la vista. Limpiar la seleccion evita aplicar una accion en lote a
  // productos que el dueno ya no ve.
  const cambiarFiltroYLimpiar = (campo, valor) => {
    setSeleccion(new Set());
    cambiarFiltro(campo, valor);
  };

  const alternar = (codigo) =>
    setSeleccion((actual) => {
      const nueva = new Set(actual);
      if (nueva.has(codigo)) nueva.delete(codigo);
      else nueva.add(codigo);
      return nueva;
    });

  // Selecciona los que se están viendo, no los 321: si hay una búsqueda
  // activa, "todos" significa los que coinciden.
  const alternarTodos = (elegirTodos) =>
    setSeleccion(
      elegirTodos ? new Set(filtrados.map((p) => p.codigo)) : new Set(),
    );

  const aplicarEstado = async (estado) => {
    setEnLote(true);
    try {
      await actualizarEstados([...seleccion], estado);
      await publicarCambioDeCatalogo();
      setSeleccion(new Set());
      await cargar();
    } catch (error) {
      console.error("Error actualizando los estados:", error);
    } finally {
      setEnLote(false);
    }
  };

  const borrarSeleccion = async () => {
    const cuantos = seleccion.size;

    const acepta = await confirmacion.pedir({
      titulo:
        cuantos === 1 ? "Eliminar 1 producto" : `Eliminar ${cuantos} productos`,
      mensaje: "Se borran de la base y no se pueden recuperar.",
      detalles: [
        "Si solo querés que dejen de venderse, usá Ocultar: se puede volver atrás.",
      ],
      textoConfirmar: cuantos === 1 ? "Eliminar" : `Eliminar ${cuantos}`,
      peligro: true,
    });
    if (!acepta) return;

    setEnLote(true);
    try {
      await eliminarProductos([...seleccion]);
      await publicarCambioDeCatalogo();
      setSeleccion(new Set());
      await cargar();
    } catch (error) {
      console.error("Error eliminando los productos:", error);
    } finally {
      setEnLote(false);
    }
  };

  /*
    Las tres de abajo actualizan el estado local primero y escriben despues.

    Recargar todo tras cada cambio tardaria y, peor, le volaria al dueno lo
    que esta escribiendo en otra nota: cada fila guarda su texto en estado
    local. Si la escritura falla se recarga, que es la unica forma de volver
    a la verdad.
  */
  const guardarNotaMensaje = async (id, nota) => {
    setMensajes((actual) =>
      actual.map((m) => (m.id === id ? { ...m, nota } : m)),
    );
    try {
      await actualizarMensaje(id, { nota });
    } catch {
      await cargar();
    }
  };

  const alternarLeido = async (id, leido) => {
    try {
      await marcarMensajeComoLeido(id, !leido);
      await cargar();
    } catch (error) {
      console.error("Error cambiando el estado del mensaje:", error);
    }
  };

  const borrarMensaje = async (id) => {
    const acepta = await confirmacion.pedir({
      titulo: "Eliminar el mensaje",
      mensaje: "No se puede recuperar.",
      textoConfirmar: "Eliminar",
      peligro: true,
    });
    if (!acepta) return;
    try {
      await eliminarMensaje(id);
      await cargar();
    } catch (error) {
      console.error("Error eliminando el mensaje:", error);
    }
  };

  const pedidosFiltrados = useMemo(
    () => filtrarPedidos(pedidos, {
      estado: filtroEstado,
      texto: filtroTexto,
      tipo: filtroTipo,
    }),
    [pedidos, filtroEstado, filtroTexto, filtroTipo],
  );
  const cuentaPedidos = useMemo(() => contarPorEstado(pedidos), [pedidos]);

  const sinLeer = mensajes.filter((m) => !m.leido).length;
  // Pedidos que todavia piden algo: nuevo, contactado o pagado.
  const abiertos = pedidos.filter(estaAbierto).length;

  if (authLoading || cargando) {
    return <div className="loader-container">Cargando panel...</div>;
  }
  if (!isAdmin) return null;

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h2>Panel de administración</h2>
        <div className="admin-tabs">
          {PESTANAS.map((p) => (
            <button
              key={p.clave}
              type="button"
              className={`admin-tab ${pestana === p.clave ? "active" : ""}`}
              onClick={() => setPestana(p.clave)}
            >
              {p.etiqueta}
              {p.clave === "mensajes" && sinLeer > 0 && ` (${sinLeer})`}
              {p.clave === "pedidos" && abiertos > 0 && ` (${abiertos})`}
            </button>
          ))}
        </div>
      </div>

      {/*
        EL MARGEN EN CERO ROMPE TODO LO QUE PUBLIQUE UN PRECIO, así que se
        avisa arriba de todo y no adentro de la pantalla donde se note.

        Pasa por dos caminos: la lectura de `config/margen` falló, o
        nunca se guardó uno. Con cero, guardar un producto o subir una
        lista publicaría el costo del negocio; las dos cosas ahora se
        niegan a escribir, pero el panel queda a medias y hay que saber
        por qué.
      */}
      {!cargando && !margenValidoParaPublicar(margen) && (
        <p className="admin-sin-margen" role="alert">
          <strong>El margen está en cero.</strong> Mientras siga así no se
          pueden guardar productos ni subir la lista: los precios saldrían al
          costo. Ponelo en la pestaña{" "}
          <button type="button" onClick={() => setPestana("precios")}>
            Precios
          </button>
          .
        </p>
      )}

      {pestana === "productos" && (
        <>
          <div className="admin-actions-bar">
            {/* Exporta los activos con los precios que la tienda ofrece de
                verdad, no los campos crudos. */}
            <button
              type="button"
              className="boton boton-secundario"
              onClick={() => descargarCsv(productos)}
              disabled={productos.length === 0}
              title="Descargar los productos activos en CSV"
            >
              <Download size={18} />
              Descargar CSV
            </button>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => abrirModal()}
            >
              <Plus size={18} />
              Agregar producto
            </button>
          </div>

          <FiltrosProductosAdmin
            filtros={filtros}
            onFiltro={cambiarFiltroYLimpiar}
            onLimpiar={() => {
              setSeleccion(new Set());
              setFiltros(FILTROS_VACIOS);
            }}
            cuenta={cuentaProductos}
            categorias={categorias}
            marcas={marcas}
            visibles={filtrados.length}
          />

          <div className="admin-products">
            <TablaProductos
              productos={filtrados}
              seleccion={seleccion}
              onAlternar={alternar}
              onAlternarTodos={alternarTodos}
              onEditar={abrirModal}
              onEliminar={borrarUno}
            />
          </div>

          <BarraSeleccion
            cantidad={seleccion.size}
            trabajando={enLote}
            onEstado={aplicarEstado}
            onEliminar={borrarSeleccion}
            onLimpiar={() => setSeleccion(new Set())}
          />
        </>
      )}

      {pestana === "pedidos" && (
        <>
          {/* Baja lo que se esta viendo, no todo: la lista ya viene filtrada
              por la pantalla, asi que "abiertos" baja los abiertos. Exportar
              siempre el total obligaria a filtrar de nuevo en Excel. */}
          <div className="admin-actions-bar">
            <button
              type="button"
              className="boton boton-secundario"
              onClick={() => descargarPedidos(pedidosFiltrados, filtroEstado)}
              disabled={pedidosFiltrados.length === 0}
              title="Baja los pedidos que estás viendo, en un archivo que Excel abre directo"
            >
              <Download size={18} />
              Descargar Excel
            </button>

            {/*
              Cargar a mano arranca por el CLIENTE y no por el pedido: un
              pedido sin cliente no se puede atender —no hay a quién
              llamar—, así que el primer paso es siempre elegir a la
              persona. El botón lleva a la agenda, que es donde está.
            */}
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setPestana("clientes")}
              title="Para alguien que te escribió por fuera de la página"
            >
              <Plus size={18} />
              Cargar un pedido a mano
            </button>
          </div>

          <FiltrosPedidos
            estado={filtroEstado}
            tipo={filtroTipo}
            onTipo={setFiltroTipo}
            onEstado={setFiltroEstado}
            texto={filtroTexto}
            onTexto={setFiltroTexto}
            cuenta={cuentaPedidos}
            visibles={pedidosFiltrados.length}
          />
          <div className="admin-products">
            {/* La tabla es para mirar: el estado y la nota se editan en
                Gestionar, que es donde esta todo lo del pedido junto. */}
            {/* Los PUBLICADOS y no los de costo: lo que se cotiza en un
                presupuesto es lo que va a pagar el cliente. */}
            <TablaPedidos
              pedidos={pedidosFiltrados}
              productos={publicados}
              onCancelar={cancelarPedido}
              onEliminar={eliminarPedido}
            />
          </div>
        </>
      )}

      {/*
        Los pedidos se le pasan ya cargados: el panel los lee para la
        pestaña de Pedidos, y volver a pedirlos seria la misma consulta del
        historial entero por segunda vez.
      */}
      {pestana === "clientes" && <PanelClientes pedidos={pedidos} />}

      {pestana === "mensajes" && (
        <div className="admin-products">
          <TablaMensajes
            mensajes={mensajes}
            onAlternarLeido={alternarLeido}
            onNota={guardarNotaMensaje}
            onEliminar={borrarMensaje}
          />
        </div>
      )}

      {/* El modo presupuesto va ARRIBA: mientras esta prendido el recargo
          no tiene efecto visible, y eso hay que entenderlo antes de tocar
          porcentajes. */}
      {pestana === "precios" && (
        <>
          <ModoPrecios />
          <RecargoEditor
            costos={costos}
            publicados={publicados}
            onAplicado={cargar}
          />
        </>
      )}

      {pestana === "lista" && (
        <ListaPreciosPanel
          productos={productos}
          margen={margen}
          onAplicado={async () => {
            /*
              El catalogo cacheado de cada visitante dura media hora: sin
              sellarlo, los precios nuevos no se ven del otro lado hasta
              que venza, y recargar no alcanza.
            */
            await publicarCambioDeCatalogo();
            cargar();
          }}
        />
      )}

      <Confirmar
        abierto={Boolean(confirmacion.pedido)}
        {...(confirmacion.pedido ?? {})}
        onConfirmar={confirmacion.confirmar}
        onCancelar={confirmacion.cancelar}
      />

      {modalAbierto && (
        <ProductoModal
          producto={formulario}
          onCampo={cambiarCampo}
          onPresentacion={cambiarPresentacion}
          onModelo={cambiarModelo}
          onModeloPresentacion={cambiarModeloPresentacion}
          onAgregarModelo={agregarModelo}
          onBorrarModelo={borrarModelo}
          onQuitarFoto={quitarFoto}
          onArchivos={agregarArchivos}
          onQuitarArchivo={quitarArchivo}
          onModeloFoto={cambiarFotoModelo}
          esEdicion={editando}
          guardando={guardando}
          error={errorModal}
          onGuardar={guardar}
          onCerrar={cerrarModal}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
