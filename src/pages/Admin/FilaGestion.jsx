import { Trash2 } from "lucide-react";
import { formatearPrecio } from "@/utils/formatearPrecio";
import { modelosDe } from "@/constants/modelos";
import { nombreDeItem } from "@/constants/renglon";
import { UNIDADES } from "@/constants/unidades";

/*
  Un renglón del pedido, editable.

  Todo se edita en la fila misma, sin modal: cambiar un producto o una
  cantidad son dos clics, y abrir una ventana para cada uno convertiría
  revisar un pedido de cinco renglones en diez ventanas.

  El COSTO es de solo lectura: sale del catálogo y se cambia cargando la
  lista del proveedor, no acá. El precio de PÁGINA sí se escribe: es lo que
  se le va a cobrar a esta persona por este pedido.
*/
const FilaGestion = ({
  item,
  indice,
  productos,
  costo,
  onProducto,
  onModelo,
  onUnidad,
  onCantidad,
  onSalirCantidad,
  onPrecio,
  onQuitar,
}) => {
  const nombre = nombreDeItem(item);
  const producto = productos.find((p) => p.codigo === item.codigo);
  const modelos = modelosDe(producto ?? {});
  const unidades = UNIDADES;

  return (
    <tr>
      <td data-etiqueta="Producto">
        <select
          className="gestion-select"
          value={item.codigo}
          onChange={(e) => onProducto(indice, e.target.value)}
          aria-label={`Producto del renglón ${indice + 1}`}
        >
          {/* El producto del pedido puede ya no estar en el catálogo: si no
              estuviera en la lista, el select mostraría otro y cambiaría el
              renglón sin que nadie lo toque. */}
          {!producto && <option value={item.codigo}>{nombre} (borrado)</option>}
          {productos.map((p) => (
            <option key={p.codigo} value={p.codigo}>
              {p.nombre}
            </option>
          ))}
        </select>

        {modelos.length > 0 && (
          <select
            className="gestion-select"
            value={item.modelo ?? ""}
            onChange={(e) => onModelo(indice, e.target.value)}
            aria-label={`Modelo del renglón ${indice + 1}`}
          >
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.etiqueta}
              </option>
            ))}
          </select>
        )}

        <select
          className="gestion-select"
          value={item.unidad}
          onChange={(e) => onUnidad(indice, e.target.value)}
          aria-label={`Forma de venta del renglón ${indice + 1}`}
        >
          {unidades.map((u) => (
            <option key={u.clave} value={u.clave}>
              {u.etiqueta}
            </option>
          ))}
        </select>
      </td>

      <td data-etiqueta="Cantidad">
        <input
          className="gestion-numero"
          type="number"
          min="1"
          value={item.cantidad}
          onChange={(e) => onCantidad(indice, e.target.value)}
          onBlur={() => onSalirCantidad(indice)}
          aria-label={`Cantidad de ${nombre}`}
        />
      </td>

      <td data-etiqueta="Costo">
        {costo === null ? (
          <em className="gestion-sin-costo">sin costo</em>
        ) : (
          formatearPrecio(costo)
        )}
      </td>

      <td data-etiqueta="Página">
        <input
          className="gestion-numero"
          type="number"
          min="0"
          value={item.precioUnidad ?? 0}
          onChange={(e) => onPrecio(indice, e.target.value)}
          aria-label={`Precio de pagina de ${nombre}`}
        />
      </td>

      {/*
        Cantidad por precio. Es la cuenta que hay que hacer para revisar un
        renglón contra lo que se le dijo al cliente, y hacerla de cabeza por
        cada uno es justo lo que una tabla puede evitar.
      */}
      <td data-etiqueta="Subtotal" className="gestion-subtotal">
        {formatearPrecio((item.precioUnidad ?? 0) * (Number(item.cantidad) || 0))}
      </td>

      <td data-etiqueta="Acciones">
        {/*
          También se puede sacar el último: un pedido a mano nace vacío y
          se arma renglón por renglón, así que quedar en cero es un estado
          intermedio normal. Antes, si el primero que cargabas era el
          equivocado, no lo podías corregir sin agregar otro primero.
        */}
        <button
          type="button"
          className="boton boton-peligro"
          onClick={() => onQuitar(indice)}
          title="Quitar del pedido"
        >
          <Trash2 size={16} />
          Eliminar
        </button>
      </td>
    </tr>
  );
};

export default FilaGestion;
