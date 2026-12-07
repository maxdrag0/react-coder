// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartContext } from "@/contexts/cart/CartContext";

/*
  El carrito de alguien que todavía no verificó su email.

  Quien decide es el servidor: el dato viaja en el token firmado y el
  navegador no lo puede inventar. Pero enterarse recién al apretar "Enviar
  pedido", con el carrito lleno, es maltrato. Acá se avisa antes.

  Va en su propio archivo porque el usuario se moquea a nivel de módulo: no
  se puede cambiar de un test a otro dentro del mismo archivo.
*/

const enviarOrden = vi.fn();
vi.mock("@/services/api/ordenes", () => ({
  enviarOrden: (...a) => enviarOrden(...a),
}));

vi.mock("@/contexts/auth/useAuth", () => ({
  useAuth: () => ({
    user: {
      uid: "ana",
      email: "ana@mail.com",
      displayName: "Ana",
      emailVerified: false,
    },
    /*
      Sin verificar, y al volver a preguntarle a Firebase sigue sin
      verificar: es quien todavía no abrió el correo.
    */
    verificado: false,
    refrescarVerificacion: async () => false,
    loading: false,
  }),
}));

vi.mock("@/hooks/usePerfil", () => ({
  /*
    Un objeto nuevo en cada render, a proposito: asi es como se usa de
    verdad un mock de hook, y es lo que destapo que useDatosEnvio se
    renderizaba en bucle. Si se cambia por uno estable, ese bug puede
    volver sin que nada falle.

    El envio va cargado porque sin direccion el pedido no sale, y estos
    tests son sobre otra cosa.
  */
  usePerfil: () => ({
    perfil: {
      telefono: "1123456789",
      direccion: "San Martín 742",
      ciudad: "Córdoba",
    },
    cargando: false,
    guardar: vi.fn(),
  }),
}));

vi.mock("@/components/CarritoCard/CarritoCard", () => ({
  default: ({ item }) => <li>{item.nombre}</li>,
}));

const { default: Carrito } = await import("@/pages/Carrito/Carrito");

const RENGLON = {
  clave: "A12____unitario",
  codigo: "A12",
  nombre: "Torta 100 tiros",
  unidad: "unitario",
  modelo: null,
  precioElegido: 8000,
  cantidad: 2,
};

const montar = () =>
  render(
    <MemoryRouter>
      <CartContext.Provider
        value={{
          cartList: [RENGLON],
          total: 16000,
          removeList: vi.fn(),
          cantidadItems: 2,
          actualizarPrecio: vi.fn(),
          deleteItem: vi.fn(),
        }}
      >
        <Carrito />
      </CartContext.Provider>
    </MemoryRouter>,
  );

beforeEach(() => {
  enviarOrden.mockReset();
});

describe("Carrito sin el email verificado", () => {
  it("el botón se puede apretar igual", () => {
    /*
      ANTES ESTABA APAGADO, y eso creaba un callejón sin salida: quien
      verificaba en otra pestaña se quedaba con el botón muerto, porque la
      comprobación que vuelve a preguntarle a Firebase está DENTRO del
      clic y nunca llegaba a correr.

      Ahora se aprieta siempre: si de verdad falta verificar, el pedido no
      sale y se explica; si ya estaba verificado, entra.
    */
    montar();
    expect(
      screen.getByRole("button", { name: /enviar pedido/i }),
    ).toBeEnabled();
  });

  it("explica la situación y ofrece reenviar el correo", () => {
    montar();
    expect(screen.getByText(/no está verificado/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /reenviar el mail/i }),
    ).toBeInTheDocument();
  });

  it("y deja volver a preguntar, para el que ya lo abrió", () => {
    // El correo se abre en el teléfono y se pide desde la computadora: ahí
    // el aviso de la otra pestaña no llega.
    montar();
    expect(
      screen.getByRole("button", { name: /ya lo verifiqué/i }),
    ).toBeInTheDocument();
  });

  it("no llama a la API mientras nadie apriete nada", () => {
    montar();
    expect(enviarOrden).not.toHaveBeenCalled();
  });
});
