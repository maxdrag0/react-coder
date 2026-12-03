// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

/*
  LA AGENDA DEL PANEL y el pedido cargado a mano.

  La mitad de las ventas entra por WhatsApp: esa persona no armó un carrito
  y puede no tener cuenta. Acá se la busca o se la carga, y se le abre un
  pedido vacío que después se completa en la pantalla de gestionar.
*/
const obtenerUsuarios = vi.fn();
const obtenerClientes = vi.fn();
const guardarCliente = vi.fn();
const borrarCliente = vi.fn();
const crearPedidoManual = vi.fn();
const navegar = vi.fn();

vi.mock("../../src/services/firebase/usuariosFirebase", () => ({
  obtenerUsuarios: (...a) => obtenerUsuarios(...a),
}));

vi.mock("../../src/services/firebase/clientesFirebase", () => ({
  obtenerClientes: (...a) => obtenerClientes(...a),
  guardarCliente: (...a) => guardarCliente(...a),
  borrarCliente: (...a) => borrarCliente(...a),
}));

vi.mock("../../src/services/firebase/comprasFirebase", () => ({
  crearPedidoManual: (...a) => crearPedidoManual(...a),
}));

vi.mock("react-router-dom", async (original) => ({
  ...(await original()),
  useNavigate: () => navegar,
}));

const { default: PanelClientes } = await import(
  "../../src/pages/Admin/Clientes/PanelClientes"
);

const CUENTAS = [
  {
    uid: "u1",
    nombre: "Ana Pérez",
    email: "ana@mail.com",
    telefono: "1123456789",
  },
];

const FICHAS = [
  {
    id: "c1",
    nombre: "Beto Gómez",
    telefono: "1198765432",
    direccion: "Rivadavia 100",
    ciudad: "Alta Gracia",
  },
];

const PEDIDOS = [
  {
    id: "ORD-9",
    buyer: { uid: "u1", name: "Ana Pérez" },
    date: "2026-11-20T10:00:00.000Z",
    total: 20000,
    estado: "nuevo",
  },
  {
    id: "MAN-1",
    buyer: { uid: null, clienteId: "c1", name: "Beto Gómez" },
    date: "2026-12-01T10:00:00.000Z",
    total: null,
    presupuesto: true,
    estado: "nuevo",
  },
];

const montar = async (pedidos = PEDIDOS) => {
  render(
    <MemoryRouter>
      <PanelClientes pedidos={pedidos} />
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByText("Ana Pérez")).toBeInTheDocument());
};

const abrir = async (usuario, nombre) =>
  await usuario.click(screen.getByRole("button", { name: nombre }));

beforeEach(() => {
  obtenerUsuarios.mockReset().mockResolvedValue(CUENTAS);
  obtenerClientes.mockReset().mockResolvedValue(FICHAS);
  guardarCliente.mockReset().mockResolvedValue("c2");
  borrarCliente.mockReset().mockResolvedValue(undefined);
  crearPedidoManual.mockReset().mockResolvedValue(undefined);
  navegar.mockReset();
});

describe("PanelClientes: la lista", () => {
  it("muestra las cuentas y las fichas juntas", async () => {
    // Los dos son clientes: verlos en listas separadas obligaría a buscar
    // dos veces a la misma persona.
    await montar();
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText("Beto Gómez")).toBeInTheDocument();
  });

  it("dice de dónde viene cada uno", async () => {
    await montar();
    expect(screen.getByText("Cuenta")).toBeInTheDocument();
    expect(screen.getByText("Ficha")).toBeInTheDocument();
  });

  it("cuenta los pedidos de cada uno", async () => {
    await montar();
    const fila = screen.getByText("Beto Gómez").closest("tr");
    expect(within(fila).getByText("1")).toBeInTheDocument();
  });

  it("el buscador filtra por nombre", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(screen.getByLabelText(/buscar cliente/i), "beto");

    expect(screen.queryByText("Ana Pérez")).toBeNull();
    expect(screen.getByText("Beto Gómez")).toBeInTheDocument();
  });

  it("si fallan las fichas, las cuentas registradas igual se ven", async () => {
    /*
      ERA EL BUG: las dos lecturas iban juntas en un Promise.all, así que
      una que fallara dejaba la agenda VACÍA. Pasó de verdad: la colección
      `clientes` existía en el código antes que su regla en producción, y
      Firestore niega por defecto lo que no tiene regla. El síntoma era una
      pantalla sin nada y sin explicación.
    */
    obtenerClientes.mockRejectedValue(
      Object.assign(new Error("denied"), { code: "permission-denied" }),
    );

    render(
      <MemoryRouter>
        <PanelClientes pedidos={PEDIDOS} />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Ana Pérez")).toBeInTheDocument();
  });

  it("y dice qué parte no pudo leer y por qué", async () => {
    obtenerClientes.mockRejectedValue(
      Object.assign(new Error("denied"), { code: "permission-denied" }),
    );

    render(
      <MemoryRouter>
        <PanelClientes pedidos={PEDIDOS} />
      </MemoryRouter>,
    );

    const aviso = await screen.findByRole("alert");
    expect(aviso).toHaveTextContent(/fichas/i);
    // Y qué hacer: sin esto, "no se pudo leer" manda a reintentar al vacío.
    expect(aviso).toHaveTextContent(/npm run rules/);
  });

  it("al revés también: si fallan las cuentas, las fichas se ven", async () => {
    obtenerUsuarios.mockRejectedValue(new Error("sin red"));

    render(
      <MemoryRouter>
        <PanelClientes pedidos={PEDIDOS} />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Beto Gómez")).toBeInTheDocument();
  });

  it("y por teléfono, que es lo que se tiene a mano del que llama", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(screen.getByLabelText(/buscar cliente/i), "1198");

    expect(screen.queryByText("Ana Pérez")).toBeNull();
  });
});

