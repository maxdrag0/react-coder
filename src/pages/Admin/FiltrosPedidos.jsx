import { Search } from "lucide-react";
import { ESTADOS_PEDIDO } from "@/constants/estadoPedido";
import { ABIERTOS, TODOS, PRESUPUESTOS, PEDIDOS } from "./filtrarPedidos";

// "Abiertos" primero y por defecto: lo que el dueño quiere saber al entrar es
// qué le falta hacer, no la lista histórica completa.
const CHIPS = [
  { clave: ABIERTOS, etiqueta: "Abiertos" },
  ...ESTADOS_PEDIDO,
  { clave: TODOS, etiqueta: "Todos" },
];

/*
  El tipo va aparte de los estados: son dos preguntas distintas —"de qué
  tipo" y "qué me falta hacer"— y mezcladas en una fila se leen como si
  fueran excluyentes.

  Son tres y no cambian, así que van como control segmentado: ocupa una
  sola línea hasta en el celular más angosto.
*/
const TIPOS = [
  { clave: TODOS, etiqueta: "Todo" },
  { clave: PRESUPUESTOS, etiqueta: "Presupuestos" },
  { clave: PEDIDOS, etiqueta: "Pedidos" },
];

/*
  EL ORDEN IMPORTA, y en el celular es al revés que en la computadora.

  En el celular el buscador va PRIMERO: con la pantalla angosta, lo que se
  hace casi siempre es buscar un pedido puntual —alguien que llamó—, y
  tenerlo abajo de once chips obliga a scrollear para empezar. El orden
  visual lo da el CSS; acá el buscador va primero también en el marcado,
  que es el orden en que lo recorre el teclado.
*/
const FiltrosPedidos = ({
  estado,
  onEstado,
  tipo = TODOS,
  onTipo,
  texto,
  onTexto,
  cuenta,
  visibles,
}) => (
  <div className="pedidos-filtros">
    <div className="pedidos-buscador">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        placeholder="Nombre, email, teléfono, N° de orden o producto"
        aria-label="Buscar pedidos"
        value={texto}
        onChange={(e) => onTexto(e.target.value)}
      />
    </div>

    {onTipo && (
      <div
        className="pedidos-segmentado"
        role="group"
        aria-label="Presupuestos o pedidos"
      >
        {TIPOS.map((t) => (
          <button
            key={t.clave}
            type="button"
            className={`pedidos-segmento ${tipo === t.clave ? "activo" : ""}`}
            onClick={() => onTipo(t.clave)}
            aria-pressed={tipo === t.clave}
          >
            {t.etiqueta}
            <span
              className={`pedidos-chip-cuenta ${cuenta[t.clave] ? "" : "vacia"}`}
            >
              {cuenta[t.clave] ?? 0}
            </span>
          </button>
        ))}
      </div>
    )}

    {/*
      Los estados son nueve y no entran en una fila del celular. En vez de
      apilarlos en cuatro renglones, se deslizan de costado: el scroll vive
      DENTRO de la tira y no mueve la página, que es lo que molestaba.
    */}
    <div className="pedidos-chips" role="group" aria-label="Filtrar por estado">
      {CHIPS.map((c) => (
        <button
          key={c.clave}
          type="button"
          className={`pedidos-chip ${estado === c.clave ? "activo" : ""}`}
          onClick={() => onEstado(c.clave)}
          aria-pressed={estado === c.clave}
        >
          {c.etiqueta}
          <span
            className={`pedidos-chip-cuenta ${cuenta[c.clave] ? "" : "vacia"}`}
          >
            {cuenta[c.clave] ?? 0}
          </span>
        </button>
      ))}
    </div>

    <p className="pedidos-cuenta">
      {visibles} {visibles === 1 ? "pedido" : "pedidos"}
    </p>
  </div>
);

export default FiltrosPedidos;
