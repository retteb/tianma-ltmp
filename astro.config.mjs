import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

function relativizeDefaultBase() {
  return {
    name: "relativize-default-base",
    hooks: {
      "astro:build:done": ({ dir }) => {
        if ((process.env.BASE_URL || "/") !== "/") return;
        const root = fileURLToPath(dir);
        const htmlFiles = [];
        const walk = (directory) => {
          for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            const full = path.join(directory, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.isFile() && full.endsWith(".html")) htmlFiles.push(full);
          }
        };
        walk(root);
        for (const file of htmlFiles) {
          const relDir = path.relative(root, path.dirname(file));
          const segments = relDir ? relDir.split(path.sep).filter(Boolean) : [];
          const relRoot = segments.length === 0 ? "." : Array(segments.length).fill("..").join("/");
          const html = fs.readFileSync(file, "utf8");
          const rewritten = html.replace(
            /\b(href|src|component-url|renderer-url|before-hydration-url)="\/(?!\/)([^"]*)"/g,
            (_, attr, suffix) => `${attr}="${suffix ? `${relRoot}/${suffix}` : `${relRoot}/`}"`,
          );
          if (rewritten !== html) fs.writeFileSync(file, rewritten, "utf8");
        }

        const astroDir = path.join(root, "_astro");
        if (fs.existsSync(astroDir)) {
          for (const entry of fs.readdirSync(astroDir, { withFileTypes: true })) {
            if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
            const full = path.join(astroDir, entry.name);
            const code = fs.readFileSync(full, "utf8");
            const rewritten = code.replace(
              /function\(([a-zA-Z_$][\w$]*)\)\{return[`"']\/[`"']\+\1\}/g,
              'function($1){return new URL("../"+$1,import.meta.url).href}',
            );
            if (rewritten !== code) fs.writeFileSync(full, rewritten, "utf8");
          }
        }
      },
    },
  };
}

export default defineConfig({
  site: process.env.SITE_URL || "http://localhost:4321",
  base: process.env.BASE_URL || "/",
  output: "static",
  integrations: [
    react(),
    // Retired v1 routes are redirect stubs (see LEGACY_ROUTES in src/config/site.ts).
    sitemap({ filter: (page) => !/\/(about|methods|results|plots|species)\/$/.test(page) }),
    relativizeDefaultBase(),
  ],
  vite: {
    server: { allowedHosts: true },
    preview: { allowedHosts: true },
    build: { modulePreload: false },
  },
});
