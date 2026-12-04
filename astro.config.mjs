// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import preact from "@astrojs/preact";

export default defineConfig({
  site: "https://asdev.es",
  integrations: [
    // Solo lo usa el panel comercial (/panel); el resto del sitio sigue sin JS de framework.
    preact(),
    sitemap({
      // Fuera del sitemap todo lo que lleva noindex: pedirle a Google que
      // indexe una página y decirle a la vez que no la indexe genera avisos.
      filter: (page) => !/\/(gracias|404|panel)\/?$/.test(page),
    }),
  ],
  build: { inlineStylesheets: "auto" },
});
