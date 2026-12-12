import { PuffLoader } from "react-spinners";
import { Link } from "react-router-dom";
import ItemListContainer from "@/components/ItemListContainer/ItemListContainer";
import Carrusel from "@/components/Carrusel/Carrusel";
import { useProducts } from "@/hooks/useProducts";
import { seMuestra } from "@/constants/estadoProducto";
import LogoMarca from "@/components/common/LogoMarca/LogoMarca";
import "./Home.css";

const CUANTOS = 12;

function Home() {
  /*
    El catálogo completo y no una página de 8.

    Pedir 8 y filtrar después es el orden equivocado: con 317 productos
    ocultos las primeras 8 estaban todas ocultas y la portada quedaba en
    blanco. Y "más vendidos" ordenaba por `compras` sobre esos 8 documentos,
    elegidos por ID: no era más vendidos, era cualquier cosa.

    No cuesta lecturas extra: pega en la misma entrada de caché que llena
    /products, así que la segunda de las dos páginas que visites es gratis.
  */
  const { items, loading } = useProducts(undefined, { traerTodo: true });

  const destacados = items
    .filter(seMuestra)
    .sort((a, b) => (b.compras || 0) - (a.compras || 0))
    .slice(0, CUANTOS);

  return (
    <div className="home contenedor">
      <Carrusel />

      {/*
        EL BANNER: la marca de un lado; del otro, lo que se toca.

        En escritorio van en la misma fila. Antes el encabezado ocupaba
        una pantalla entera con el logo y dos botones, y dejaba la mitad
        derecha vacía: una portada que arranca con un vacío parece una
        página que no terminó de cargar.

        En celular se apilan solos, que es el único orden que entra.
      */}
      <div className="home-encabezado">
        {/*
          El nombre va dibujado y no escrito. SIGUE SIENDO EL h1 de la
          página: LogoMarca lleva "PiroMAD" en texto adentro —invisible,
          pero ahí—, así que Google y los lectores de pantalla lo leen
          igual. Una imagen suelta sin h1 dejaría la portada sin título.
        */}
        <h1 className="home-titulo">
          <LogoMarca className="home-logo" />
        </h1>

        <div className="home-lado">
          {/*
            La otra mitad de lo que vende esta tienda: no solo cajas
            sueltas, también el show armado. Es lo que responde la
            pregunta de alguien que entra por primera vez y no ve un botón
            de pagar.
          */}
          <section className="home-shows">
            <h2>¿Organizás un evento?</h2>
            <p>
              Armamos shows de fuegos artificiales para casamientos, cumpleaños,
              fiestas de pueblo y eventos de empresa. Contanos qué tenés en
              mente y lo presupuestamos.
            </p>
            <div className="home-acciones">
              <Link to="/contact" className="boton boton-primario">
                Consultar por un show
              </Link>
              <Link to="/contact" className="boton boton-secundario">
                Pedir asesoramiento
              </Link>
            </div>
          </section>
        </div>
      </div>

      <section className="home-seccion">
        <h2>Más vendidos</h2>

        {loading && items.length === 0 ? (
          <div className="home-cargando">
            <PuffLoader color="currentColor" aria-label="Cargando productos" />
            <p>Cargando productos...</p>
          </div>
        ) : destacados.length === 0 ? (
          <div className="home-vacio">
            <p>Todavía no hay productos para mostrar.</p>
            <Link to="/products" className="boton boton-secundario">
              Ver el catálogo
            </Link>
          </div>
        ) : (
          <>
            <ItemListContainer items={destacados} />
            {/* Sin paginar: el catálogo ya está cargado y la portada no es el
                lugar para recorrer 321 productos. */}
            <div className="home-mas">
              <Link to="/products" className="boton boton-secundario">
                Ver todo el catálogo
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default Home;
