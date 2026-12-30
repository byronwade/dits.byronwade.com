// Test the built TanStack Start + Vite Worker output over loopback with no
// provider or remote access. No upload path exists.
import { isDeepStrictEqual } from "node:util";
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = resolve(root, "apps/web");
const viteBin = resolve(root, "node_modules/vite/bin/vite.js");
const config = JSON.parse(readFileSync(resolve(web, "wrangler.jsonc"), "utf8"));
const channel = process.argv[2];
if (process.argv.length > 3 || (channel && !["chrome", "msedge"].includes(channel))) {
  throw Error("Optional browser must be chrome or msedge");
}
if (
  !isDeepStrictEqual(config, {
    $schema: "node_modules/wrangler/config-schema.json",
    name: "dits-byronwade-com",
    workers_dev: false,
    account_id: "7394204a70731bdea88aef080b02ad21",
    compatibility_date: "2026-12-26",
    compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
    main: "./src/server.ts",
    placement: { mode: "smart" },
    observability: { logs: { enabled: true } },
  })
) {
  throw Error("Unexpected Worker settings in apps/web/wrangler.jsonc");
}
if (!existsSync(resolve(web, "dist/client")) || !existsSync(resolve(web, "dist/server"))) {
  throw Error("Build apps/web with Vite first");
}

const port = await new Promise((accept, reject) => {
  const s = createServer();
  s.once("error", reject);
  s.listen(0, "127.0.0.1", () => {
    const addr = s.address();
    s.close(() => accept(addr.port));
  });
});

const python =
  process.env.DITS_VERIFY_PYTHON || (process.platform === "win32" ? "python" : "python3");
const env = Object.fromEntries(
  [
    "PATH",
    "SystemRoot",
    "COMSPEC",
    "PATHEXT",
    "TEMP",
    "TMP",
    "TMPDIR",
    "LANG",
    "USERPROFILE",
    "HOME",
    "APPDATA",
    "LOCALAPPDATA",
    "ProgramFiles",
    "ProgramFiles(x86)",
    "ProgramW6432",
  ]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);
Object.assign(env, {
  WRANGLER_SEND_METRICS: "false",
  CI: "1",
  NO_COLOR: "1",
  DO_NOT_TRACK: "1",
});

async function run(cwd, file, args) {
  await new Promise((accept, reject) => {
    const p = spawn(file, args, {
      env,
      cwd,
      windowsHide: true,
      stdio: ["ignore", "inherit", "inherit"],
      shell: false,
      timeout: 180_000,
    });
    p.once("error", reject);
    p.once("exit", (code) =>
      code === 0 ? accept() : reject(Error("Local Worker verification failed")),
    );
  });
}

const preview = spawn(
  process.execPath,
  [viteBin, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  { env, cwd: web, windowsHide: true, stdio: ["ignore", "ignore", "inherit"], shell: false },
);
const base = `http://127.0.0.1:${port}`;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (preview.exitCode !== null) throw Error("vite preview exited early");
    try {
      const r = await fetch(base + "/", { signal: AbortSignal.timeout(2000) });
      if (r.ok) {
        await r.body?.cancel();
        ready = true;
        break;
      }
    } catch {
      // Wait for loopback server startup.
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!ready) throw Error("vite preview did not become ready");

  for (const path of ["/", "/docs/getting-started", "/benchmarks", "/research"]) {
    const response = await fetch(base + path, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const html = await response.text();
    if (response.status !== 200 || !html.includes("<h1") || !html.includes("</html>")) {
      throw Error("Missing or incomplete Worker HTML at " + path);
    }
  }
  const benchmarkFiles = [
    "latest.json",
    "history.json",
    "packfile-durability.json",
    "comparative/adapter-checks.json",
  ];
  if (existsSync(resolve(web, "public/benchmarks/comparative/latest.json"))) {
    benchmarkFiles.push("comparative/latest.json", "comparative/status.json");
  }
  for (const name of benchmarkFiles) {
    const path = "/benchmarks/" + name;
    const data = await fetch(base + path, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (
      !data.ok ||
      !Buffer.from(await data.arrayBuffer()).equals(readFileSync(resolve(web, "public" + path)))
    ) {
      throw Error("Benchmark does not match its public artifact");
    }
  }
  await run(root, python, [
    "-B",
    "-c",
    "import sys; from research.publication.delivery import verify_site, CATALOG, parse; " +
      "verify_site(sys.argv[1], parse(CATALOG.read_bytes()))",
    base,
  ]);
  console.log("Worker HTML, benchmark bytes, catalog, edition links and manifest hashes passed.");
  if (channel) {
    await run(root, python, ["-I", "-B", "scripts/test_research_site.py", base, "--channel", channel]);
  }
} finally {
  preview.kill();
  await new Promise((resolveExit) => {
    if (preview.exitCode !== null) return resolveExit();
    preview.once("exit", resolveExit);
    setTimeout(resolveExit, 5000);
  });
}
