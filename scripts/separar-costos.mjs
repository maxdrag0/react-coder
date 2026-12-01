import { db } from "./firebaseAdmin.mjs";
import { conRecargo, recargoValido, SIN_RECARGO } from "../src/constants/recargo.js";
import { presentacionesDe } from "../src/constants/unidades.js";
import { modelosDe } from "../src/constants/modelos.js";

/*
  Saca el costo del negocio de la vista del cliente.

  EL PROBLEMA: `products` guardaba el precio de LISTA del proveedor y es de
  lectura publica. `config/precios` guardaba el recargo y tambien. Con los
  dos datos, cualquiera que entrara a la tienda despejaba el costo.

  LO QUE HACE:

    1. copia los precios de lista a `costos/{codigo}`  (solo admin los lee)
    2. escribe en `products` el precio FINAL, con la misma cuenta que hoy
       hace el navegador de cada visitante
    3. crea `config/margen` con el recargo real  (solo admin)
    4. crea `config/tienda` con el modo presupuesto  (publico)
    5. pone `config/precios.recargo` en CERO

  El paso 5 es lo que hace que no haya ninguna ventana de precios
  equivocados: el codigo que todavia esta desplegado sigue multiplicando por
  el recargo que lee de ahi, y multiplicar por cero por ciento no cambia
  nada. Asi, entre esta migracion y el deploy del codigo nuevo, la tienda
  muestra exactamente los mismos precios que antes.

  TODO EN UN SOLO BATCH: Firestore lo aplica entero o no lo aplica. No
  existe el instante en que los precios ya se multiplicaron pero el recargo
  todavia no es cero.

  Reporta por defecto; solo escribe con --aplicar.

    npm run separar-costos                 reporte
    npm run separar-costos -- --aplicar    ejecuta
*/

const APLICAR = process.argv.includes("--aplicar");

const plata = (n) =>
  n === null || n === undefined
    ? "—"
    : n.toLocaleString("es-AR", { style: "currency", currency: "ARS" });

/** Los precios de un producto, aplanados, para poder mostrarlos y compararlos. */
const preciosDe = (producto) => {
  const salida = [];

  const delMapa = (pres, etiqueta) => {
    for (const [clave, valor] of Object.entries(pres ?? {})) {
      if (valor?.precio > 0) {
        salida.push({ donde: etiqueta ? `${etiqueta} / ${clave}` : clave, precio: valor.precio });
      }
    }
  };

  const modelos = modelosDe(producto);
  if (modelos.length === 0) {
    delMapa(presentacionesDe(producto), null);
  } else {
    for (const m of modelos) delMapa(presentacionesDe(producto, m.id), m.etiqueta);
  }

  return salida;
};

const main = async () => {
  const [productos, config] = await Promise.all([
    db.collection("products").get(),
    db.collection("config").doc("precios").get(),
  ]);

  const datosConfig = config.exists ? config.data() : {};
  const recargo = recargoValido(datosConfig.recargo);
  const sinPrecios = datosConfig.sinPrecios === true;

  console.log(`Productos: ${productos.size}`);
  console.log(`Recargo actual: ${recargo}%`);
  console.log(`Modo presupuesto: ${sinPrecios ? "prendido" : "apagado"}`);

  if (recargo === SIN_RECARGO) {
    console.log(
      "\nEl recargo es cero: el precio de lista YA es el que ve el cliente.",
    );
    console.log("La separacion igual sirve, para que el costo deje de ser publico.");
  }

  const lote = db.batch();
  let conPrecios = 0;

  console.log("\nQue va a pasar con cada producto:\n");

  for (const doc of productos.docs) {
    const producto = { codigo: doc.id, ...doc.data() };
    const antes = preciosDe(producto);
    if (antes.length === 0) continue;

    conPrecios++;
    const final = conRecargo(producto, recargo);
    const despues = preciosDe({ codigo: doc.id, ...final });

    const muestra = antes
      .map((p, i) => `${p.donde}: ${plata(p.precio)} -> ${plata(despues[i]?.precio)}`)
      .join(" | ");
    console.log(`  ${doc.id} ${producto.nombre ?? ""}`);
    console.log(`    ${muestra}`);

    /*
      El costo se guarda con la MISMA forma que el producto —presentaciones y
      modelos— para que el panel pueda leerlo con las mismas funciones que
      ya usa para los precios. Un formato propio obligaria a escribir un
      lector nuevo y a mantener dos.
    */
    lote.set(db.collection("costos").doc(doc.id), {
      presentaciones: producto.presentaciones ?? null,
      modelos: producto.modelos ?? null,
      // Para poder revisar de donde salio este costo sin abrir el historial.
      migradoEl: new Date().toISOString(),
    });

    lote.update(doc.ref, {
      presentaciones: final.presentaciones ?? null,
      ...(Array.isArray(final.modelos) ? { modelos: final.modelos } : {}),
    });
  }

  lote.set(db.collection("config").doc("margen"), { recargo });
  lote.set(db.collection("config").doc("tienda"), { sinPrecios });
  lote.set(
    db.collection("config").doc("precios"),
    { recargo: SIN_RECARGO, sinPrecios },
    { merge: true },
  );

  console.log(`\nProductos con precio: ${conPrecios}`);
  console.log("config/margen  <- recargo " + recargo + "%  (solo admin)");
  console.log("config/tienda  <- modo presupuesto  (publico)");
  console.log("config/precios <- recargo 0, para que el codigo viejo no lo aplique dos veces");

  if (!APLICAR) {
    console.log("\nESTO FUE UN REPORTE. Nada se escribio.");
    console.log("Para ejecutarlo:  npm run separar-costos -- --aplicar");
    return;
  }

  await lote.commit();
  console.log("\nListo. Todo se escribio en una sola operacion atomica.");
  console.log("El cliente ya no puede leer el costo ni el porcentaje.");
};

main().catch((error) => {
  console.error("Fallo la separacion:", error);
  process.exit(1);
});
