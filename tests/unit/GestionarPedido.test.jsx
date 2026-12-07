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
const descargarPresupuesto = vi.fn();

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

/*
  La descarga se mockea: el archivo lo cuidan las pruebas de
  exportarPresupuesto, y acá lo que importa es QUE se le pase lo que está
  en pantalla.
*/
vi.mock("@/pages/Admin/exportarPresupuesto", () => ({
  descargarPresupuesto: (...a) => descargarPresupuesto(...a),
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

  /*
    Acotado a la ficha del cliente de la pantalla: el nombre tambien
    aparece en el presupuesto imprimible, que vive en el mismo DOM —oculto
    por CSS y con aria-hidden— para que el boton de PDF tenga algo que
    imprimir. Sin acotar, la busqueda encuentra dos.
  */
  await waitFor(() =>
    expect(
      within(screen.getByTestId("cliente")).getByText("Ana Perez"),
    ).toBeInTheDocument(),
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
  descargarPresupuesto.mockReset();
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

    await usuario.type(screen.getByLabelText(/agregar un producto/i), "candela");
    await usuario.click(within(screen.getByRole("listbox")).getByRole("option", { name: /candela/i }));

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("deja borrar el ultimo renglon", async () => {
    const usuario = userEvent.setup();
    await montar();
    await usuario.click(screen.getByRole("button", { name: /eliminar/i }));
    expect(screen.getAllByRole("row")).toHaveLength(1);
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

describe("GestionarPedido: agregar un producto", () => {
  const buscar = () => screen.getByLabelText(/agregar un producto/i);

  it("el buscador va ARRIBA de la tabla", async () => {
    /*
      Los renglones se suman abajo. Con el control al final, en un pedido de
      quince productos hay que bajar el pedido entero para cargar el
      siguiente.
    */
    await montar();
    const bloque = buscar().closest(".gestion-agregar");
    const tabla = screen.getByRole("table");
    // compareDocumentPosition: 4 = el segundo viene DESPUES del primero.
    expect(bloque.compareDocumentPosition(tabla) & 4).toBeTruthy();
  });

  it("se escribe y se elige: elegir YA lo agrega", async () => {
    /*
      Antes era un select más un botón: desplegar trescientos productos,
      bajar hasta encontrarlo y después confirmar. Dos pasos para algo que
      no tiene nada que confirmar.
    */
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(buscar(), "candela");
    await usuario.click(within(screen.getByRole("listbox")).getByRole("option", { name: /candela/i }));

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("el renglón nuevo entra con el precio publicado de hoy", async () => {
    // La candela se publica a 5.600.
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(buscar(), "candela");
    await usuario.click(within(screen.getByRole("listbox")).getByRole("option", { name: /candela/i }));

    expect(
      screen.getByLabelText(/precio de pagina de candela/i),
    ).toHaveValue(5600);
  });

  it("y se puede agregar el siguiente sin tocar el mouse", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(buscar(), "candela");
    await usuario.keyboard("{ArrowDown}{Enter}");

    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(buscar()).toHaveValue("");
  });
});

describe("GestionarPedido: el subtotal del renglón", () => {
  it("muestra cantidad por precio de página", async () => {
    // 2 x 14.000 = 28.000, sin tener que hacer la cuenta de cabeza.
    await montar();
    expect(within(fila()).getByText("$28.000")).toBeInTheDocument();
  });

  it("se rehace al cambiar la cantidad", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.clear(cantidad());
    await usuario.type(cantidad(), "3");

    await waitFor(() =>
      expect(within(fila()).getByText("$42.000")).toBeInTheDocument(),
    );
  });
});

describe("GestionarPedido: volver", () => {
  it("vuelve a pedidos y no a productos", async () => {
    /*
      ERA EL BUG: el panel guardaba la pestaña en el estado, así que al
      volver arrancaba siempre en Productos. Con cinco pedidos para
      revisar, son cinco veces que hay que buscar la pestaña de nuevo.
    */
    await montar();
    expect(screen.getByRole("link", { name: /volver/i })).toHaveAttribute(
      "href",
      "/admin?tab=pedidos",
    );
  });
});

describe("GestionarPedido: el descuento", () => {
  const descuento = () => screen.getByLabelText(/descuento/i);

  it("baja lo que paga el cliente", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(descuento(), "10");

    // 28.000 - 10% = 25.200
    await waitFor(() =>
      expect(within(cuenta()).getByText(/25\.200/)).toBeInTheDocument(),
    );
  });

  it("y achica la diferencia, que es el dato por el que existe la pantalla", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(descuento(), "10");

    // pagina 25.200 - costo 20.000 = 5.200, contra 8.000 sin descuento.
    await waitFor(() =>
      expect(
        within(cuenta()).getByText((t) => t.trim() === "$5.200"),
      ).toBeInTheDocument(),
    );
  });

  it("se guarda con los renglones", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(descuento(), "10");
    await usuario.click(guardar());

    await waitFor(() => expect(actualizarCompra).toHaveBeenCalled());
    const [, campos] = actualizarCompra.mock.calls[0];
    expect(campos.descuento).toBe(10);
    // El total guardado es el que la persona va a pagar.
    expect(campos.total).toBe(25200);
  });

  it("si te deja perdiendo, lo avisa", async () => {
    /*
      Un descuento grande sobre un margen chico termina en una venta a
      pérdida, y el número solo no alcanza para darse cuenta: "$-2.000" en
      el mismo gris que el resto se lee igual que cualquier otra cifra.
      Acá se decide ceder o no, así que la advertencia va donde está la
      cuenta.
    */
    const usuario = userEvent.setup();
    await montar();

    // costo 20.000; pagina 28.000 - 50% = 14.000.
    await usuario.type(descuento(), "50");

    await waitFor(() =>
      expect(within(cuenta()).getByRole("alert")).toHaveTextContent(
        /perd|pérdida/i,
      ),
    );
  });

  it("y el número queda marcado como negativo", async () => {
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(descuento(), "50");

    await waitFor(() =>
      expect(
        within(cuenta()).getByText((t) => t.trim() === "-$6.000"),
      ).toBeInTheDocument(),
    );
  });

  it("con la diferencia en cero también avisa: trabajar gratis no es vender", async () => {
    const usuario = userEvent.setup();
    await montar();

    // 28.000 - 28,6% ≈ 20.000, el costo exacto.
    await usuario.clear(precioPagina());
    await usuario.type(precioPagina(), "10000");

    await waitFor(() =>
      expect(within(cuenta()).getByRole("alert")).toBeInTheDocument(),
    );
  });

  it("sin descuento y con ganancia no molesta con avisos", async () => {
    await montar();
    expect(within(cuenta()).queryByRole("alert")).toBeNull();
  });

  it("viaja al presupuesto que se descarga", async () => {
    /*
      El archivo en sí lo cuida exportarPresupuesto, que tiene sus propias
      pruebas. Lo que importa acá es que el descuento de la pantalla llegue
      hasta ahí: sin esto, el cliente recibe un presupuesto sin el descuento
      que se le prometió.
    */
    const usuario = userEvent.setup();
    await montar();

    await usuario.type(descuento(), "10");
    await usuario.click(
      screen.getByRole("button", { name: /^excel$/i }),
    );

    expect(descargarPresupuesto).toHaveBeenCalled();
    expect(descargarPresupuesto.mock.calls[0][0].descuento).toBe(10);
  });
});

describe("GestionarPedido: confirmar el presupuesto", () => {
  it("un presupuesto se puede confirmar", async () => {
    await montar({ ...PEDIDO, presupuesto: true });
    expect(
      screen.getByRole("button", { name: /confirmar como pedido/i }),
    ).toBeInTheDocument();
  });

  it("un pedido ya confirmado no vuelve a confirmarse", async () => {
    // Ya tiene su precio acordado: volver a confirmarlo no significa nada.
    await montar({ ...PEDIDO, presupuesto: false });
    expect(
      screen.queryByRole("button", { name: /confirmar como pedido/i }),
    ).toBeNull();
  });

  it("congela los precios y deja de ser presupuesto", async () => {
    /*
      ES EL PUNTO DE CONFIRMAR: un presupuesto flota con los precios de
      hoy, un pedido tiene el precio que se acordó.
    */
    const usuario = userEvent.setup();
    await montar({ ...PEDIDO, presupuesto: true });

    await usuario.click(
      screen.getByRole("button", { name: /confirmar como pedido/i }),
    );

    await waitFor(() => expect(actualizarCompra).toHaveBeenCalled());
    const [, campos] = actualizarCompra.mock.calls[0];
    expect(campos.presupuesto).toBe(false);
    expect(campos.estado).toBe("confirmado");
    expect(campos.items[0].precioUnidad).toBe(14000);
    expect(campos.confirmadoEn).toBeTruthy();
  });

  it("NO crea otro pedido: escribe sobre el mismo", async () => {
    /*
      Dos documentos serían dos ids para la misma venta y dos historiales
      que pueden divergir.
    */
    const usuario = userEvent.setup();
    await montar({ ...PEDIDO, presupuesto: true });

    await usuario.click(
      screen.getByRole("button", { name: /confirmar como pedido/i }),
    );

    await waitFor(() => expect(actualizarCompra).toHaveBeenCalled());
    expect(actualizarCompra.mock.calls[0][0]).toBe("ORD-1");
  });

  it("con cambios sin guardar, primero hay que guardar", async () => {
    // Confirmar lo que no está guardado dejaría el documento y la pantalla
    // diciendo cosas distintas.
    const usuario = userEvent.setup();
    await montar({ ...PEDIDO, presupuesto: true });

    await usuario.clear(cantidad());
    await usuario.type(cantidad(), "3");

    expect(
      screen.getByRole("button", { name: /confirmar como pedido/i }),
    ).toBeDisabled();
  });

  it("si falta cotizar un renglón lo dice y no confirma", async () => {
    const usuario = userEvent.setup();
    await montar({
      ...PEDIDO,
      presupuesto: true,
      items: [
        {
          codigo: "BORRADO",
          nombre: "Ya no está",
          unidad: "unitario",
          modelo: null,
          cantidad: 1,
        },
      ],
    });

    await usuario.click(
      screen.getByRole("button", { name: /confirmar como pedido/i }),
    );

    /*
      Por texto y no por rol: un renglón sin cotizar deja la diferencia en
      cero, así que la advertencia de venta a pérdida también está en
      pantalla y las dos son alertas.
    */
    expect(await screen.findByText(/falta cotizar/i)).toBeInTheDocument();
    expect(actualizarCompra).not.toHaveBeenCalled();
  });
});

describe("GestionarPedido: el presupuesto para el cliente", () => {
  it("se puede bajar el Excel", async () => {
    await montar();
    expect(
      screen.getByRole("button", { name: /^excel$/i }),
    ).toBeEnabled();
  });

  it("le pasa los renglones COMO ESTAN EN PANTALLA", async () => {
    /*
      Y no los guardados: la pantalla edita cantidades y precios, y un
      presupuesto que no coincide con lo que se está mirando es peor que no
      mandarlo. El nombre del archivo y su contenido los cuidan las pruebas
      de exportarPresupuesto.
    */
    const usuario = userEvent.setup();
    await montar();

    await usuario.clear(cantidad());
    await usuario.type(cantidad(), "5");
    await usuario.click(
      screen.getByRole("button", { name: /^excel$/i }),
    );

    const [pedidoPasado, itemsPasados] = descargarPresupuesto.mock.calls[0];
    expect(pedidoPasado.id).toBe("ORD-1");
    expect(itemsPasados[0].cantidad).toBe(5);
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
