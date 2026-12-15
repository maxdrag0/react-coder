import { useRef, useState } from "react";
import { useCart } from "../../contexts/cart/useCart";
import { useAuth } from "../../contexts/auth/useAuth";
import { Button } from "../../components/common/Button/Button";
import CarritoCard from "../../components/CarritoCard/CarritoCard";
import { useNavigate, Link } from "react-router-dom";
import Modal from "../../components/common/Modal/Modal";
import "./Carrito.css";
import { enviarOrden } from "@/services/api/ordenes";
import Reconciliar from "./Reconciliar";
import { usePerfil } from "@/hooks/usePerfil";
import { usePrecios } from "@/contexts/precios/usePrecios";
import { useDatosEnvio } from "./useDatosEnvio";
import DatosEnvio from "./DatosEnvio";
import { formatearTotal } from "@/utils/formatearPrecio";
import { idDePedido } from "@/constants/idPedido";
import VerificacionPendiente from "@/components/auth/VerificacionPendiente/VerificacionPendiente";

function Carrito() {
  const { removeList, cartList, total, actualizarPrecio, deleteItem } =
    useCart();
  const { user, verificado, refrescarVerificacion } = useAuth();
  /*
    Modo presupuesto: no hay total que mostrar y el boton no manda un
    pedido, pide un precio. Decir "Enviar pedido" cuando lo que entra es
    una consulta promete algo que no esta pasando.
  */
  const { sinPrecios } = usePrecios();
  const {
    perfil,
    cargando: cargandoPerfil,
    guardar: guardarPerfil,
  } = usePerfil();

  /*
    Teléfono, dirección y ciudad. Los usuarios que ya existían no tienen
    teléfono, y los que entran con Google tampoco: ahí no hay formulario
    donde pedirlo. Lo que falte se pide acá, antes de dejar mandar el pedido,
    y queda guardado en el perfil para no volver a pedirlo.
  */
  const envio = useDatosEnvio({
    perfil,
    activo: !cargandoPerfil && Boolean(user),
    guardarPerfil,
  });

  const [showModal, setShowModal] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [problemas, setProblemas] = useState([]);
  const [errorEnvio, setErrorEnvio] = useState("");
  const navigate = useNavigate();

  /*
    Un id por INTENTO DE COMPRA, no por request: el reintento despues de la
    pantalla de cambios tiene que pisar el mismo documento. Se renueva cuando
    el pedido entra, asi el siguiente no sobrescribe al anterior (el modal se
    puede cerrar con Escape sin vaciar el carrito).
  */
  const idempotencia = useRef(null);

  /*
    El renglón que el servidor identifica por código + modelo + unidad es el
    mismo que el carrito identifica por su clave. Los tres campos importan:
    comparar solo código y modelo corrige el renglón equivocado cuando el
    mismo producto está en el carrito en dos unidades distintas.
  */
  const claveDe = (p) =>
    cartList.find(
      (i) =>
        i.codigo === p.codigo &&
        (i.modelo ?? null) === (p.modelo ?? null) &&
        i.unidad === p.unidad,
    )?.clave;

  /*
    Aplica lo que el servidor dijo: los precios se corrigen y los renglones
    que ya no se pueden comprar se van. Después el cliente confirma.
  */
  const reconciliar = (lista) => {
    for (const p of lista) {
      const clave = claveDe(p);
      if (!clave) continue;
      if (p.tipo === "precio_cambio") actualizarPrecio(clave, p.ahora);
      else deleteItem(clave);
    }
  };

  /*
    Manda el pedido. Nunca el total: el servidor lo calcula leyendo el
    catálogo, que es lo que impide que un carrito manipulado se cobre solo.
  */
  const mandar = async () => {
    setIsProcessing(true);
    setErrorEnvio("");
    setProblemas([]);

    try {
      /*
        SE PREGUNTA DE NUEVO ANTES DE MANDAR.

        Quien verificó el mail hace un minuto sigue teniendo el token de
        cuando inició sesión, y ahí figura sin verificar: el servidor lo
        rechazaba con 403 aunque el mail estuviera verificado de verdad.
        Cerrar sesión y volver a entrar lo arreglaba, que es exactamente lo
        que no se le puede pedir a alguien con el carrito lleno.

        `refrescarVerificacion` pide un token nuevo, así que después de
        esto el servidor ve lo mismo que Firebase.
      */
      if (!verificado && !(await refrescarVerificacion())) {
        setErrorEnvio(
          "No pudimos confirmar tu email. Abrí el link que te mandamos por correo y probá de nuevo.",
        );
        setIsProcessing(false);
        return;
      }

      const items = cartList.map((i) => ({
        codigo: i.codigo,
        unidad: i.unidad,
        modelo: i.modelo ?? null,
        cantidad: i.cantidad,
        // El precio que el cliente TIENE A LA VISTA. No entra en el total: el
        // servidor lo usa para poder decir qué cambió.
        precioVisto: i.precioElegido,
      }));

      // Corto y legible: se dicta por telefono y entra en el asunto de un
      // mail. Un UUID de 36 caracteres no hace ninguna de las dos.
      idempotencia.current ??= idDePedido("P");

      const { id } = await enviarOrden({
        items,
        ...envio.paraEnviar(),
        idempotencia: idempotencia.current,
      });

      idempotencia.current = null;
      setOrderId(id);
      setShowModal(true);
    } catch (error) {
      if (error.code === "carrito-desactualizado") {
        reconciliar(error.problemas);
        setProblemas(error.problemas);
      } else if (error.code === "sin_telefono") {
        envio.marcarError(
          "telefono",
          "Necesitamos tu teléfono para coordinar el pedido.",
        );
      } else if (error.code === "sin_direccion") {
        // Puede pasar sin que el formulario se equivoque: el perfil se pudo
        // haber editado en otra pestaña.
        envio.marcarError(
          "direccion",
          "Necesitamos tu dirección para el envío.",
        );
      } else {
        console.error("Error al enviar el pedido:", error);
        setErrorEnvio(error.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcesarCompra = async () => {
    if (!user) {
      navigate("/login");
      return;
    }

    // Valida lo que falta y lo guarda en el perfil. Si algo no sirve, no
    // sale el pedido: el servidor lo rechazaría igual.
    if (!(await envio.confirmar())) return;

    await mandar();
  };

  const handleCerrarYFinalizar = () => {
    removeList();
    setShowModal(false);
    navigate("/");
  };

  return (
    <div className="carrito contenedor">
      <h1>Tu carrito</h1>

      {cartList.length === 0 ? (
        <div className="carrito-vacio">
          <h2>Todavía no agregaste productos</h2>
          <p>
            Elegí lo que quieras del catálogo y volvé acá para enviar el pedido.
          </p>
          <Link to="/products" className="boton boton-primario">
            Ver el catálogo
          </Link>
        </div>
      ) : (
        <div className="carrito-grid">
          <div className="carrito-lista">
            {cartList.map((item) => (
              <CarritoCard key={item.clave} item={item} />
            ))}
          </div>

          <aside className="carrito-resumen">
            {problemas.length > 0 && (
              <Reconciliar
                problemas={problemas}
                onConfirmar={() => {
                  setProblemas([]);
                  mandar();
                }}
                onCancelar={() => setProblemas([])}
              />
            )}

            {errorEnvio && (
              <p className="campo-error carrito-error" role="alert">
                {errorEnvio}
              </p>
            )}

            {!sinPrecios && (
              <div className="carrito-total">
                <span>Total</span>
                <strong>{formatearTotal(total)}</strong>
              </div>
            )}

            {envio.falta && <DatosEnvio {...envio} />}

            {/* El servidor rechaza el pedido sin el mail verificado, y hace
                bien: es el único que no se puede saltear. Pero enterarse
                recién al apretar, con el carrito lleno, es maltrato. Acá se
                avisa antes, con el botón para reenviar el correo. */}
            {user && !user.emailVerified && <VerificacionPendiente />}

            <Button
              callback={handleProcesarCompra}
              className="boton-ancho"
              /*
                EL BOTON NO SE APAGA POR FALTA DE VERIFICACION.

                Apagado, la comprobacion que vuelve a preguntarle a
                Firebase no llegaba a correr nunca: quien acababa de
                verificar en otra pestaña se quedaba con el boton muerto y
                sin forma de salir de ahi.

                Ahora se puede apretar siempre. Si de verdad falta
                verificar, el pedido no sale y se explica por que; si ya
                estaba verificado, entra.
              */
              disabled={isProcessing || cargandoPerfil}
            >
              {isProcessing
                ? "Procesando..."
                : sinPrecios
                  ? "Pedir presupuesto"
                  : "Enviar pedido"}
            </Button>

            {/*
              QUE EL ENVÍO NO ESTÁ ADENTRO va primero y en negrita. Es la
              única sorpresa posible de este total: alguien que suma los
              productos y ve el mismo número abajo da por hecho que eso es
              todo lo que va a pagar, y enterarse después —por teléfono,
              con el pedido ya hecho— es la peor forma de enterarse.
            */}
            <p className="carrito-aviso">
              <strong>
                {sinPrecios
                  ? "El presupuesto no incluye el envío."
                  : "El precio no incluye el envío."}
              </strong>{" "}
              {sinPrecios
                ? "Te lo pasamos y coordinamos el pago y el envío o retiro."
                : "Te contactamos para coordinar el pago y el envío o retiro."}
            </p>
          </aside>
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onAccept={handleCerrarYFinalizar}
        tittle="Pedido enviado"
        message={
          <>
            Recibimos tu pedido. <strong>El precio no incluye el envío:</strong>{" "}
            nos ponemos en contacto a la brevedad para coordinar el pago y el
            envío o retiro.
            <br />
            <br />
            <strong>N° de orden:</strong> {orderId}
          </>
        }
      />
    </div>
  );
}

export default Carrito;
