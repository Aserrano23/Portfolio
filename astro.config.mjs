// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://asdev.es",
  integrations: [
    sitemap({
      // Fuera del sitemap todo lo que lleva noindex: pedirle a Google que
      // indexe una página y decirle a la vez que no la indexe genera avisos.
      filter: (page) => !/\/(gracias|404)\/?$/.test(page),
    }),
  ],
  build: { inlineStylesheets: "auto" },
});
