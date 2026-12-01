// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  aFormulario,
  aFirestore,
  sinNingunPrecio,
  PRODUCTO_VACIO,
} from "@/pages/Admin/mapearProducto";
import ProductoModal from "@/pages/Admin/ProductoModal";

/*
  La unidad se carga como el display y el bulto: primero se tilda que el
  producto se vende así, y recién ahí aparece el precio.

  Antes era un campo suelto siempre visible. Para decir "esto no se vende
  por unidad" había que dejarlo vacío —y antes de eso, poner 0—, mientras
  que para las otras dos formas alcanzaba con no tildarlas. Dos maneras de
  decir lo mismo en el mismo formulario.
*/
const PRODUCTO = {
  codigo: "A1",
  nombre: "Torta",
  categoria: "Tortas",
  presentaciones: {
    unitario: { precio: 8000 },
    display: { precio: 40000, unidades: 6 },
  },
};

const conPresentaciones = (presentaciones) => ({
  ...PRODUCTO_VACIO,
  codigo: "A1",
  name: "Torta",
  category: "Tortas",
  presentaciones,
});

describe("el formulario trata la unidad como las demás", () => {
  it("ya no existe el campo suelto de precio", () => {
    expect("price" in PRODUCTO_VACIO).toBe(false);
  });

  it("al abrir un producto que se vende por unidad, viene tildada", () => {
    const form = aFormulario(PRODUCTO);
    expect(form.presentaciones.unitario).toMatchObject({
      activa: true,
      precio: 8000,
    });
  });

  it("y destildada si no se vende por unidad", () => {
    const soloDisplay = {
      ...PRODUCTO,
      presentaciones: { display: { precio: 40000, unidades: 6 } },
    };
    expect(aFormulario(soloDisplay).presentaciones.unitario.activa).toBe(false);
  });

  it("guarda el precio cuando está tildada", () => {
    const guardado = aFirestore(
      conPresentaciones({ unitario: { activa: true, precio: "8000" } }),
    );
    expect(guardado.presentaciones.unitario).toEqual({ precio: 8000 });
  });

  it("escribe null cuando está destildada", () => {
    // En null y no omitida: el merge profundo de Firestore conservaria el
    // precio viejo y el producto se seguiria vendiendo por unidad.
    const guardado = aFirestore(
      conPresentaciones({
        unitario: { activa: false, precio: "8000" },
        display: { activa: true, precio: "40000", unidades: "6" },
      }),
    );
    expect(guardado.presentaciones.unitario).toBeNull();
    expect(guardado.presentaciones.display.precio).toBe(40000);
  });

  it("destildada ignora el precio que haya quedado escrito", () => {
    const guardado = aFirestore(
      conPresentaciones({
        unitario: { activa: false, precio: "8000" },
        bulto: { activa: true, precio: "90000", unidades: "24" },
      }),
    );
    expect(guardado.presentaciones.unitario).toBeNull();
  });

  it("sin ninguna de las tres tildadas, no deja guardar", () => {
    expect(
      sinNingunPrecio(
        conPresentaciones({ unitario: { activa: false, precio: "8000" } }),
      ),
    ).toBe(true);
  });

  it("con la unidad tildada, deja guardar", () => {
    expect(
      sinNingunPrecio(
        conPresentaciones({ unitario: { activa: true, precio: "8000" } }),
      ),
    ).toBe(false);
  });
});

describe("el modal", () => {
  const abrir = (presentaciones = {}) =>
    render(
      <ProductoModal
        producto={{ ...PRODUCTO_VACIO, presentaciones }}
        onCampo={vi.fn()}
        onPresentacion={vi.fn()}
        onModelo={vi.fn()}
        onModeloPresentacion={vi.fn()}
        onAgregarModelo={vi.fn()}
        onBorrarModelo={vi.fn()}
        onQuitarFoto={vi.fn()}
        onArchivos={vi.fn()}
        onQuitarArchivo={vi.fn()}
        onModeloFoto={vi.fn()}
        esEdicion={false}
        guardando={false}
        error=""
        onGuardar={vi.fn()}
        onCerrar={vi.fn()}
      />,
    );

  it("ofrece tildar que se vende por unidad", () => {
    abrir();
    expect(
      screen.getByRole("checkbox", { name: /se vende por unidad/i }),
    ).toBeInTheDocument();
  });

  it("sin tildar, no muestra el campo de precio", () => {
    abrir();
    expect(screen.queryByLabelText(/^precio$/i)).toBeNull();
  });

  it("tildada, muestra el precio", () => {
    abrir({ unitario: { activa: true, precio: "8000" } });
    expect(screen.getByDisplayValue("8000")).toBeInTheDocument();
  });

  it("la unidad no pregunta cuántas trae", () => {
    // Una unidad trae una unidad: la pregunta solo tiene sentido en display
    // y bulto.
    abrir({ unitario: { activa: true, precio: "8000" } });
    expect(screen.queryByLabelText(/cuántas unidades trae/i)).toBeNull();
  });
});
