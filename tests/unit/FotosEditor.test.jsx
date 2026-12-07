// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FotosEditor from "@/pages/Admin/FotosEditor";

/*
  ARRASTRAR UNA FOTO Y SOLTARLA.

  Elegir archivos abre el explorador, hay que encontrar la carpeta y volver.
  Cuando la foto ya está a la vista —en el escritorio, en otra ventana—
  arrastrarla es un movimiento contra cuatro clics.

  El botón de elegir sigue estando: en el celular no se arrastra nada, y
  hay quien prefiere el explorador.
*/
const onArchivos = vi.fn();
const onQuitarFoto = vi.fn();
const onQuitarArchivo = vi.fn();

const montar = (props = {}) =>
  render(
    <FotosEditor
      fotos={[]}
      archivos={[]}
      onArchivos={onArchivos}
      onQuitarFoto={onQuitarFoto}
      onQuitarArchivo={onQuitarArchivo}
      {...props}
    />,
  );

const archivo = (nombre, tipo = "image/jpeg") =>
  new File(["x"], nombre, { type: tipo });

const zona = () => screen.getByTestId("zona-fotos");

const soltar = (archivos) =>
  fireEvent.drop(zona(), {
    dataTransfer: { files: archivos, types: ["Files"] },
  });

beforeEach(() => {
  onArchivos.mockReset();
  onQuitarFoto.mockReset();
  onQuitarArchivo.mockReset();
});

describe("FotosEditor: arrastrar y soltar", () => {
  it("soltar una foto la agrega", () => {
    montar();
    soltar([archivo("bengala.jpg")]);

    expect(onArchivos).toHaveBeenCalledWith([
      expect.objectContaining({ name: "bengala.jpg" }),
    ]);
  });

  it("acepta varias de una vez", () => {
    montar();
    soltar([archivo("una.jpg"), archivo("otra.png", "image/png")]);

    expect(onArchivos.mock.calls[0][0]).toHaveLength(2);
  });

  it("descarta lo que no es una imagen", () => {
    /*
      Se arrastra una carpeta entera o un PDF que estaba al lado. Sin
      filtrar, eso llega a Storage y después aparece roto en el catálogo.
    */
    montar();
    soltar([archivo("lista.pdf", "application/pdf"), archivo("foto.jpg")]);

    const pasados = onArchivos.mock.calls[0][0];
    expect(pasados).toHaveLength(1);
    expect(pasados[0].name).toBe("foto.jpg");
  });

  it("si no había ninguna imagen, no llama con una lista vacía", () => {
    montar();
    soltar([archivo("lista.pdf", "application/pdf")]);

    expect(onArchivos).not.toHaveBeenCalled();
  });

  it("y lo dice, en vez de no hacer nada en silencio", () => {
    montar();
    soltar([archivo("lista.pdf", "application/pdf")]);

    expect(screen.getByRole("alert")).toHaveTextContent(/imagen/i);
  });

  it("al arrastrar encima se marca la zona", () => {
    // Sin marca no se sabe si soltar ahí va a funcionar.
    montar();
    fireEvent.dragOver(zona(), { dataTransfer: { types: ["Files"] } });

    expect(zona().className).toMatch(/encima/);
  });

  it("y al salir se desmarca", () => {
    montar();
    fireEvent.dragOver(zona(), { dataTransfer: { types: ["Files"] } });
    fireEvent.dragLeave(zona());

    expect(zona().className).not.toMatch(/encima/);
  });

  it("al soltar también se desmarca", () => {
    montar();
    fireEvent.dragOver(zona(), { dataTransfer: { types: ["Files"] } });
    soltar([archivo("foto.jpg")]);

    expect(zona().className).not.toMatch(/encima/);
  });

  it("el navegador no abre la imagen en su lugar", () => {
    /*
      Sin preventDefault en dragOver, soltar un archivo sobre la página
      hace que el navegador lo abra y se pierde todo lo que se estaba
      editando en el modal.
    */
    montar();
    const evento = new Event("dragover", { bubbles: true, cancelable: true });
    evento.dataTransfer = { types: ["Files"] };
    fireEvent(zona(), evento);

    expect(evento.defaultPrevented).toBe(true);
  });
});

describe("FotosEditor: lo que ya funcionaba", () => {
  it("el botón de elegir sigue estando", () => {
    // En el celular no se arrastra nada.
    montar();
    expect(screen.getByText(/elegir fotos/i)).toBeInTheDocument();
  });

  it("muestra las fotos que ya tiene, con la portada marcada", () => {
    montar({ fotos: ["https://x/1.jpg", "https://x/2.jpg"] });
    expect(screen.getByText(/portada/i)).toBeInTheDocument();
  });

  it("y las que están por subir", () => {
    montar({ archivos: [archivo("nueva.jpg")] });
    expect(screen.getByText("nueva.jpg")).toBeInTheDocument();
  });
});
