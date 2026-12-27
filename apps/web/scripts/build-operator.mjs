// Private entry point. No Next route, public directory or Cloudflare binding.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const target = resolve(app, "../../target/operator");
const source = resolve(app, "src/app/globals.css");
await mkdir(target, { recursive: true });
await build({
  absWorkingDir: app, entryPoints: ["src/operator/index.tsx"],
  outfile: resolve(target, "app.js"), bundle: true, platform: "browser",
  jsx: "automatic", minify: true, target: "es2022", tsconfig: "tsconfig.json",
  define: { "process.env.NODE_ENV": '"production"' },
});
const css = await readFile(source, "utf8");
const result = await postcss([tailwind({ base: resolve(app, "src"), optimize: true })])
  .process(css, { from: source, to: resolve(target, "app.css"), map: false });
await writeFile(resolve(target, "app.css"), result.css);
await copyFile(resolve(app, "src/operator/index.html"), resolve(target, "index.html"));
