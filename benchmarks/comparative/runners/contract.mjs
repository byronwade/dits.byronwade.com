import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function has(bin) {
  if (bin.includes("/") || bin.includes("\\") || path.isAbsolute(bin)) return existsSync(bin);
  const cmd = process.platform === "win32" ? "where" : "command";
  const args = process.platform === "win32" ? [bin] : ["-v", bin];
  return spawnSync(cmd, args, { shell: process.platform !== "win32" }).status === 0;
}

export function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", cwd: opts.cwd, env: opts.env ?? process.env });
  if (r.status !== 0 && !opts.allowFail) {
    throw new Error(`${cmd} ${args.join(" ")} -> ${r.status}\n${r.stderr}`);
  }
  return r;
}

const DEFAULT_BIN = fileURLToPath(
  new URL(
    `../../../target/release/dits${process.platform === "win32" ? ".exe" : ""}`,
    import.meta.url,
  ),
);

export const DITS = process.env.DITS_BIN || DEFAULT_BIN;
