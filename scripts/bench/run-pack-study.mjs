import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");

function run(cmd, args) {
  return execFileSync(cmd, args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

const gitSha = run("git", ["rev-parse", "HEAD"]);
const rustc = run("rustc", ["--version"]);
const cpus = os.cpus();
const cpuModel = cpus[0]?.model?.trim() || "unknown";

const raw = run("cargo", [
  "test",
  "--release",
  "--locked",
  "-p",
  "dits",
  "--test",
  "packfile_bench",
  "--",
  "--ignored",
  "--nocapture",
]);

const workloads = [];
for (const line of raw.split(/\r?\n/)) {
  const idx = line.indexOf("DITSPACK_BENCH ");
  if (idx === -1) continue;
  workloads.push(JSON.parse(line.slice(idx + "DITSPACK_BENCH ".length)));
}

if (workloads.length === 0) {
  throw new Error("No DITSPACK_BENCH output lines captured.");
}

const report = {
  schema: 1,
  maturity: "Experimental",
  adr: "docs/adr/0018-experimental-packfile-v1-and-batch-durability.md",
  meta: {
    timestamp: new Date().toISOString(),
    git_sha: gitSha,
    node: process.version,
    rustc,
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpu: cpuModel,
  },
  notes: [
    "Measured on disposable temp directories with default filesystem buffering.",
    "loose_per_chunk_fsync mirrors Windows atomic::write_out() calling sync_all() per loose file.",
    "ditspack_v1_single_fsync calls sync_all() once for .pack plus once for atomic .idx publication (2 fsync calls total).",
    "random_read_64_verified_ms seeks and BLAKE3-verifies 64 pseudo-random chunks via DITSIDX1 binary search.",
  ],
  workloads,
};

const json = JSON.stringify(report, null, 2) + "\n";
for (const rel of [
  "benchmarks/packfile-durability.json",
  "apps/web/public/benchmarks/packfile-durability.json",
]) {
  const dest = path.join(root, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, json, "utf8");
  console.log(`wrote ${rel}`);
}
