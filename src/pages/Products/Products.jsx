import { PuffLoader } from "react-spinners";
import { useMemo } from "react";
import {
  useParams,
  useSearchParams,
  useNavigate,
  Link,
} from "react-router-dom";
import { X } from "lucide-react";
import ItemListContainer from "../../components/ItemListContainer/ItemListContainer";
import FiltrosProductos from "../../components/FiltrosProductos/FiltrosProductos";
import AvisoPrecios from "@/components/common/AvisoPrecios/AvisoPrecios";
import { useProducts } from "../../hooks/useProducts";
import { precioMinimo } from "../../constants/unidades";
import { SIN_MARCA } from "../../constants/marcas";
import { seMuestra } from "../../constants/estadoProducto";
import {
  categoriasConProductos,
  deLaCategoria,
} from "../../constants/categoriasConProductos";
import "./Products.css";

const coincideTexto = (item, busqueda) => {
  if (!busqueda) return true;
  const q = busqueda.toLowerCase();
  return (
    (item.nombre || "").toLowerCase().includes(q) ||
    (item.categoria || "").toLowerCase().includes(q) ||
    (item.marca || "").toLowerCase().includes(q)
  );
};

// Un producto sin precio no se oculta por el filtro de precio.
// Con modelos se mira el piso del rango: el producto entra si su modelo mas
// barato entra.
const coincidePrecio = (item, tope) => {
  const precio = precioMinimo(item);
  return precio === null || precio <= tope;
};

const marcaDe = (item) => item.marca || SIN_MARCA;

