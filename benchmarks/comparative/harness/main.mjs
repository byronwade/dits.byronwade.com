// Entry point inside the rig container.
//
//   main.mjs prove [--tools a,b]        every tool on two tiny projects, nothing published
//   main.mjs run --out /out [--rounds 3] [--seed N] [--tools a,b] [--scenarios x,y]
//   main.mjs safety --out /out [--tries 10] [--part 1/3] [--seed N] [--tools a,b]
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { ALL } from "../corpus/scenarios.mjs";
import { runCell } from "./cell.mjs";
import { distinct, assertSamePlan, wholeNumber } from "./identity.mjs";
import { fingerprint, recipe, replaceFile, sha256 } from "./files.mjs";
import { ask, MOUNT, shorten } from "./measure.mjs";
import { describeMachine, planRun, QUIET, ROUNDS, run } from "./runner.mjs";
import { damageTest, powerTest, TRIES } from "./safety.mjs";
import { countUp, publish } from "./summarize.mjs";
import { toolById, TOOLS } from "./tools/index.mjs";

const CORPUS = process.env.BENCH_CORPUS ?? "/corpus";

const { positionals: [command, ...extra], values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "/out" },
    rounds: { type: "string", default: `${ROUNDS}` },
    tries: { type: "string", default: `${TRIES}` },
    part: { type: "string", default: "1/1" },
    seed: { type: "string", default: "20261229" },
    tools: { type: "string" },
    scenarios: { type: "string" },
  },
});
if (extra.length) throw new Error("unexpected arguments. Use a comma-separated selection");
const pick = (list, all) => distinct(list ? list.split(",") : all, "selection");
const tools = pick(values.tools, TOOLS.map((t) => t.id)).map(toolById);

/** Growth and size tests only need a few steps, and patch tools have no history to grow. */
export function settings(scenario) {
  if (scenario.growth) return { steps: ["tidy"], rounds: 1, skip: ["delta"] };
  if (scenario.sweep) return { steps: ["status-clean", "restore-latest"], rounds: 1, skip: ["delta"] };
  return {};
}

function load(id) {
  const scenario = ALL.find((s) => s.id === id);
  if (!scenario) throw new Error(`unknown scenario ${id}`);
  const dir = path.join(CORPUS, id);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  if (manifest.recipe !== recipe()) throw new Error(`the test files for ${id} were made by other code. Build them again`);
  return { id, dir, versions: manifest.versions, ...settings(scenario) };
}

/** What is known about a tool before anything is measured. */
const describeTool = ({ id, name, tag, group, reference = false, rounds, site, license, facts, program, version }) => ({
  id, name, tag, group, reference, rounds, site, license, facts, version: version(),
  // Only for Dits. Its two programs call themselves by the same version number.
  program_sha256: program && sha256(ask(["which", program]).trim()),
});

