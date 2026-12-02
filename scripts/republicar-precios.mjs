import { db } from "./firebaseAdmin.mjs";
import { conRecargo, recargoValido } from "../src/constants/recargo.js";

/*
  REPUBLICA TODOS LOS PRECIOS DE VENTA DESDE LOS COSTOS.

  Para que existe: despues de separar costos de precios, 26 de 31 productos
  quedaron publicando EL COSTO. El panel viejo —el bundle que algunos
  navegadores todavia tenian cargado— guardaba en `products` el precio de
  lista tal cual, porque en el modelo viejo eso ERA lo correcto. Contra la
  base ya migrada, cada guardado desde ese panel publicaba un costo.

  Tambien arregla donde vive el porcentaje. `config/precios` quedo vivo
  como puente para el codigo viejo, y es una trampa: editar el recargo ahi
  no hace nada, porque el codigo nuevo lee `config/margen`. Este script
  escribe el margen donde se lee y BORRA el documento viejo.

  UN SOLO LOTE ATOMICO: o se republica todo o no se republica nada. Una
  tienda a medio republicar tiene la mitad de los costos a la vista y nadie
  puede saber cual mitad.

  Por defecto SOLO INFORMA. Escribe con --aplicar.
  El porcentaje se pasa con --margen=50; sin eso usa el de config/margen.
*/

const APLICAR = process.argv.includes("--aplicar");
const argMargen = process.argv.find((a) => a.startsWith("--margen="));

const LIMITE_LOTE = 500;

const preciosDe = (datos) => {
  const salida = [];
  const pres = datos?.presentaciones ?? {};
  for (const [clave, valor] of Object.entries(pres)) {
    if (valor && typeof valor.precio === "number") {
      salida.push([clave, valor.precio]);
    }
  }
  for (const m of Array.isArray(datos?.modelos) ? datos.modelos : []) {
    for (const [clave, valor] of Object.entries(m?.presentaciones ?? {})) {
      if (valor && typeof valor.precio === "number") {
        salida.push([`${m.id}.${clave}`, valor.precio]);
      }
    }
  }
  return salida;
};

const mismos = (a, b) =>
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

/* ------------------------------------------------------------------ */

const docMargen = await db.collection("config").doc("margen").get();
const guardado = docMargen.exists ? docMargen.data()?.recargo : null;

const margen = recargoValido(
  argMargen ? Number(argMargen.split("=")[1]) : guardado,
);

if (margen === 0) {
  console.error(
    "El margen quedo en CERO, y con cero el precio publicado ES el costo.\n" +
      "Pasalo explicito: npm run republicar-precios -- --margen=50",
  );
  process.exit(1);
}

console.log(`Margen a aplicar: ${margen}%`);
console.log(`En config/margen hoy: ${guardado ?? "NO EXISTE"}`);
console.log("");

const costos = new Map();
for (const d of (await db.collection("costos").get()).docs) {
  costos.set(d.id, d.data());
}

const prods = await db.collection("products").get();

const cambios = [];
const sinCosto = [];
const modelosHuerfanos = [];

for (const d of prods.docs) {
  const costo = costos.get(d.id);
  if (!costo) {
    sinCosto.push(d.id);
    continue;
  }

  /*
    El producto publicado se arma del COSTO y no del publicado anterior:
    recalcular sobre un precio que ya tenia margen lo aplicaria dos veces, y
    sobre uno que quedo en costo lo aplicaria sobre el numero correcto. El
    costo es la unica base que da el mismo resultado las dos veces.
  */
  const publicado = conRecargo(
    {
      presentaciones: costo.presentaciones ?? null,
      ...(Array.isArray(costo.modelos) ? { modelos: costo.modelos } : {}),
    },
    margen,
  );

  const campos = { presentaciones: publicado.presentaciones ?? null };
  if (Array.isArray(publicado.modelos)) campos.modelos = publicado.modelos;

  /*
    Un producto con modelos cuyo costo no los tiene no se puede republicar:
    escribirle solo `presentaciones` dejaria el precio viviendo en los
    modelos, que es de donde lo lee la tienda, y ese precio es el costo.
  */
  const tieneModelos = Array.isArray(d.data()?.modelos) && d.data().modelos.length > 0;
  if (tieneModelos && !Array.isArray(costo.modelos)) {
    modelosHuerfanos.push(d.id);
    continue;
  }

  const antes = preciosDe(d.data());
  const despues = preciosDe(publicado);
  const esElCosto = mismos(antes, preciosDe(costo));

  cambios.push({
    id: d.id,
    antes,
    despues,
    esElCosto,
    sinCambio: mismos(antes, despues),
    campos,
  });
}

