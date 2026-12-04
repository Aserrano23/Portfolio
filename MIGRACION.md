# asdev.es — migración a Astro y reposicionamiento

Rama: `feat/web-negocios`. La web deja de ser un portfolio personal de desarrollador
y pasa a ser la web comercial de AsDev: software de gestión y reservas a medida para
negocios de servicios, con las clínicas como especialidad de entrada.

## Cómo arrancarlo

```bash
npm install        # instala Astro (sustituye a las dependencias de Create React App)
npm run dev        # http://localhost:4321
npm run build      # genera dist/
```

## Qué ha cambiado

| Antes | Ahora |
|---|---|
| Create React App (SPA, HTML vacío para Google) | Astro estático: HTML real por página |
| Textos en Tolgee (nube) | Textos en `src/data/site.ts`, dentro del repo |
| Un solo `<title>` y una sola meta description | Título, descripción, canonical y Open Graph por página |
| Blog renderizado en el navegador | Blog generado al compilar: cada post es HTML indexable |
| Blockchain en portada, título y menú | Archivado en `/blockchain`, fuera del discurso comercial |
| `_redirects` con catch-all de SPA | Redirecciones 301 de las URLs antiguas |

## Dónde se toca cada cosa

- **Todos los textos comerciales**: `src/data/site.ts`. Servicios, sectores, proceso,
  precios, preguntas frecuentes y proyectos. No hace falta tocar componentes.
- **Textos de una página concreta**: dentro del `.astro` de esa página, en `src/pages/`.
- **Colores, tipografías y estilos base**: `src/styles/global.css`.

## Páginas

| Ruta | Para qué sirve |
|---|---|
| `/` | Página comercial principal |
| `/servicios` | Detalle de los cuatro servicios, proceso y precios |
| `/clinicas` | Landing del vertical. **Esta es la que se enlaza en los emails en frío** |
| `/proyectos` | Productos propios, clientes y archivo |
| `/blog`, `/blog/[slug]` | Blog leído de Firestore al compilar |
| `/blockchain` | Archivo del trabajo web3 |
| `/gracias` | Destino del formulario (`noindex`) |
| `/404` | Página de error |

## Pendiente por tu parte

1. **URL de WodTeam.** `wodteam.es` no resuelve. Está marcada con un `TODO` en `src/data/site.ts`.
2. **Variables del blog en `.env`** (o deja las `REACT_APP_*`, el código acepta ambas):
   `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`,
   `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`,
   `BLOG_USER_ID`, `BLOG_ID`. Si faltan, el sitio compila igual y el blog sale vacío.
3. **Revisa los precios** de `PRECIOS` en `src/data/site.ts` y las cifras de `/clinicas`
   antes de publicar. Salen de tu presupuesto real de physioSmart, pero enseñarlos es
   decisión tuya.
4. **Seguridad: `.env` está en el repositorio** con las claves de Tolgee, Spotify y
   Firebase. Ya está en `.gitignore`, pero sigue en el índice y en el historial:
   hace falta `git rm --cached .env` y rotar las claves expuestas.
5. **Borra `_legacy-cra/`, `_asdev-web.tar.gz` y `_asdev-delta.tar.gz`** cuando hayas
   comprobado que no te falta nada.

## Hecho con el presupuesto de physioSmart delante

`/clinicas` ya no lleva un alcance inventado: los diez módulos son los F1-F10 del
presupuesto real, las ampliaciones son los A1-A9 con sus precios orientativos, y la
comparativa a cinco años usa los mismos números que le enseñas al cliente
(3.490 € una vez frente a ≈3.900 € de cuota acumulada, y la cuota sigue).

El lenguaje sobre protección de datos también se ha ajustado al del presupuesto: se
habla de medidas técnicas y de formalizar los documentos de tratamiento, y se dice
expresamente que el responsable sigue siendo la clínica y que no incluye asesoramiento
jurídico. La versión anterior prometía más de lo que firmas.

## Lo que se ha quedado por el camino

- **Tolgee y el inglés.** El sitio es solo en español. Si algún día hace falta inglés,
  se añade con el enrutado por idioma de Astro, sin depender de un servicio externo.
- **El widget de Spotify.** Enseñar lo que estás escuchando encaja en un portfolio
  personal, no en la web con la que le pides 3.500 € a una clínica.
- **La sección «Tecnologías».** A un fisio no le dice nada qué framework usas.
- **El badge falso de «1 mensaje»** del botón de WhatsApp.
