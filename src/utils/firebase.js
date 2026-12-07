import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_API_KEY,
  authDomain: import.meta.env.VITE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_APP_ID,
  measurementId: import.meta.env.VITE_MEASUREMENT_ID,
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

/*
  Los mails que manda Firebase —verificar la dirección, recuperar la
  contraseña— salen en el idioma que diga esto. Sin ponerlo salían en
  inglés: alguien que se registra en una tienda en español recibe un
  "Verify your email for projecto-piro" y lo manda a spam sin leerlo.

  Va fijo en español y no `useDeviceLanguage()`: la tienda es de acá y
  atiende en español, así que el idioma del teléfono de quien entra no
  tiene por qué cambiar el correo que le llega.
*/
auth.languageCode = "es";