const fuga = cambios.filter((c) => c.esElCosto);
const aEscribir = cambios.filter((c) => !c.sinCambio);

console.log(`productos: ${prods.size} | costos: ${costos.size}`);
console.log(`publicaban el COSTO: ${fuga.length}`);
console.log(`se van a reescribir : ${aEscribir.length}`);
console.log(`ya estaban bien     : ${cambios.length - aEscribir.length}`);
if (sinCosto.length > 0) {
  console.log(`SIN COSTO GUARDADO  : ${sinCosto.length} -> ${sinCosto.join(" ")}`);
  console.log("  (esos no se tocan: no hay de donde sacar el precio)");
}
if (modelosHuerfanos.length > 0) {
  console.log(`MODELOS SIN COSTO   : ${modelosHuerfanos.length} -> ${modelosHuerfanos.join(" ")}`);
}
console.log("");

for (const c of aEscribir) {
  const marca = c.esElCosto ? "FUGA" : "    ";
  console.log(
    marca,
    c.id.padEnd(14),
    JSON.stringify(c.antes),
    "->",
    JSON.stringify(c.despues),
  );
}

if (!APLICAR) {
  console.log("");
  console.log("Esto fue un INFORME. Nada se escribio.");
  console.log(`Para aplicarlo: npm run republicar-precios -- --aplicar --margen=${margen}`);
  process.exit(0);
}

if (aEscribir.length > LIMITE_LOTE - 2) {
  console.error(
    `${aEscribir.length} escrituras no entran en un lote atomico de ${LIMITE_LOTE}.`,
  );
  process.exit(1);
}

const lote = db.batch();

for (const c of aEscribir) {
  lote.update(db.collection("products").doc(c.id), c.campos);
}

// El margen, donde el codigo lo lee de verdad.
lote.set(db.collection("config").doc("margen"), { recargo: margen }, { merge: true });

/*
  Y el sello, que es lo que alcanza a los navegadores de los VISITANTES.

  El catalogo cacheado de cada persona vive en su sessionStorage, dura media
  hora y sobrevive a la recarga. Guarda con que sello se armo: si no
  coincide con el publicado, no sirve y se vuelve a pedir. Sin esto, los
  precios republicados no se ven del otro lado hasta que venza el cache.
*/
lote.set(
  db.collection("config").doc("tienda"),
  { sello: `${Date.now()}-script` },
  { merge: true },
);

/*
  Y muere el documento viejo. Queda sin lectores: el bundle en produccion
  lee config/margen y config/tienda. Un navegador con el bundle viejo ahora
  falla esa lectura y cae en recargo CERO, que contra la base ya republicada
  muestra el precio final tal cual: lo correcto. Dejarlo vivo con un 50
  adentro seria ese mismo navegador cobrando 50% sobre el precio final.
*/
lote.delete(db.collection("config").doc("precios"));

await lote.commit();

console.log("");
console.log(`LISTO: ${aEscribir.length} productos republicados al ${margen}%.`);
console.log("config/margen <- " + margen);
console.log("config/tienda.sello <- nuevo: los visitantes lo ven sin esperar el cache.");
console.log("config/precios BORRADO: era la trampa que se comia el cambio de %.");

process.exit(0);