function official() {
  const scenarios = pick(values.scenarios, ALL.map((s) => s.id).filter((id) => id !== "safety")).map(load);
  const file = path.join(values.out, "run.json");
  const [rounds, seed] = [wholeNumber(Number(values.rounds), "rounds"), wholeNumber(Number(values.seed), "seed", 0)];
  const info = {
    started_at: new Date().toISOString(),
    seed,
    rounds,
    planned: planRun({ scenarios, tools, rounds, seed }).flat().length,
    quiet_rules: QUIET,
    commit: process.env.BENCH_COMMIT ?? null,
    harness_sha256: fingerprint(),
    protocol_sha256: sha256(path.resolve(import.meta.dirname, "../PROTOCOL.md")),
    machine: { ...describeMachine(), host: process.env.BENCH_HOST ? JSON.parse(process.env.BENCH_HOST) : null },
    tools: tools.map(describeTool),
    scenarios: scenarios.map((s) => ({
      id: s.id, steps: s.steps ?? null, rounds: Math.min(s.rounds ?? Infinity, rounds), skip: s.skip ?? [],
      versions: s.versions.map((v) => ({
        bytes: v.bytes, files: v.files.length, change: v.change ?? null,
        sha256: createHash("sha256").update(v.files.map((f) => `${f.path}\0${f.sha256}\n`).join("")).digest("hex"),
      })),
    })),
  };
  fs.mkdirSync(values.out, { recursive: true });
  if (fs.existsSync(file)) {
    const earlier = JSON.parse(fs.readFileSync(file, "utf8"));
    assertSamePlan(earlier, info);
    if (earlier.finished_at) return publish(values.out);
    info.started_at = earlier.started_at;
  } else if (fs.existsSync(path.join(values.out, "samples.jsonl"))) {
    throw new Error("samples have no run metadata. Use a new output folder");
  }
  replaceFile(file, JSON.stringify(info, null, 1));
  const began = Date.now();
  let counted = 0;
  let news = false;
  run({
    tools, scenarios, rounds, seed, out: values.out,
    // Called between two measurements, so nothing here can disturb one.
    onProgress({ finished, round, done, total, cell, took_ms, bad }) {
      if (finished || round) {
        if (round) console.log(`--- round ${round} of ${rounds} done after ${((Date.now() - began) / 60000).toFixed(1)} min`);
        // Whole tests only, so that nobody is compared with somebody who has done less.
        if (news) publish(values.out);
        news = false;
        return;
      }
      news = true;
      if (Date.now() - counted > 60_000) {
        countUp(values.out, done, total);
        counted = Date.now();
      }
      const notes = bad.map((r) => `${r.op}${r.version ? ` v${r.version}` : ""} ${r.state}${r.reason ? ` (${r.reason})` : ""}`).join(", ");
      console.log(`${done}/${total} r${cell.round}${cell.attempt > 1 ? `.${cell.attempt}` : ""} ${cell.scenario} ${cell.tool} ${(took_ms / 1000).toFixed(1)}s${notes ? `  !! ${notes}` : ""}`);
    },
  });
  replaceFile(file, JSON.stringify({ ...info, finished_at: new Date().toISOString() }, null, 1));
  publish(values.out);
}

/**
 * Damaged storage and power cuts. Writes after every tool, so it can be stopped
 * and continued. Nothing is timed here, so several containers can each do a part
 * of the tools at the same time.
 */
function safety() {
  if (!/^\d+\/\d+$/.test(values.part)) throw new Error("invalid part");
  const [part, parts] = values.part.split("/").map((value) => wholeNumber(Number(value), "part"));
  if (part > parts) throw new Error("invalid part");
  const file = path.join(values.out, `safety-${part}.json`);
  const scenario = load("safety");
  const [tries, seed] = [wholeNumber(Number(values.tries), "tries"), wholeNumber(Number(values.seed), "seed", 0)];
  const scope = tools.filter((t) => t.group !== "delta");
  const plan = {
    harness_sha256: fingerprint(), tries, seed, parts, commit: process.env.BENCH_COMMIT ?? null,
    input_sha256: sha256(path.join(scenario.dir, "manifest.json")),
    versions: scope.map(describeTool),
  };
  const report = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { ...plan, tools: {} };
  const { tools: completed, ...previous } = report;
  assertSamePlan(previous, plan);
  const assigned = scope.filter((_, i) => i % parts === part - 1);
  if (Object.keys(completed).some((id) => !assigned.some((tool) => tool.id === id))) throw new Error("unexpected tool in safety part");
  for (const tool of assigned) {
    const result = (report.tools[tool.id] ??= {});
    for (const [name, test, shift] of [["damage", damageTest, 0], ["power", powerTest, 1]]) {
      if (result[name] && !result[name].error) continue;
      const started = Date.now();
      try {
        result[name] = test({ tool, scenario, dir: path.join(MOUNT, "safety"), tries, seed: seed + shift });
      } catch (error) {
        result[name] = { error: shorten(error.message) };
      }
      replaceFile(file, JSON.stringify(report, null, 1));
      const { cases, ...short } = result[name];
      void cases;
      console.log(`${tool.id} ${name} ${((Date.now() - started) / 1000).toFixed(0)}s ${JSON.stringify(short)}`);
    }
  }
}

