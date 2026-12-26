// One local entry point for the standalone and desktop packages. No runtime installation.
import { build } from "esbuild";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const result = await build({
  entryPoints: ["src/main.ts"], platform: "node", target: "node20", format: "cjs",
  bundle: true, metafile: true, outfile: "dist/dits-mcp.cjs", legalComments: "inline",
  banner: { js: "// Dits MCP 0.1.0. Bundled for local execution. See THIRD_PARTY.txt." },
});
const deps = new Set();
for (const file of Object.keys(result.metafile.inputs)) {
  const dep = file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//);
  if (dep) deps.add(dep[1]);
}
const notices = [...deps].sort().map((dep) => {
  const dir = join("node_modules", dep);
  const pkg = JSON.parse(readFileSync(join(dir, "package.json")));
  const license = ["LICENSE", "LICENSE.md", "LICENSE.txt"].find(f => existsSync(join(dir, f)));
  if (!license) throw Error(`Missing license for ${dep}`);
  return [`${dep} ${pkg.version} — ${pkg.license}`, license, "NOTICE", "NOTICE.txt"]
    .map((f, i) => i === 0 ? f : existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : "")
    .filter(Boolean).join("\n");
});
writeFileSync("dist/THIRD_PARTY.txt", notices.join("\n\n").replace(/\r\n/g, "\n") + "\n");

// Refuse stale generated files when the packager runs after a source edit.
const { createHash } = await import("node:crypto");
const { readdirSync } = await import("node:fs");
const files = ["build.mjs", "package.json", "package-lock.json", "tsconfig.json",
  ...readdirSync("src").sort().map(name => "src/" + name), "dist/dits-mcp.cjs", "dist/THIRD_PARTY.txt"];
const sha = (name) => createHash("sha256").update(readFileSync(name, "utf8").replace(/\r\n/g, "\n")).digest("hex");
writeFileSync("dist/build.json", JSON.stringify(Object.fromEntries(files.map(name => [name, sha(name)]))));
