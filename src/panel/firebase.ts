/**
 * Firebase del panel. Proyecto PROPIO, distinto del que alimenta el blog:
 * aquí hay datos personales de leads y no deben convivir con otro producto.
 *
 * Variables en .env (son públicas por diseño; la seguridad está en firestore.rules):
 *   PUBLIC_PANEL_FIREBASE_API_KEY, PUBLIC_PANEL_FIREBASE_AUTH_DOMAIN,
 *   PUBLIC_PANEL_FIREBASE_PROJECT_ID, PUBLIC_PANEL_FIREBASE_APP_ID
 *
 * En local, con PUBLIC_PANEL_EMULATOR=1 se usa el emulador y no hace falta proyecto.
 */
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, type Auth } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, type Firestore } from "firebase/firestore";

const env = import.meta.env;
const useEmulator = env.PUBLIC_PANEL_EMULATOR === "1";

const config = useEmulator
  ? { apiKey: "demo-key", authDomain: "localhost", projectId: "demo-asdev", appId: "demo" }
  : {
      apiKey: env.PUBLIC_PANEL_FIREBASE_API_KEY,
      authDomain: env.PUBLIC_PANEL_FIREBASE_AUTH_DOMAIN,
      projectId: env.PUBLIC_PANEL_FIREBASE_PROJECT_ID,
      appId: env.PUBLIC_PANEL_FIREBASE_APP_ID,
    };

export const configured = Object.values(config).every(Boolean);

let auth!: Auth;
let db!: Firestore;

if (configured) {
  const app = initializeApp(config, "panel");
  auth = getAuth(app);
  auth.languageCode = "es";
  db = getFirestore(app);
  if (useEmulator) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8085);
  }
}

export { auth, db };