/** Shows that an adapter really saves, notices, checks and restores before anything is timed. */
function prove() {
  const dir = path.join(MOUNT, "prove-corpus");
  const samples = tinyProjects(dir);
  let failed = 0;
  for (const tool of tools) {
    const rows = [];
    let crash = null;
    for (const [sample, versions] of Object.entries(samples)) {
      try {
        runCell({ tool, scenario: { id: sample, dir: path.join(dir, sample), versions }, dir: path.join(MOUNT, "cell"), record: (row) => rows.push({ sample, ...row }) });
      } catch (error) {
        crash ??= `${sample}: ${error.message}`;
      }
    }
    const bad = rows.filter((r) => !["ok", "unsupported"].includes(r.state));
    const missing = rows.filter((r) => r.state === "unsupported").map((r) => r.op);
    let version = "?";
    try {
      version = tool.version();
    } catch (error) {
      crash ??= `version: ${error.message}`;
    }
    if (bad.length || crash) failed++;
    console.log(`${bad.length || crash ? "FAIL" : "ok  "} ${tool.id.padEnd(11)} ${version.padEnd(28)} ${rows.filter((r) => r.state === "ok").length} steps` +
      `${missing.length ? `, no ${[...new Set(missing)].join("/")}` : ""}`);
    if (crash) console.log(`     crashed: ${crash}`);
    const helpers = rows.flatMap((r) => (r.steps ?? []).filter((s) => s.lingered).map((s) => `${r.op} ${Math.round(s.settle_ns / 1e6)} ms${s.idle_helpers ? " (then idle)" : ""}`));
    if (helpers.length) console.log(`     left helpers running: ${[...new Set(helpers)].slice(0, 6).join(", ")}`);
    for (const row of bad.slice(0, 3)) {
      const last = row.steps?.at(-1);
      console.log(`     ${row.sample}: ${row.op} v${row.version ?? ""} ${row.state} ${row.reason ?? ""}`);
      if (last) console.log(`       $ ${last.argv.join(" ")} -> ${last.exit}\n       ${`${last.stderr}${last.stdout}`.trim().slice(-500).replaceAll("\n", "\n       ")}`);
    }
  }
  ask(["rm", "-rf", dir]);
  process.exitCode = failed ? 1 : 0;
}

/**
 * Two projects in three versions each. The first has a little of everything: text, media-like
 * bytes, folders, spaces, a script, removed and added files. The second is only text, because
 * tools that are told which files are large have to cope with a project without any.
 */
function tinyProjects(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  let state = 1;
  const noise = (n) => {
    const out = Buffer.allocUnsafe(n);
    for (let i = 0; i < n; i++) out[i] = (state = (Math.imul(state, 1103515245) + 12345) >>> 0) >>> 16;
    return out;
  };
  const clip = noise(3_000_000);
  const photo = noise(400_000);
  const v1 = {
    "film/clip one.mp4": clip, "film/deep/er/still.png": photo, "notes/readme.md": Buffer.from("# Hello\n\nfirst\n"), ".hidden": Buffer.from("keep this too\n"),
    "tools/run.sh": Buffer.from("#!/bin/sh\necho hi\n"), "notes/old.txt": Buffer.from("goes away\n"),
  };
  const v2 = {
    ...v1, "film/clip one.mp4": Buffer.concat([clip.subarray(0, 1_000_000), Buffer.from("inserted"), clip.subarray(1_000_000)]),
    "notes/readme.md": Buffer.from("# Hello\n\nsecond\n"), "film/new.wav": noise(100_000),
  };
  delete v2["notes/old.txt"];
  const v3 = { ...v2, "film/deep/er/still.png": photo.subarray(0, 390_000) };
  const program = { "readme.md": Buffer.from("# Hello\n"), "src/main.c": Buffer.from("int main(void) { return 0; }\n") };
  const changed = { ...program, "src/main.c": Buffer.from("int main(void) { return 1; }\n"), "src/new.c": Buffer.from("// comes later\n") };
  const write = (sample, versions) => versions.map((files, i) => ({
    dir: `v${i + 1}`,
    files: Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)).map(([rel, data]) => {
      const file = path.join(dir, sample, `v${i + 1}`, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
      return { path: rel, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex"), executable: rel.endsWith(".sh") };
    }),
  }));
  return {
    mixed: write("mixed", [v1, v2, v3]),
    text: write("text", [{ ...program, "src/old.c": Buffer.from("// goes away\n") }, changed, { ...changed, "readme.md": Buffer.from("# Hello again\n") }]),
  };
}

if (command === "prove") prove();
else if (command === "run") official();
else if (command === "safety") safety();
else throw new Error("usage: main.mjs prove|run|safety");
