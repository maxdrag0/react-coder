// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";

/*
  La pantalla donde se gestiona un pedido: que costo contra que se cobra,
  editar los renglones, agregar productos, el estado y la nota.

  DOS CATALOGOS, no uno. El publicado dice lo que paga el cliente y es
  publico; los costos son del negocio y viven en su propia coleccion, que
  solo lee el admin. Esta pantalla es la unica de la aplicacion que ve los
  dos juntos, y por eso es la unica que puede mostrar la diferencia.
*/
const obtenerCompraPorId = vi.fn();
const actualizarCompra = vi.fn();
const obtenerProductos = vi.fn();
const obtenerCostos = vi.fn();

vi.mock("@/services/firebase/comprasFirebase", () => ({
  obtenerCompraPorId: (...a) => obtenerCompraPorId(...a),
  actualizarCompra: (...a) => actualizarCompra(...a),
}));

vi.mock("@/services/firebase/productosFirebase", () => ({
  obtenerProductos: (...a) => obtenerProductos(...a),
}));

vi.mock("@/services/firebase/costosFirebase", () => ({
  obtenerCostos: (...a) => obtenerCostos(...a),
}));

const { default: GestionarPedido } =
  await import("@/pages/Admin/GestionarPedido");

// El catalogo publicado: estos precios son los que ve el cliente.
const CATALOGO = [
  {
    codigo: "A12",
    nombre: "Artemisa",
    estado: "activo",
    presentaciones: { unitario: { precio: 14000 } },
  },
  {
    codigo: "C3",
    nombre: "Candela de 10 tiros",
    estado: "activo",
    presentaciones: { unitario: { precio: 5600 } },
  },
];

// Lo que sale cada cosa. Mismo formato, otra coleccion.
const COSTOS = new Map([
  ["A12", { presentaciones: { unitario: { precio: 10000 } }, modelos: null }],
  ["C3", { presentaciones: { unitario: { precio: 4000 } }, modelos: null }],
]);

const PEDIDO = {
  id: "ORD-1",
  date: "2026-11-16T12:00:00.000Z",
  estado: "nuevo",
  nota: "",
  total: 28000,
  buyer: { name: "Ana Perez", email: "ana@mail.com", telefono: "1123456789" },
  envio: { direccion: "San Martin 742", ciudad: "Cordoba" },
  items: [
    {
      codigo: "A12",
      nombre: "Artemisa",
      unidad: "unitario",
      modelo: null,
      cantidad: 2,
      precioUnidad: 14000,
      subtotal: 28000,
    },
  ],
};

const montar = async (pedido = PEDIDO) => {
  obtenerCompraPorId.mockResolvedValue(pedido);
  obtenerProductos.mockResolvedValue({ items: CATALOGO });
  obtenerCostos.mockResolvedValue(COSTOS);

  render(
    <MemoryRouter initialEntries={["/admin/pedido/ORD-1"]}>
      <Routes>
        <Route path="/admin/pedido/:id" element={<GestionarPedido />} />
      </Routes>
    </MemoryRouter>,
  );

  await waitFor(() =>
    expect(screen.getByText("Ana Perez")).toBeInTheDocument(),
  );
};

const fila = () => screen.getAllByRole("row")[1];
const cantidad = () => screen.getByLabelText(/cantidad de artemisa/i);
const precioPagina = () =>
  screen.getByLabelText(/precio de pagina de artemisa/i);
const guardar = () => screen.getByRole("button", { name: /guardar/i });
const cuenta = () => screen.getByTestId("cuenta");

beforeEach(() => {
  obtenerCompraPorId.mockReset();
  actualizarCompra.mockReset().mockResolvedValue(undefined);
  obtenerProductos.mockReset();
  obtenerCostos.mockReset();
});

describe("GestionarPedido: lo que muestra", () => {
  it("el cliente y adonde se manda", async () => {
    await montar();
    expect(screen.getByText(/San Martin 742/)).toBeInTheDocument();
  });

  it("el costo del renglon, que sale de la coleccion de costos", async () => {
    await montar();
    expect(within(fila()).getByText(/10\.000/)).toBeInTheDocument();
  });

  it("el costo NO sale del catalogo publicado", async () => {
    /*
      Si lo leyera de ahi, la columna Costo mostraria el precio de venta y
      la diferencia daria cero: el panel dejaria de servir para lo unico
      que hace.
    */
    await montar();
    expect(within(fila()).queryByText(/14\.000/)).toBeNull();
  });

  it("y lo que paga el cliente, que sale del pedido", async () => {
    await montar();
    expect(precioPagina()).toHaveValue(14000);
  });

  it("las tres sumas: costo, pagina y diferencia", async () => {
    await montar();
    expect(within(cuenta()).getByText(/20\.000/)).toBeInTheDocument();
    expect(within(cuenta()).getByText(/28\.000/)).toBeInTheDocument();
    // Exacto: /8\.000/ tambien matchea los 28.000 de la columna de al lado.
    expect(
      within(cuenta()).getByText((t) => t.trim() === "$8.000"),
    ).toBeInTheDocument();
    expect(within(cuenta()).getByText(/40\s*%/)).toBeInTheDocument();
  });
});

