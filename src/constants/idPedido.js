/*
  EL NUMERO DE ORDEN.

  Era un UUID: `3f2a9c14-8b7e-4d21-9a05-1c6e5f8b2d47`. Sirve para que dos
  pedidos nunca choquen, pero es ilegible: no se dicta por telefono, no se
  reconoce de un vistazo en la tabla y no entra en el asunto de un mail.

  Ahora: `P-20261208-K3M9QX`. Tres partes, cada una por algo:

  - el PREFIJO dice de donde salio: "P" los de la web, "MAN" los que el
    panel carga a mano. Se distinguen en la tabla sin abrir nada.
  - la FECHA, para que los del mismo dia queden juntos al ordenar.
  - una COLA AL AZAR, porque el id es el nombre del documento en
    Firestore: dos iguales serian el segundo pedido escribiendo encima del
    primero, sin aviso. Seis caracteres son dos mil millones de
    combinaciones por dia.

  LOS PEDIDOS VIEJOS CONSERVAN EL SUYO. Un id no se cambia: esta escrito
  en el pedido, en los mails que ya salieron y en lo que el cliente anoto.
*/

const LARGO_COLA = 6;

const dia = (fecha) =>
  [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("");

/*
  Sin I, O, 0 ni 1: dictado por telefono, una O y un cero son lo mismo, y
  quien lo anota se equivoca. Son los caracteres que sobran, no los que
  faltan.
*/
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const colaAlAzar = () => {
  let salida = "";
  for (let i = 0; i < LARGO_COLA; i++) {
    salida += ALFABETO[Math.floor(Math.random() * ALFABETO.length)];
  }
  return salida;
};

/**
 * @param {string} prefijo "P" para los de la web, "MAN" para los de a mano
 * @param {Date} fecha
 * @param {string} [azar] la cola, para poder probarlo sin azar
 */
export const idDePedido = (prefijo, fecha = new Date(), azar = null) => {
  // Solo letras, numeros y guiones: una barra partiria la ruta del
  // documento en dos segmentos y la escritura tiraria.
  const cola = String(azar ?? colaAlAzar()).replace(/[^A-Za-z0-9]/g, "");

  return `${prefijo}-${dia(fecha)}-${cola}`.toUpperCase();
};
