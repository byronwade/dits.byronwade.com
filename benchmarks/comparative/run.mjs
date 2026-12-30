#!/usr/bin/env node
// Runs the whole comparison on one computer. Needs Git, Node and Docker, and
// about 40 GB of room for Docker.
//
//   node benchmarks/comparative/run.mjs            all steps, one after the other
//   node benchmarks/comparative/run.mjs build      make Dits, the other tools and the test files
//   node benchmarks/comparative/run.mjs prove      does every tool work? Nothing is timed
//   node benchmarks/comparative/run.mjs measure    the timed tests
//   node benchmarks/comparative/run.mjs safety     damaged storage and power cuts
//   node benchmarks/comparative/run.mjs publish    keep the raw data, put the results on the website
//
//   --revision SHA   Dits source to build and measure (full local Git commit)
//   --corpus-volume NAME  Docker volume with these inputs, checked against the recipe
//   --name NAME      folder for the results below runs/, by default the commit
//   --drive "..."    the model of the drive that Docker uses, shown next to the results
//
// For trying things out. Such a run cannot be published:
//   --tools a,b      only these tools
//   --tests x,y      only these tests
//   --rounds N       how often everything is timed
//   --tries N        how often storage is damaged and the power is cut
//
// A step can be stopped and started again. It goes on where it was.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { audit } from "./harness/audit.mjs";
import { readLines } from "./harness/runner.mjs";
import { joinSafety, publish as summarize } from "./harness/summarize.mjs";

const here = import.meta.dirname;
const repo = path.resolve(here, "../..");
const website = path.join(repo, "apps/web/public/benchmarks/comparative");
const STEPS = { build, prove, measure, safety, publish };
/** Nothing is timed in the safety test, so the tools are shared out among this many containers. It copies its disk all the time, so that one is small. */
const SAFETY_PARTS = 3;
const SAFETY_DISK = "2G";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    revision: { type: "string" },
    "corpus-volume": { type: "string", default: "dits-bench-corpus" },
    name: { type: "string" },
    rounds: { type: "string" },
    tries: { type: "string" },
    tools: { type: "string" },
    tests: { type: "string" },
    drive: { type: "string" },
  },
});
if (values.name && !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(values.name)) throw new Error("invalid run name");
const unknown = positionals.filter((step) => !Object.hasOwn(STEPS, step));
if (unknown.length) throw new Error(`unknown step ${unknown.join(", ")}. Known: ${Object.keys(STEPS).join(", ")}`);

const corpus = values["corpus-volume"];
if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]+$/.test(corpus)) throw new Error("invalid corpus volume");
if (values.revision != null && !/^[0-9a-f]{40}$/.test(values.revision)) throw new Error("expected a full Git commit");
const commit = ask("git", "rev-parse", "--verify", (values.revision ?? "HEAD") + "^{commit}");
const short = commit.slice(0, 8);
const image = `dits-bench-rig:${short}`;
const folder = path.join(here, "runs", values.name ?? short);
const prefix = "dits-bench-" + path.basename(folder);

for (const step of positionals.length ? positionals : Object.keys(STEPS)) {
  console.log(`\n== ${step}`);
  await STEPS[step]();
}

function build() {
  // Results belong to a commit. Changes that nobody else has would make them worthless.
  const changed = ask("git", "status", "--porcelain", "--", "apps/cli", "packages/dits-core", "Cargo.toml", "Cargo.lock");
  if (changed) throw new Error(`commit your changes to Dits first:\n${changed}`);

  const program = `dits-bench-bin:${short}`;
  if (!exists("image", program)) {
    const source = fs.mkdtempSync(path.join(os.tmpdir(), "dits-bench-"));
    ask("git", "-c", "core.autocrlf=false", "archive", "--format=tar", "--output", path.join(source, "dits-src.tar"), commit);
    docker("build", "--file", path.join(here, "rig/dits.Dockerfile"), "--tag", program, source);
    fs.rmSync(source, { recursive: true });
  }
  docker("build", "--file", path.join(here, "rig/Dockerfile"), "--build-context", `dits=docker-image://${program}`, "--tag", image, here);

  const plain = (network, ...rest) => docker("run", "--rm", "--network", network, "--entrypoint", "node", "--volume", `${here}:/rig:ro`, ...rest);
  plain("bridge", "--volume", "dits-bench-src:/src", image, "/rig/corpus/fetch.mjs", "/src");
  plain("none", "--volume", "dits-bench-src:/src:ro", "--volume", `${corpus}:/corpus`, image, "/rig/corpus/build.mjs", "/src/raw", "/corpus");
}

function prove() {
  docker("run", "--rm", ...rig(prefix + "-prove"), "prove", ...only("tools"));
}

function measure() {
  return inBackground(prefix + "-measure", rig(prefix + "-measure"), "run", ...only("rounds"), ...only("tools"), ...only("tests", "scenarios"));
}