describe("GestionarPedido: editar", () => {
  it("cambiar la cantidad rehace las sumas", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.clear(cantidad());
    await usuario.type(cantidad(), "3");

    await waitFor(() =>
      expect(within(cuenta()).getByText(/42\.000/)).toBeInTheDocument(),
    );
  });

  it("cambiar el precio de pagina a mano rehace la diferencia", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.clear(precioPagina());
    await usuario.type(precioPagina(), "12000");

    await waitFor(() =>
      expect(within(cuenta()).getByText(/24\.000/)).toBeInTheDocument(),
    );
  });

  it("agregar un producto suma un renglon", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.selectOptions(
      screen.getByLabelText(/producto a agregar/i),
      "C3",
    );
    await usuario.click(screen.getByRole("button", { name: /^agregar$/i }));

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("no deja borrar el ultimo renglon", async () => {
    await montar();
    expect(screen.getByRole("button", { name: /eliminar/i })).toBeDisabled();
  });

  it("guarda los renglones, el total y la marca de editado", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.clear(cantidad());
    await usuario.type(cantidad(), "3");
    await usuario.click(guardar());

    await waitFor(() => expect(actualizarCompra).toHaveBeenCalled());
    const [id, campos] = actualizarCompra.mock.calls[0];
    expect(id).toBe("ORD-1");
    expect(campos.total).toBe(42000);
    expect(campos.items[0].cantidad).toBe(3);
    expect(campos.editado).toBe(true);
  });

  it("sin cambios, el boton de guardar esta apagado", async () => {
    await montar();
    expect(guardar()).toBeDisabled();
  });
});

describe("GestionarPedido: el presupuesto para el cliente", () => {
  it("se puede exportar", async () => {
    await montar();
    expect(
      screen.getByRole("button", { name: /exportar presupuesto/i }),
    ).toBeEnabled();
  });

  it("baja un archivo con el numero de pedido en el nombre", async () => {
    const usuario = userEvent.setup();
    await montar();

    const enlaces = [];
    const crear = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((etiqueta) => {
      const nodo = crear(etiqueta);
      if (etiqueta === "a") {
        nodo.click = () => enlaces.push(nodo.download);
      }
      return nodo;
    });
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();

    await usuario.click(
      screen.getByRole("button", { name: /exportar presupuesto/i }),
    );

    expect(enlaces[0]).toMatch(/^presupuesto-ORD-1-/);
    document.createElement.mockRestore();
  });
});

describe("GestionarPedido: estado y nota", () => {
  it("el estado se cambia desde aca", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.selectOptions(screen.getByLabelText(/estado/i), "confirmado");

    await waitFor(() =>
      expect(actualizarCompra).toHaveBeenCalledWith("ORD-1", {
        estado: "confirmado",
      }),
    );
  });

  it("la nota se escribe y se guarda al salir del campo", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(screen.getByLabelText(/notas/i), "Llamar a las 18");
    await usuario.tab();

    await waitFor(() =>
      expect(actualizarCompra).toHaveBeenCalledWith("ORD-1", {
        nota: "Llamar a las 18",
      }),
    );
  });
});

describe("GestionarPedido: casos de borde", () => {
  it("un producto que ya no esta en el catalogo no rompe la pantalla", async () => {
    await montar({
      ...PEDIDO,
      items: [{ ...PEDIDO.items[0], codigo: "BORRADO" }],
    });
    expect(screen.getByText(/sin costo/i)).toBeInTheDocument();
  });

  it("un pedido que no existe lo dice", async () => {
    obtenerCompraPorId.mockResolvedValue(null);
    obtenerProductos.mockResolvedValue({ items: CATALOGO });
    obtenerCostos.mockResolvedValue(COSTOS);

    render(
      <MemoryRouter initialEntries={["/admin/pedido/NADA"]}>
        <Routes>
          <Route path="/admin/pedido/:id" element={<GestionarPedido />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(
        screen.getByText(/no encontramos ese pedido/i),
      ).toBeInTheDocument(),
    );
  });
});