describe("PanelClientes: la ficha abierta", () => {
  it("se abre JUSTO DEBAJO de su fila, no al final de la lista", async () => {
    /*
      Con treinta clientes, abrir el quinto y tener que bajar hasta el
      final para verlo —y volver a subir— es scroll puro, y en el celular
      es peor.
    */
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Ana Pérez");

    // El botón de la fila, no el título de la ficha: el nombre está en los dos.
    const filaDeAna = screen
      .getByRole("button", { name: "Ana Pérez" })
      .closest("tr");
    const ficha = screen.getByRole("button", { name: /nuevo pedido/i });
    // La ficha vive en la fila siguiente a la de Ana.
    expect(filaDeAna.nextElementSibling.contains(ficha)).toBe(true);
  });

  it("los pedidos arrancan plegados", async () => {
    /*
      Lo que se viene a hacer acá casi siempre es mirar el teléfono o
      abrirle un pedido nuevo; el historial de quien compró quince veces
      empuja todo eso fuera de la pantalla.
    */
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");

    expect(screen.getByRole("button", { name: /pedidos \(1\)/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText("MAN-1")).toBeNull();
  });

  it("y se despliegan desde su encabezado", async () => {
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");
    await usuario.click(screen.getByRole("button", { name: /pedidos \(1\)/i }));

    expect(screen.getByText("MAN-1")).toBeInTheDocument();
  });

  it("muestra los pedidos de esa persona y no los de otra", async () => {
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");
    await usuario.click(screen.getByRole("button", { name: /pedidos \(1\)/i }));

    expect(screen.getByText("MAN-1")).toBeInTheDocument();
    expect(screen.queryByText("ORD-9")).toBeNull();
  });

  it("un presupuesto sin total no muestra cero", async () => {
    // Un cero ahí se lee como "regalado".
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");
    await usuario.click(screen.getByRole("button", { name: /pedidos \(1\)/i }));

    expect(screen.getByText(/a cotizar/i)).toBeInTheDocument();
  });

  it("una ficha se puede editar", async () => {
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");

    expect(screen.getByRole("button", { name: /editar/i })).toBeInTheDocument();
  });

  it("una CUENTA no: sus datos son de esa persona", async () => {
    /*
      Los cambia desde su perfil. Editárselos por atrás dejaría la base
      diciendo una cosa y la pantalla de esa persona otra.
    */
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Ana Pérez");

    expect(screen.queryByRole("button", { name: /editar/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /borrar/i })).toBeNull();
  });
});

describe("PanelClientes: cargar un cliente nuevo", () => {
  it("guarda la ficha con los datos normalizados", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.click(screen.getByRole("button", { name: /cliente nuevo/i }));
    await usuario.type(screen.getByLabelText(/nombre/i), "Carla Díaz");
    await usuario.type(screen.getByLabelText(/teléfono/i), "11 3344-5566");
    await usuario.click(screen.getByRole("button", { name: /guardar/i }));

    await waitFor(() => expect(guardarCliente).toHaveBeenCalled());
    const [id, ficha] = guardarCliente.mock.calls[0];
    expect(id).toBeNull();
    // Del teléfono se guardan solo los dígitos: es lo que abre WhatsApp.
    expect(ficha).toMatchObject({ nombre: "Carla Díaz", telefono: "1133445566" });
  });

  it("sin teléfono no guarda, y lo dice", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.click(screen.getByRole("button", { name: /cliente nuevo/i }));
    await usuario.type(screen.getByLabelText(/nombre/i), "Carla");
    await usuario.click(screen.getByRole("button", { name: /guardar/i }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(guardarCliente).not.toHaveBeenCalled();
  });
});

describe("PanelClientes: el pedido a mano", () => {
  it("lo crea y lleva a gestionarlo", async () => {
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");
    await usuario.click(screen.getByRole("button", { name: /nuevo pedido/i }));

    await waitFor(() => expect(crearPedidoManual).toHaveBeenCalled());
    const [id, pedido] = crearPedidoManual.mock.calls[0];
    expect(id).toMatch(/^MAN-/);
    expect(pedido.buyer.clienteId).toBe("c1");
    expect(pedido.buyer.name).toBe("Beto Gómez");
    // Vacío y como presupuesto: los productos se ponen en la otra pantalla.
    expect(pedido.items).toEqual([]);
    expect(pedido.presupuesto).toBe(true);

    /*
      Y deja dicho de dónde se vino: Volver tiene que caer en la agenda, no
      en Pedidos ni —como pasaba antes— en Productos.
    */
    expect(navegar).toHaveBeenCalledWith(`/admin/pedido/${id}`, {
      state: { volver: "/admin?tab=clientes" },
    });
  });

  it("para una cuenta guarda el uid, así esa persona lo ve", async () => {
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Ana Pérez");
    await usuario.click(screen.getByRole("button", { name: /nuevo pedido/i }));

    await waitFor(() => expect(crearPedidoManual).toHaveBeenCalled());
    expect(crearPedidoManual.mock.calls[0][1].buyer.uid).toBe("u1");
  });

  it("si no se puede crear, lo dice y no navega", async () => {
    crearPedidoManual.mockRejectedValue(new Error("sin permiso"));
    const usuario = userEvent.setup();
    await montar();

    await abrir(usuario, "Beto Gómez");
    await usuario.click(screen.getByRole("button", { name: /nuevo pedido/i }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(navegar).not.toHaveBeenCalled();
  });
});