function safety() {
  return Promise.all(Array.from({ length: SAFETY_PARTS }, (_, i) => `${prefix}-safety-${i + 1}`).map((name, i) =>
    inBackground(name, rig(name, SAFETY_DISK), "safety", "--part", `${i + 1}/${SAFETY_PARTS}`, ...only("tries"), ...only("tools"))));
}

function publish() {
  const results = summarize(folder);
  if (results.run.commit !== commit) throw new Error("supply --revision with the measured Dits commit");
  const read = (name) => JSON.parse(fs.readFileSync(path.join(folder, name), "utf8"));
  audit({
    info: read("run.json"), rows: readLines(path.join(folder, "samples.jsonl")), summary: results,
    safety: joinSafety(fs.readdirSync(folder).filter((name) => /^safety-\d+\.json$/.test(name)).map(read)),
  });
  const kept = path.join(here, "results", path.basename(folder));
  if (fs.existsSync(kept)) throw new Error("results already archived. Use a new run name");
  fs.mkdirSync(kept, { recursive: true });
  for (const name of fs.readdirSync(folder).filter((file) => /^(run\.json|samples\.jsonl|safety-\d+\.json)$/.test(file))) {
    fs.writeFileSync(path.join(kept, `${name}.gz`), gzipSync(fs.readFileSync(path.join(folder, name)), { level: 9 }));
  }
  fs.copyFileSync(path.join(folder, "latest.json"), path.join(here, "latest.json"));
  show();
  console.log(`published ${results.run.done} tests of ${results.run.rounds} rounds. The raw data is in ${path.relative(repo, kept)}`);
}

/** Container, processors and memory are the same for every step that runs the tools. Every container has a disk of its own. */
function rig(name, disk = "14G") {
  const processors = Number(ask("docker", "info", "--format", "{{.NCPU}}"));
  const own = Math.max(1, Math.floor(processors / 3));
  const host = { cpu: os.cpus()[0].model.trim(), memory: `${Math.round(os.totalmem() / 2 ** 30)} GB`, disk: values.drive, os: os.version() };
  fs.mkdirSync(folder, { recursive: true });
  return [
    // It makes a disk of its own and cuts its power, which needs the rights of the system. It has no network.
    "--privileged", "--cgroupns", "private", "--init", "--network", "none", "--memory", "5g", "--memory-swap", "5g",
    "--env", `BENCH_COMMIT=${commit}`, "--env", `BENCH_HOST=${JSON.stringify(host)}`,
    "--env", `BENCH_DISK=${disk}`, "--env", `BENCH_HARNESS_CPUS=0-${own - 1}`, "--env", `BENCH_CPUS=${own}-${processors - 1}`,
    "--volume", `${name}:/disk`, "--volume", `${corpus}:/corpus:ro`, "--volume", `${here}:/rig:ro`, "--volume", `${folder}:/out`,
    image, "node", "/rig/harness/main.mjs",
  ];
}

/** Long steps go on when this script is stopped. Starting it again follows them. */
async function inBackground(name, container, ...command) {
  const running = exists("container", name) && ask("docker", "inspect", "--format", "{{.State.Running}}", name) === "true";
  if (!running) {
    if (exists("container", name)) ask("docker", "rm", name);
    ask("docker", "run", "--detach", "--name", name, ...container, ...command, "--out", "/out");
  }
  console.log(`${name} runs in the background. To stop it: docker stop ${name}`);
  await new Promise((done) => spawn("docker", ["logs", "--follow", "--tail", running ? "5" : "all", name], { stdio: "inherit" }).on("close", done));
  const code = ask("docker", "wait", name);
  ask("docker", "rm", name);
  if (code !== "0") throw new Error(`${name} ended with ${code}`);
}

/** Only called after the full audit. Send the small status file last. */
function show() {
  fs.mkdirSync(website, { recursive: true });
  for (const name of ["latest.json", "status.json"]) {
    const [from, to] = [path.join(folder, name), path.join(website, name)];
    if (!fs.existsSync(from)) continue;
    const content = fs.readFileSync(from);
    if (fs.existsSync(to) && content.equals(fs.readFileSync(to))) continue;
    fs.writeFileSync(`${to}.part`, content);
    fs.renameSync(`${to}.part`, to);
  }
}

function only(option, as = option) {
  return values[option] ? [`--${as}`, values[option]] : [];
}

function exists(kind, name) {
  return spawnSync("docker", [kind, "inspect", name], { stdio: "ignore" }).status === 0;
}

function docker(...args) {
  const { status, error } = spawnSync("docker", args, { stdio: "inherit" });
  if (error || status) throw new Error(`docker ${args[0]} failed${error ? `: ${error.message}` : ""}`);
}

function ask(program, ...args) {
  const { status, error, stdout, stderr } = spawnSync(program, args, { cwd: repo, encoding: "utf8" });
  if (error || status) throw new Error(`${program} ${args[0]} failed: ${error?.message ?? stderr.trim()}`);
  return stdout.trim();
}
