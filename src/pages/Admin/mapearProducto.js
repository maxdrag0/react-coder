import { ACTIVO } from "@/constants/estadoProducto";
import { UNIDADES, presentacionesDe } from "@/constants/unidades";
import { modelosDe, idLibre } from "@/constants/modelos";
import { fotosDe } from "@/constants/fotos";

/*
  Traduce entre el producto de Firestore y el formulario del panel.

  Vive aparte del componente porque es la unica logica real del alta y la
  edicion, y porque un bug aca pierde datos en silencio.

  EL BUG QUE HAY QUE TENER PRESENTE: actualizarProducto usa setDoc con
  `merge: true`, y Firestore hace MERGE PROFUNDO de los mapas. Si al destildar
  el bulto se escribiera `presentaciones: {unitario, display}` sin la clave
  `bulto`, el merge CONSERVARIA el bulto que ya estaba en la base. El dueño
  creeria haberlo quitado y la tienda lo seguiria vendiendo.

  Por eso toda clave que no se vende viaja EXPLICITAMENTE en null. Los arrays
  (los modelos) si se reemplazan enteros en un merge, asi que esos no tienen
  el problema.
*/

/*
  Las tres formas de venta se cargan igual: se tilda que el producto se
  vende asi y recien ahi aparece el precio.

  La unidad era un campo suelto siempre visible, y para decir "esto no se
  vende por unidad" habia que dejarlo vacio —y antes de eso, poner 0—
  mientras que para las otras alcanzaba con no tildarlas. Dos maneras de
  decir lo mismo en el mismo formulario.

  La cantidad que trae sigue siendo solo de display y bulto: una unidad
  trae una unidad.
*/
const CON_CANTIDAD = UNIDADES.filter((u) => u.clave !== "unitario");

/*
  Un producto con modelos no tiene precio propio: vive en cada modelo. Las tres
  claves viajan en null y no omitidas, por el merge profundo de Firestore.
*/
const SIN_PRECIO = Object.fromEntries(UNIDADES.map((u) => [u.clave, null]));

export const PRODUCTO_VACIO = {
  codigo: "",
  name: "",
  presentaciones: {},
  conModelos: false,
  modelos: [],
  category: "",
  subcategoria: "",
  marca: "",
  duracion: "",
  description: "",
  fotos: [],
  // Archivos elegidos en el formulario que todavia no se subieron. Se suben
  // al guardar y recien ahi se convierten en urls dentro de `fotos`.
  archivosNuevos: [],
  videoUrl: "",
  estado: ACTIVO,
};

const numeroOpcional = (v) => (v === "" || v == null ? null : Number(v));
const textoOpcional = (v) => v?.trim() || null;

// ---------------------------------------------------------------------------
// De Firestore al formulario
// ---------------------------------------------------------------------------

/*
  Se prellena con presentacionesDe y no con los campos crudos, así el
  formulario muestra lo que la tienda REALMENTE ofrece. Importa: un producto
  con el precio de display repetido del unitario lo tiene ignorado por la
  tienda, así que aparece destildado y se ve que hay que arreglarlo.
*/
const presentacionesAlFormulario = (pres) => {
  const form = {};
  for (const u of UNIDADES) {
    form[u.clave] = {
      activa: Boolean(pres[u.clave]),
      precio: pres[u.clave]?.precio ?? "",
      unidades: pres[u.clave]?.unidades ?? "",
    };
  }
  return form;
};

/*
  El precio unitario del modelo se sube a un campo propio, igual que el del
  producto, porque no es opcional. El id se conserva tal cual: es lo que ata
  el modelo a los carritos y a los pedidos.
*/
const modelosAlFormulario = (p) =>
  modelosDe(p).map((m) => {
    const pres = presentacionesDe(p, m.id);
    return {
      id: m.id,
      etiqueta: m.etiqueta,
      precio: pres.unitario?.precio ?? "",
      presentaciones: presentacionesAlFormulario(pres),
      // Para la key de React, igual que los modelos nuevos: asi sale
      // siempre del mismo lugar sin importar de donde vino el modelo.
      temporal: m.id,
      foto: m.foto ?? "",
      archivoNuevo: null,
    };
  });

/*
  Los nombres del formulario siguen en inglés (name, category, description):
  son los del modal, no los de Firestore. La lectura conserva el fallback al
  esquema viejo porque un producto cargado antes de la unificación todavía
  puede tener `name` en lugar de `nombre`, y leer solo el canónico dejaba el
  formulario vacío: guardar desde ahí borraba el dato.
*/
export const aFormulario = (p) => {
  /*
    El precio unitario sale del mapa, igual que las opcionales. Leerlo de
    `precioUnitario` dejaba el campo vacio en todo producto migrado, y guardar
    desde ahi escribia Number("") en la presentacion unitaria: el producto
    perdia el precio en silencio, justo al tocarlo desde el panel.
  */
  const pres = presentacionesDe(p);

  return {
    ...p,
    // Se guarda el original para poder detectar el cambio al guardar.
    codigoOriginal: p.codigo,
    name: p.nombre ?? p.name ?? "",
    presentaciones: presentacionesAlFormulario(pres),
    fotos: fotosDe(p),
    archivosNuevos: [],
    conModelos: modelosDe(p).length > 0,
    modelos: modelosAlFormulario(p),
    category: p.categoria ?? p.category ?? "",
    description: p.descripcion ?? p.description ?? "",
    image: p.fotoUrl ?? p.image ?? "",
    videoUrl: p.videoUrl ?? "",
    marca: p.marca ?? "",
    subcategoria: p.subcategoria ?? "",
    duracion: p.duracion ?? "",
  };
};

