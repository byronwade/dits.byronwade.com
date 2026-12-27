// Private entry point. No TanStack route, public directory or Cloudflare binding.
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const target = resolve(app, "../../target/operator");
const virtualId = "virtual:operator-entry";
const resolvedId = "\0" + virtualId;

await mkdir(target, { recursive: true });
await build({
  root: app,
  configFile: false,
  logLevel: "warn",
  resolve: { alias: { "@": resolve(app, "src") } },
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "dits-operator-entry",
      resolveId(id) {
        if (id === virtualId) return resolvedId;
      },
      load(id) {
        if (id === resolvedId) {
          return `import "@/styles/globals.css";\nimport "@/operator/index.tsx";\n`;
        }
      },
    },
    tailwindcss(),
    react(),
  ],
  build: {
    outDir: target,
    emptyOutDir: true,
    copyPublicDir: false,
    minify: true,
    target: "es2022",
    cssCodeSplit: false,
    rolldownOptions: {
      input: virtualId,
      output: {
        format: "iife",
        entryFileNames: "app.js",
        assetFileNames: (info) =>
          info.names?.some((n) => n.endsWith(".css")) ? "app.css" : "[name][extname]",
      },
    },
  },
});
await copyFile(resolve(app, "src/operator/index.html"), resolve(target, "index.html"));
