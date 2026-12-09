import { useParams } from "react-router-dom";
import { PuffLoader } from "react-spinners";
import { Link } from "react-router-dom";
import ItemDetails from "../../components/ItemDetails/ItemDetails";
import Volver from "@/components/common/Volver/Volver";
import "./ProductDetails.css";
import useProductDetails from "../../hooks/useProductDetails.jsx";

function ProductDetail() {
  const { codigo } = useParams();
  const { itemSeleccionado, loading, error } = useProductDetails(codigo);

  /*
    Lo que falla se cuenta ACÁ MISMO y no mandando a otra pantalla. Antes
    el hook navegaba a /not-found ante cualquier problema, así que un
    producto que no abría se veía como un rebote y el motivo quedaba en la
    consola. Lo que falla puede ser una regla de Firestore, un bloqueador
    de publicidad o la red, y las tres se arreglan distinto.
  */
  return (
    <div className="detalle-pagina">
      {/* Arriba de todo y siempre, incluso mientras carga: es la salida, y
          una salida que aparece recién cuando termina de cargar llega
          tarde. La card de la grilla le pasa por `state` de dónde se vino,
          con los filtros adentro de la URL. */}
      <Volver />

      {loading ? (
        <div className="detalle-cargando">
          <PuffLoader color="currentColor" aria-label="Cargando el producto" />
          {/* Con movimiento reducido la animación se congela en opacidad 0,
              así que el texto es lo único que queda. */}
          <p>Cargando el producto...</p>
        </div>
      ) : error ? (
        <div className="detalle-cargando" role="alert">
          <p>No pudimos cargar este producto.</p>
          <p className="detalle-error-motivo">
            {codigo} · {error.code || error.message}
          </p>
          <Link to="/products" className="boton boton-secundario">
            Ver el catálogo
          </Link>
        </div>
      ) : itemSeleccionado ? (
        <ItemDetails item={itemSeleccionado} />
      ) : (
        <div className="detalle-cargando">
          <p>No encontramos ese producto.</p>
          <Link to="/products" className="boton boton-secundario">
            Ver el catálogo
          </Link>
        </div>
      )}
    </div>
  );
}

export default ProductDetail;