// ---------------------------------------------------------------------------
// Del formulario a Firestore
// ---------------------------------------------------------------------------

/*
  Las claves que no se venden van en null y NO se omiten: ver el comentario de
  arriba sobre el merge profundo.
*/
const presentacionesDeFormulario = (mapa) => {
  /*
    El precio por unidad vacio significa que NO se vende por unidad. Es el
    caso de las bengalas de humo, que se venden solo por display.

    Antes se escribia siempre, y la unica salida era poner 0. Eso andaba a
    medias: la tienda descarta cualquier precio que no sea mayor a cero, asi
    que dejaba de ofrecer la unidad... y tambien dejaba la card sin precio,
    porque el precio de la card salia unicamente del unitario.

    Va en null y no omitido, igual que las otras: con la clave ausente el
    merge profundo de Firestore conservaria el precio que ya estaba guardado
    y el producto se seguiria vendiendo por unidad.
  */
  const salida = {};

  for (const u of UNIDADES) {
    const p = mapa?.[u.clave];
    const precio = p?.activa ? numeroOpcional(p.precio) : null;

    if (precio === null || !(precio > 0)) {
      salida[u.clave] = null;
      continue;
    }

    // Una unidad trae una unidad: ese dato solo existe en display y bulto.
    salida[u.clave] =
      u.clave === "unitario"
        ? { precio }
        : { precio, unidades: numeroOpcional(p.unidades) };
  }

  return salida;
};

/*
  El id se genera UNA vez, al guardar un modelo que todavía no lo tiene, y
  nunca más cambia: va en la clave del carrito y queda guardado en el pedido,
  así que cambiarlo dejaría huérfano todo lo que lo referencia. Editar el
  nombre del modelo no toca el id.

  Se descarta el modelo sin nombre y el que no tiene NINGUN precio: no se
  podrian ni elegir ni comprar. El precio POR UNIDAD, en cambio, puede
  faltar: las bengalas de humo vienen en seis colores y se venden por
  display.

  Antes se descartaba el modelo sin precio unitario, asi que la unica salida
  era poner 0 —lo mismo que pasaba con los productos sin modelos— y si el
  campo quedaba vacio el modelo DESAPARECIA al guardar, sin aviso.
*/
const modelosDeFormulario = (form) => {
  const usados = form.modelos
    .map((m) => m.id)
    .filter((id) => typeof id === "string" && id);
  const salida = [];

  for (const m of form.modelos) {
    const etiqueta = (m.etiqueta ?? "").trim();
    if (!etiqueta) continue;

    /*
      El precio por unidad vacio entra como 0, y presentacionesDeFormulario
      descarta cualquier precio que no sea mayor a cero: la presentacion
      unitaria queda en null y la tienda no la ofrece.
    */
    const precio = numeroOpcional(m.precio) ?? 0;
    const presentaciones = presentacionesDeFormulario({
      ...m.presentaciones,
      // El modelo sigue teniendo su precio por unidad en un campo propio.
      unitario: { activa: precio > 0, precio },
    });

    const vendible = UNIDADES.some((u) => presentaciones[u.clave]?.precio > 0);
    if (!vendible) continue;

    const id = m.id || idLibre(etiqueta, usados);
    if (!m.id) usados.push(id);

    salida.push({
      id,
      etiqueta,
      presentaciones,
      // null y no omitido: igual que las presentaciones, el merge profundo de
      // Firestore conservaria la foto vieja si la clave no viajara.
      foto: (m.foto ?? "").trim() || null,
    });
  }

  return salida;
};

/**
 * Si el formulario no tiene NINGUNA forma de venta con precio.
 *
 * Un producto asi sale en la grilla sin precio y su ficha no tiene nada que
 * elegir ni que agregar al carrito. Antes lo impedia de rebote el campo de
 * precio por unidad, que era obligatorio; desde que se puede vender solo por
 * display, hace falta decirlo explicitamente.
 *
 * Con modelos el precio vive en cada uno, y modelosDeFormulario ya descarta
 * los que no tienen: alcanza con que quede alguno.
 */
export const sinNingunPrecio = (form) => {
  if (form?.conModelos) return modelosDeFormulario(form).length === 0;

  return !UNIDADES.some((u) => {
    const p = form?.presentaciones?.[u.clave];
    return p?.activa && numeroOpcional(p.precio) > 0;
  });
};

/**
 * @param {object} form el formulario, con las fotos ya resueltas a urls
 */
export const aFirestore = (form) => {
  const modelos = form.conModelos ? modelosDeFormulario(form) : [];

  return {
    nombre: form.name,
    /*
      Un solo esquema de precios. El panel escribia ademas los cuatro campos
      sueltos (price, precioUnitario, precioDisplay, precioBulto), y con la
      migracion corrida eso la revertia de a un producto por vez, en silencio
      y justo sobre los que mas se tocan desde el panel.
    */
    presentaciones:
      modelos.length > 0
        ? SIN_PRECIO
        : presentacionesDeFormulario(form.presentaciones),
    modelos,
    categoria: form.category,
    descripcion: form.description ?? "",
    marca: textoOpcional(form.marca),
    subcategoria: textoOpcional(form.subcategoria),
    duracion: numeroOpcional(form.duracion),
    estado: form.estado ?? ACTIVO,
    videoUrl: textoOpcional(form.videoUrl),
    fotos: form.fotos ?? [],
    /*
      La primera foto se sigue escribiendo suelta en `fotoUrl`: es la que lee
      cualquier cosa que todavia no conozca `fotos` (los scripts, el archivo
      semilla). En null si no hay ninguna.
    */
    fotoUrl: form.fotos?.[0] ?? null,
  };
};
