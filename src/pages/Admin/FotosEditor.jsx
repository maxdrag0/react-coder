import { useState } from "react";
import { X, ImagePlus, Upload } from "lucide-react";

/**
 * Fotos del producto: varias, con la primera como portada.
 *
 * Los archivos elegidos NO se suben acá: se acumulan y se suben al guardar.
 * Subirlos al elegirlos dejaría basura en Storage cada vez que alguien abre
 * el modal, cambia de idea y cancela.
 *
 * SE PUEDEN ARRASTRAR. Elegir archivos abre el explorador, hay que buscar la
 * carpeta y volver; cuando la foto ya está a la vista, arrastrarla es un
 * movimiento contra cuatro clics. El botón sigue estando porque en el
 * celular no se arrastra nada.
 */
const soloImagenes = (archivos) =>
  [...archivos].filter((a) => String(a?.type ?? "").startsWith("image/"));

const FotosEditor = ({
  fotos,
  archivos,
  onQuitarFoto,
  onArchivos,
  onQuitarArchivo,
}) => {
  const [encima, setEncima] = useState(false);
  const [aviso, setAviso] = useState("");

  const recibir = (lista) => {
    const imagenes = soloImagenes(lista);

    /*
      Se descarta lo que no es imagen: se arrastra una carpeta entera o el
      PDF que estaba al lado, y sin filtrar eso termina en Storage y
      aparece roto en el catálogo.
    */
    if (imagenes.length === 0) {
      setAviso("Eso no es una imagen. Arrastrá un JPG o un PNG.");
      return;
    }

    setAviso("");
    onArchivos(imagenes);
  };

  return (
    <div
      className={`campo campo-ancho fotos-editor ${encima ? "encima" : ""}`}
      data-testid="zona-fotos"
      /*
        Sin preventDefault en dragOver el navegador abre el archivo soltado
        y se pierde todo lo que se estaba editando en el modal.
      */
      onDragOver={(e) => {
        e.preventDefault();
        setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        recibir(e.dataTransfer?.files ?? []);
      }}
    >
      <span className="campo-etiqueta">Fotos</span>

      <div className="fotos-acciones">
        <label className="fotos-elegir">
          <ImagePlus size={18} />
          Elegir fotos
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              recibir(e.target.files);
              // Se limpia el input para poder volver a elegir el mismo
              // archivo si antes se lo quitó de la lista.
              e.target.value = "";
            }}
          />
        </label>

        <span className="fotos-arrastrar">
          <Upload size={16} aria-hidden="true" />
          o arrastralas acá
        </span>
      </div>

      {aviso && (
        <p className="campo-error" role="alert">
          {aviso}
        </p>
      )}

      {(fotos.length > 0 || archivos.length > 0) && (
        <ul className="fotos-lista">
          {fotos.map((url, i) => (
            <li key={url} className="fotos-item">
              <img src={url} alt="" />
              {i === 0 && <span className="fotos-portada">Portada</span>}
              <button
                type="button"
                className="fotos-quitar"
                onClick={() => onQuitarFoto(i)}
                aria-label={`Quitar la foto ${i + 1}`}
              >
                <X size={14} />
              </button>
            </li>
          ))}

          {archivos.map((a, i) => (
            <li key={`${a.name}-${i}`} className="fotos-item fotos-nueva">
              <span className="fotos-nombre">{a.name}</span>
              <button
                type="button"
                className="fotos-quitar"
                onClick={() => onQuitarArchivo(i)}
                aria-label={`No subir ${a.name}`}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <small className="campo-ayuda">
        La primera es la que se ve en el catálogo. JPG o PNG, hasta 5 MB cada
        una; conviene que pesen poco, porque el plan gratuito da 1 GB de
        descarga por día para todo el catálogo.
      </small>
    </div>
  );
};

export default FotosEditor;
