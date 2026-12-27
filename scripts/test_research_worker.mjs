// Test the actual OpenNext output under workerd with no provider or remote access.
// Run from the repository root after an OpenNext build. No upload path exists.
import { isDeepStrictEqual } from "node:util";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions, kCurrentWorker } from "miniflare";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = resolve(root, "apps/web");
const cli = resolve(root, "node_modules/wrangler/bin/wrangler.js");
const config = JSON.parse(readFileSync(resolve(web, "wrangler.jsonc"), "utf8"));
const output = resolve(root, "target");
const channel = process.argv[2];
if (process.argv.length > 3 || (channel && !["chrome", "msedge"].includes(channel)))
  throw Error("Optional browser must be chrome or msedge");
// Never let the publication job replace the public gateway, attach routes,
// expose an origin hostname or acquire a new binding without explicit review.
const origin = "dits-byronwade-com-origin";
if (!isDeepStrictEqual(config, {
  $schema: "../../node_modules/wrangler/config-schema.json",
  main: ".open-next/worker.js", name: origin,
  workers_dev: false, preview_urls: false, keep_names: false,
  compatibility_date: "2026-12-20",
  compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
  assets: { directory: ".open-next/assets", binding: "ASSETS" },
  images: { binding: "IMAGES" },
  services: [{ binding: "WORKER_SELF_REFERENCE", service: origin }],
  placement: { mode: "smart" },
  observability: { enabled: true, head_sampling_rate: 1 },
})) throw Error("Unexpected publication origin or Worker settings");
if (!existsSync(resolve(web, config.main))) throw Error("Build OpenNext first");
mkdirSync(output, { recursive: true });
const parent = realpathSync(output);
const tmp = mkdtempSync(resolve(parent, "worker-check-"));
const python = process.env.DITS_VERIFY_PYTHON || (process.platform === "win32" ? "python" : "python3");
const env = Object.fromEntries(["PATH", "SystemRoot", "COMSPEC", "PATHEXT", "TEMP", "TMP", "TMPDIR",
  "LANG", "USERPROFILE", "HOME", "APPDATA", "LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"].filter(k => process.env[k]).map(k => [k, process.env[k]]));
Object.assign(env, { WRANGLER_SEND_METRICS: "false", WRANGLER_LOG: "error", WRANGLER_HOME: tmp,
  WRANGLER_LOG_PATH: resolve(tmp, "local.log"), NEXT_TELEMETRY_DISABLED: "1",
  CI: "1", NO_COLOR: "1", DO_NOT_TRACK: "1", npm_config_offline: "true" });

async function run(cwd, file, args) {
  await new Promise((accept, reject) => {
    const p = spawn(file, args, { env, cwd, windowsHide: true, stdio: ["ignore", "inherit", "inherit"],
      shell: false, timeout: 180_000 });
    p.once("error", reject);
    p.once("exit", code => code === 0 ? accept() : reject(Error("Local Worker verification failed")));
  });
}

let worker;
try {
  await run(web, process.execPath, [cli, "deploy", "--config", "wrangler.jsonc", "--dry-run", "--outdir", tmp]);
  worker = new Miniflare(convertV4MiniflareOptions({
    host: "127.0.0.1", port: 0, cf: false, verbose: false,
    name: config.name, modules: true, scriptPath: resolve(tmp, "worker.js"), modulesRoot: tmp,
    compatibilityDate: config.compatibility_date, compatibilityFlags: config.compatibility_flags,
    assets: { ...config.assets, directory: resolve(web, config.assets.directory), routerConfig: { has_user_worker: true } },
    images: config.images,
    serviceBindings: { WORKER_SELF_REFERENCE: kCurrentWorker },
    outboundService: () => new Response("External requests disabled", { status: 403 }),
  }));
  const base = (await worker.ready).origin;
  for (const path of ["/", "/docs/getting-started", "/benchmarks", "/research"]) {
    const response = await fetch(base + path, { redirect: "error", signal: AbortSignal.timeout(15000) });
    const html = await response.text();
    if (html.includes("__name(") || html.includes("/_next/image?url=%2Fdits.png"))
      throw Error("Bundler broke the inline theme script or logo route at " + path);
    if (response.status !== 200 || !html.includes("<h1") || !html.includes("</html>"))
      throw Error("Missing or incomplete Worker HTML at " + path);
  }
  for (const name of ["latest.json", "history.json", "comparative/latest.json"]) {
    const path = "/benchmarks/" + name;
    const data = await fetch(base + path, { redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!data.ok || !Buffer.from(await data.arrayBuffer()).equals(readFileSync(resolve(web, "public" + path))))
      throw Error("Benchmark does not match its public artifact");
  }
  await run(root, python, ["-B", "-c",
    "import sys; from research.publication.delivery import verify_site, CATALOG, parse; " +
    "verify_site(sys.argv[1], parse(CATALOG.read_bytes()))", base]);
  console.log("Worker HTML, benchmark bytes, catalog, edition links and manifest hashes passed.");
  if (channel) await run(root, python, ["-I", "-B", "scripts/test_research_site.py", base, "--channel", channel]);
} finally {
  await worker?.dispose();
  if (dirname(realpathSync(tmp)) === parent && basename(tmp).startsWith("worker-check-"))
    rmSync(tmp, { recursive: true, maxRetries: 3 });
}
