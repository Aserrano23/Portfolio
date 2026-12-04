/**
 * Posts del blog leídos de Firestore EN TIEMPO DE COMPILACIÓN.
 *
 * Antes el blog se cargaba en el navegador con @asdev/asdev-blogs, así que Google
 * veía una página vacía. Ahora se descarga al construir el sitio y se publica como
 * HTML real, que es lo que hace que un post pueda posicionar.
 *
 * Variables necesarias en .env (acepta también los nombres REACT_APP_* antiguos):
 *   FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID,
 *   FIREBASE_STORAGE_BUCKET, FIREBASE_MESSAGING_SENDER_ID, FIREBASE_APP_ID,
 *   BLOG_USER_ID, BLOG_ID
 *
 * Si faltan o Firestore no responde, el sitio compila igual y el blog sale vacío:
 * nunca rompe el despliegue.
 */

export type Post = {
  id: string;
  title: string;
  content: string;
  slug: string;
  thumbnail?: string;
  images: string[];
  owner?: string;
  createdAt: string;
};

// Se lee de import.meta.env y también de process.env: según cómo se lance el build,
// las variables sin prefijo PUBLIC_ pueden llegar por una vía o por la otra.
const env = import.meta.env as Record<string, string | undefined>;
const penv = (typeof process !== "undefined" ? process.env : {}) as Record<string, string | undefined>;
const pick = (...names: string[]) => names.map((n) => env[n] ?? penv[n]).find(Boolean);

const firebaseConfig = {
  apiKey: pick("FIREBASE_API_KEY", "REACT_APP_FIREBASE_API_KEY"),
  authDomain: pick("FIREBASE_AUTH_DOMAIN", "REACT_APP_FIREBASE_AUTH_DOMAIN"),
  projectId: pick("FIREBASE_PROJECT_ID", "REACT_APP_FIREBASE_PROJECT_ID"),
  storageBucket: pick("FIREBASE_STORAGE_BUCKET", "REACT_APP_FIREBASE_STORAGE_BUCKET"),
  messagingSenderId: pick("FIREBASE_MESSAGING_SENDER_ID", "REACT_APP_FIREBASE_MESSAGING_SENDER_ID"),
  appId: pick("FIREBASE_APP_ID", "REACT_APP_FIREBASE_APP_ID"),
};

const USER_ID = pick("BLOG_USER_ID", "REACT_APP_USER_ID");
const BLOG_ID = pick("BLOG_ID", "REACT_APP_BLOG_ID");

function toISO(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "seconds" in (value as any)) {
    return new Date((value as any).seconds * 1000).toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  return "";
}

let cache: Post[] | null = null;

export async function getPosts(): Promise<Post[]> {
  if (cache) return cache;

  const configuroCompleto = Object.values(firebaseConfig).every(Boolean) && USER_ID && BLOG_ID;
  if (!configuroCompleto) {
    console.warn("[blog] Faltan variables de Firebase en .env — el blog se publica vacío.");
    cache = [];
    return cache;
  }

  try {
    const { initializeApp, getApps, getApp } = await import("firebase/app");
    const { getFirestore, collection, getDocs, query, where, orderBy } = await import("firebase/firestore");

    const app = getApps().length ? getApp() : initializeApp(firebaseConfig as any);
    const db = getFirestore(app);

    const ref = collection(db, `users/${USER_ID}/blogs/${BLOG_ID}/posts`);
    const snap = await getDocs(query(ref, where("published", "==", true), orderBy("createdAt", "desc")));

    cache = snap.docs.map((doc) => {
      const d = doc.data() as Record<string, unknown>;
      const images = Array.isArray(d.images) ? (d.images as string[]).filter(Boolean) : [];
      // Si el post no trae portada, se usa la primera imagen que tenga.
      const thumbnail = (d.thumbnail as string) || images[0] || undefined;
      return {
        id: doc.id,
        title: (d.title as string) ?? "",
        content: (d.content as string) ?? "",
        slug: (d.slug as string) || doc.id,
        thumbnail,
        images,
        owner: d.owner as string | undefined,
        createdAt: toISO(d.createdAt),
      };
    });

    // Diagnóstico: sale por consola al compilar o al arrancar en local.
    for (const post of cache) {
      const estado = post.thumbnail ? `portada: ${post.thumbnail.slice(0, 70)}` : "SIN PORTADA";
      console.log(`[blog] "${post.title}" — ${estado} — ${post.images.length} imagen(es) en images[]`);
    }
  } catch (err) {
    console.warn("[blog] No se pudo leer Firestore, el blog se publica vacío:", err);
    cache = [];
  }

  return cache;
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
}

export function excerpt(html: string, max = 165): string {
  const text = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}
