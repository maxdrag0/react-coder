// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

/*
  EL CARRITO ES DE UNA CUENTA, NO DEL NAVEGADOR.

  Vivía en una sola clave de localStorage, "carrito". Dos personas que usan
  la misma máquina —o la misma persona con dos cuentas— compartían el
  carrito: iniciás sesión con otra cuenta y ves los productos que cargó la
  anterior, con su dirección y su teléfono esperando atrás.

  Y al abrirlo, los precios se reponen con los de hoy: lo guardado trae el
  precio del día que se agregó, y un carrito armado antes de separar los
  costos guarda el COSTO.
*/

const obtenerProductosPorCodigo = vi.fn();
let sesion = { user: { uid: "ana" } };

vi.mock("../../src/services/index.js", () => ({
  services: {
    firebase: {
      obtenerProductosPorCodigo: (...a) => obtenerProductosPorCodigo(...a),
    },
  },
}));

vi.mock("../../src/contexts/auth/useAuth", () => ({
  useAuth: () => sesion,
}));

const { default: CartProvider } = await import(
  "../../src/contexts/cart/CartProvider.jsx"
);
const { useCart } = await import("../../src/contexts/cart/useCart.js");

const PRODUCTO = {
  codigo: "A12",
  nombre: "Artemisa",
  presentaciones: { unitario: { precio: 7500 } },
};

const renglon = (extra = {}) => ({
  clave: "A12____unitario",
  codigo: "A12",
  nombre: "Artemisa",
  unidad: "unitario",
  modelo: null,
  cantidad: 2,
  precioElegido: 4950,
  ...extra,
});

// Una sonda: muestra lo que el carrito dice tener.
const Sonda = () => {
  const { cartList, total } = useCart();
  return (
    <div>
      <span data-testid="cuantos">{cartList.length}</span>
      <span data-testid="total">{total}</span>
      <span data-testid="nombres">{cartList.map((i) => i.nombre).join(",")}</span>
    </div>
  );
};

const montar = () =>
  render(
    <CartProvider>
      <Sonda />
    </CartProvider>,
  );

const cuantos = () => Number(screen.getByTestId("cuantos").textContent);
const total = () => Number(screen.getByTestId("total").textContent);

beforeEach(() => {
  localStorage.clear();
  sesion = { user: { uid: "ana" } };
  obtenerProductosPorCodigo.mockReset().mockResolvedValue(PRODUCTO);
});

describe("el carrito guardado es de la cuenta", () => {
  it("lo de una cuenta no se ve desde la otra", async () => {
    localStorage.setItem("carrito:ana", JSON.stringify([renglon()]));
    sesion = { user: { uid: "beto" } };

    montar();

    expect(cuantos()).toBe(0);
  });

  it("cada cuenta conserva el suyo", async () => {
    localStorage.setItem("carrito:ana", JSON.stringify([renglon()]));
    localStorage.setItem(
      "carrito:beto",
      JSON.stringify([
        renglon({ clave: "B7____display", codigo: "B7", nombre: "Bengala" }),
      ]),
    );
    sesion = { user: { uid: "beto" } };

    montar();

    expect(screen.getByTestId("nombres").textContent).toBe("Bengala");
  });

  it("sin sesión el carrito va aparte", async () => {
    sesion = { user: null };
    localStorage.setItem("carrito:ana", JSON.stringify([renglon()]));

    montar();

    expect(cuantos()).toBe(0);
  });

  it("el carrito compartido que quedó de antes NO se adopta", async () => {
    /*
      Adoptarlo seria exactamente el bug: el primero que inicia sesion se
      queda con lo que cargo cualquiera. Se descarta, y encima traia precios
      de antes de separar los costos.
    */
    localStorage.setItem("carrito", JSON.stringify([renglon()]));

    montar();

    expect(cuantos()).toBe(0);
  });

  it("y se borra, para que no quede dando vueltas", async () => {
    localStorage.setItem("carrito", JSON.stringify([renglon()]));

    montar();

    await waitFor(() => expect(localStorage.getItem("carrito")).toBeNull());
  });
});

describe("los precios se reponen al abrir", () => {
  it("usa el precio publicado de hoy y no el guardado", async () => {
    // Guardado: 4.950, que era el costo. Hoy se publica 7.500.
    localStorage.setItem("carrito:ana", JSON.stringify([renglon()]));

    montar();

    await waitFor(() => expect(total()).toBe(15000));
  });

  it("pregunta una sola vez por producto", async () => {
    localStorage.setItem(
      "carrito:ana",
      JSON.stringify([
        renglon(),
        renglon({ clave: "A12____display", unidad: "display" }),
      ]),
    );

    montar();

    await waitFor(() => expect(obtenerProductosPorCodigo).toHaveBeenCalled());
    expect(obtenerProductosPorCodigo).toHaveBeenCalledTimes(1);
  });

  it("si el catálogo no contesta, el carrito sigue andando", async () => {
    // Mostrar el precio viejo es peor que nada, pero vaciar el carrito de
    // alguien por un fallo de red es peor todavia.
    obtenerProductosPorCodigo.mockRejectedValue(new Error("sin red"));
    localStorage.setItem("carrito:ana", JSON.stringify([renglon()]));

    montar();

    await waitFor(() => expect(cuantos()).toBe(1));
  });

  it("un carrito vacío no pregunta nada", async () => {
    montar();
    expect(obtenerProductosPorCodigo).not.toHaveBeenCalled();
  });
});
