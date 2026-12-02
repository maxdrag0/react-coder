import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db } from "@/utils/firebase";

/*
  El documento del comprador en /users/{uid}. Lo crea authFirebase al
  registrarse; esto lo lee y lo actualiza desde el perfil y el checkout.

  Las reglas dejan que el dueño del documento lo edite salvo el campo `role`,
  que solo existe como claim del token.
*/

const refDe = (uid) => doc(db, "users", uid);

export const obtenerPerfil = async (uid) => {
  if (!uid) return null;
  const snap = await getDoc(refDe(uid));
  return snap.exists() ? snap.data() : null;
};

/**
 * Merge y no reemplazo: el perfil tiene campos que esta pantalla no conoce
 * (createdAt, y lo que venga despues). Sobrescribirlo entero los borraria.
 */
export const actualizarPerfil = async (uid, campos) => {
  await setDoc(refDe(uid), campos, { merge: true });
};

/**
 * Todas las cuentas, para la agenda del panel. Solo el admin puede: las
 * reglas dejan leer `users/{uid}` al dueño o al admin.
 *
 * El uid va DENTRO de cada objeto: es el id del documento, y sin él la
 * pantalla no puede atar una cuenta con sus pedidos.
 */
export const obtenerUsuarios = async () => {
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map((d) => ({ ...d.data(), uid: d.id }));
};