function Products() {
  const { category } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  /*
    TODOS LOS FILTROS SALEN DE LA URL, y ninguno vive en estado local.

    La búsqueda ya era así: antes había una copia en estado local,
    sincronizada con un efecto, porque esta pantalla tenía su propio campo;
    sin ese campo, la copia solo podía quedar desincronizada.

    Las marcas y el tope de precio se mudaron acá por otra razón. En estado
    local se perdían al salir de la página: entrar a un producto y volver
    devolvía el catálogo entero, y había que tildar todo de nuevo. En la
    URL, volver es volver a la misma pantalla —el detalle guarda esta URL
    completa para su botón de atrás—, y de paso un filtro se puede pasar
    por WhatsApp.

    Y resuelve la otra mitad del pedido sin código extra: el menú PRODUCTOS
    apunta a /products pelado, así que entrar por ahí no trae filtros.
  */
  const busqueda = searchParams.get("search") || "";

  const marcasElegidas = useMemo(() => {
    const crudo = searchParams.get("marcas");
    return crudo ? crudo.split(",").filter(Boolean) : [];
  }, [searchParams]);

  // Un ?hasta= editado a mano no tiene que dejar la grilla vacía: lo que no
  // es un número positivo es "sin tope".
  const topePrecio = useMemo(() => {
    const crudo = Number(searchParams.get("hasta"));
    return Number.isFinite(crudo) && crudo > 0 ? crudo : null;
  }, [searchParams]);

  /*
    Siempre con replace: cada tilde de marca y cada arrastre del slider
    serían una entrada de historial, y el botón atrás del navegador tendría
    que deshacerlas una por una antes de salir de la página.
  */
  const cambiarFiltro = (clave, valor) =>
    setSearchParams(
      (actual) => {
        const proximo = new URLSearchParams(actual);
        if (valor) proximo.set(clave, valor);
        else proximo.delete(clave);
        return proximo;
      },
      { replace: true },
    );

  /*
    El catálogo entero de una, SIN pedirle la categoría a Firestore.

    Dos razones. El filtro corre en el cliente, así que con paginado el
    buscador solo veía la primera página. Y el panel de filtros tiene que
    saber qué categorías tienen algo cargado para no ofrecer las que no:
    pidiendo una sola categoría no hay manera de saberlo.

    No cuesta lecturas: pega en la misma entrada de caché que llena la
    portada, así que moverse entre categorías pasó de una vuelta al catálogo
    por categoría a una sola por sesión.
  */
  const { items, loading } = useProducts(undefined, { traerTodo: true });

  // Un producto oculto no existe para la tienda: se va antes de calcular
  // marcas, precio máximo y conteos, para que no infle ningún número.
  const visibles = useMemo(() => items.filter(seMuestra), [items]);

  /*
    Las categorías del panel salen del catálogo y no de la constante: de las
    dieciséis se usan menos de la mitad, así que ofrecerlas todas llenaba el
    filtro de opciones que llevan a "No encontramos nada".

    La elegida va igual aunque esté vacía, para que el panel pueda marcarla
    como activa mientras la cabecera muestra ese nombre.
  */
  const categorias = useMemo(
    () => categoriasConProductos(visibles, category),
    [visibles, category],
  );

  /*
    Lo que mira esta página. El filtro por categoría pasó al cliente junto
    con los demás, así que las marcas, el precio máximo y los conteos se
    calculan sobre el rubro que se está mirando y no sobre todo el catálogo.
  */
  const enCategoria = useMemo(
    () => deLaCategoria(visibles, category),
    [visibles, category],
  );

  const marcas = useMemo(() => {
    const vistas = new Set(enCategoria.map(marcaDe));
    return [...vistas].sort((a, b) =>
      a === SIN_MARCA ? 1 : b === SIN_MARCA ? -1 : a.localeCompare(b),
    );
  }, [enCategoria]);

  const precioMax = useMemo(() => {
    const precios = enCategoria.map(precioMinimo).filter((p) => p !== null);
    return precios.length ? Math.max(...precios) : 0;
  }, [enCategoria]);

  const tope = topePrecio ?? precioMax;

  const filtrados = useMemo(
    () =>
      enCategoria.filter(
        (item) =>
          coincideTexto(item, busqueda) &&
          coincidePrecio(item, tope) &&
          (marcasElegidas.length === 0 ||
            marcasElegidas.includes(marcaDe(item))),
      ),
    [enCategoria, busqueda, marcasElegidas, tope],
  );

  // El conteo por marca aplica los demás filtros pero NO el de marca: así
  // cada casilla dice cuántos productos suma si la tildás, que es lo que
  // uno quiere saber antes de tildarla.
  const conteoMarcas = useMemo(() => {
    const cuenta = {};
    for (const item of enCategoria) {
      if (!coincideTexto(item, busqueda)) continue;
      if (!coincidePrecio(item, tope)) continue;
      const marca = marcaDe(item);
      cuenta[marca] = (cuenta[marca] ?? 0) + 1;
    }
    return cuenta;
  }, [enCategoria, busqueda, tope]);

  const alternarMarca = (marca) => {
    const proximas = marcasElegidas.includes(marca)
      ? marcasElegidas.filter((m) => m !== marca)
      : [...marcasElegidas, marca];
    cambiarFiltro("marcas", proximas.join(","));
  };

  /*
    Limpiar saca TODO, incluida la búsqueda y la categoría: navegar a
    /products deja la URL sin nada, y la barra de arriba se entera sola
    porque lee de ahí.
  */
  const limpiar = () => navigate("/products", { replace: true });

  /*
    Cambiar de categoría se lleva la búsqueda y deja las marcas atrás: las
    marcas de un rubro no son las del otro, y arrastrarlas deja la grilla en
    cero sin que se entienda por qué. La búsqueda sí viaja, porque el campo
    está en la barra de arriba y sigue a la vista.
  */
  const elegirCategoria = (c) => {
    const base = c ? `/products/${encodeURIComponent(c)}` : "/products";
    navigate(busqueda ? `${base}?search=${encodeURIComponent(busqueda)}` : base);
  };

  return (
    <div className="productos contenedor">
      <header className="productos-cabecera">
        <h1>{category || "Todos los productos"}</h1>

        {/*
          NO HAY UN SEGUNDO CAMPO DE BÚSQUEDA. Había uno acá además del de
          la barra de arriba, y los dos buscaban lo mismo: escribir arriba
          llenaba el de abajo, que se lee como si la página se escribiera
          sola.

          Lo que queda es MOSTRAR qué se está buscando, como un filtro
          más, con su forma de sacarlo. La barra de arriba es sticky, así
          que escribir sigue estando a mano desde cualquier punto.
        */}
        {busqueda && (
          <p className="productos-buscando">
            Buscando <strong>«{busqueda}»</strong>
            <button
              type="button"
              className="productos-quitar-busqueda"
              onClick={() => setSearchParams({}, { replace: true })}
              aria-label="Quitar la búsqueda"
            >
              <X size={14} />
            </button>
          </p>
        )}
      </header>

      <div className="productos-cuerpo">
        <aside className="productos-panel">
          <FiltrosProductos
            categorias={categorias}
            categoria={category ?? null}
            onCategoria={elegirCategoria}
            marcas={marcas}
            marcasElegidas={marcasElegidas}
            onMarca={alternarMarca}
            conteoMarcas={conteoMarcas}
            precioMin={0}
            precioMax={precioMax}
            rango={[0, tope]}
            /* En el máximo no es un filtro: sacarlo de la URL deja el link
               limpio para compartir y para volver. */
            onRango={([, max]) =>
              cambiarFiltro("hasta", max >= precioMax ? null : String(max))
            }
            cantidad={filtrados.length}
            onLimpiar={limpiar}
          />
        </aside>

        <div className="productos-resultado">
          {loading && items.length === 0 ? (
            <div className="productos-cargando">
              <PuffLoader
                color="currentColor"
                aria-label="Cargando productos"
              />
              <p>Cargando productos...</p>
            </div>
          ) : (
            <>
              {/* El aviso va arriba de la grilla, al lado de la cuenta:
                  abajo de cien productos no lo lee nadie, y vale para
                  todos los precios de la pantalla. */}
              <div className="productos-encabezado-lista">
                <p className="productos-cuenta">
                  {filtrados.length}{" "}
                  {filtrados.length === 1 ? "producto" : "productos"}
                </p>
                <AvisoPrecios />
              </div>

              {filtrados.length > 0 ? (
                <ItemListContainer items={filtrados} />
              ) : (
                <div className="productos-vacio">
                  <h2>No encontramos nada</h2>
                  <p>Probá con otra palabra o sacá algún filtro.</p>
                  <Link
                    to="/products"
                    className="boton boton-secundario"
                    onClick={limpiar}
                  >
                    Ver todo el catálogo
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Products;
