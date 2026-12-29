// Runs inside the rig container. Decides the order, runs every cell, and
// appends one JSON line per measurement so an interrupted run can continue.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runCell } from "./cell.mjs";
import { ask, CPUS, MOUNT, shorten, STEP_LIMIT_MS } from "./measure.mjs";
import { quantile, seededRandom, shuffled } from "./stats.mjs";

/** How often every ranked tool does every test. Fixed in PROTOCOL.md, like everything here. */
export const ROUNDS = 3;

/**
 * Limits that decide whether a cell was disturbed, and how many of them are
 * repeated: at most this share of a round, the most disturbed ones first. On a
 * computer that is always busy everything would run again and again otherwise.
 */
export const QUIET = { slowdown: 1.25, disk_slowdown: 2, interference: 0.25, repeat_share: 0.1 };
/** One stop at the time limit already makes a test a failure. After this many, asking again would only cost hours. */
export const GIVE_UP_AFTER = 2;

/**
 * Randomised block order. Each round contains every (test, tool) pair once,
 * tests and tools shuffled anew, so slow drifts of the machine hit all tools.
 * Series that run only once come last, so the main results are there first.
 */
export function planRun({ scenarios, tools, rounds, seed }) {
  const random = seededRandom(seed);
  const plan = [];
  const [main, once] = [scenarios.filter((s) => !s.rounds), scenarios.filter((s) => s.rounds)];
  for (let round = 1; round <= rounds; round++) {
    const cells = [];
    for (const scenario of [...shuffled(main, random), ...shuffled(once, random)]) {
      for (const tool of shuffled(tools, random)) {
        if (scenario.skip?.includes(tool.id) || scenario.skip?.includes(tool.group)) continue;
        if (round > Math.min(scenario.rounds ?? rounds, tool.rounds ?? rounds)) continue;
        cells.push({ round, scenario: scenario.id, tool: tool.id });
      }
    }
    plan.push(cells);
  }
  return plan;
}

export const cellKey = ({ round, scenario, tool, attempt = 1 }) => `${round}/${scenario}/${tool}/${attempt}`;

/** A fixed job unrelated to every tool, run between cells to notice a busy computer. */
function canary() {
  return JSON.parse(ask(["taskset", "-c", CPUS, "canary", path.join(MOUNT, "canary.tmp")]));
}

/** How long the fixed job takes on a quiet computer: the fastest tenth of this run. */
export function quietSpeed(cells) {
  const fastest = (key) => quantile(cells.flatMap((c) => [c.before[key], c.after[key]]), 0.1);
  return { cpu_ns: fastest("cpu_ns"), disk_ns: fastest("disk_ns") };
}

/** How busy was the computer with other things while this cell ran? 1 is the limit. Never looks at the tool's own result. */
export function disturbance(cell, quiet) {
  const slowdown = (key) => Math.max(cell.before[key], cell.after[key]) / quiet[key];
  return Math.max(slowdown("cpu_ns") / QUIET.slowdown, slowdown("disk_ns") / QUIET.disk_slowdown, cell.interference / QUIET.interference);
}
export const disturbed = (cell, quiet) => disturbance(cell, quiet) > 1;

/** Which cells of a finished round run once more: those our own harness spoiled, and the most disturbed ones. */
export function chooseRepeats(cells, quiet) {
  const spoiled = cells.filter((c) => c.crashed);
  const most = Math.ceil(cells.length * QUIET.repeat_share);
  const worst = cells.filter((c) => !c.crashed && disturbed(c, quiet)).sort((a, b) => disturbance(b, quiet) - disturbance(a, quiet));
  return [...spoiled, ...worst.slice(0, most)];
}

/**
 * Share of the measured processors that something else used, over all commands of
 * a cell together. Linux counts all work in steps of 10 ms. For a single short
 * command that is too coarse, and tools with many threads would look disturbed.
 */
export function interference(rows) {
  const steps = rows.flatMap((row) => row.steps ?? []);
  const sum = (value) => steps.reduce((total, step) => total + value(step), 0);
  const available = sum((s) => s.window_ns * s.cpus);
  return available ? Math.max(0, sum((s) => s.busy_ns - s.cpu_usage_us * 1e3)) / available : 0;
}

/** Has this tool been stopped at the time limit too often in this test? */
export const gaveUp = (finished, { scenario, tool }) =>
  finished.filter((c) => c.too_slow && c.scenario === scenario && c.tool === tool).length >= GIVE_UP_AFTER;

export function run({ tools, scenarios, rounds, seed, out, onProgress = () => {} }) {
  const samples = path.join(out, "samples.jsonl");
  fs.mkdirSync(out, { recursive: true });
  const earlier = readLines(samples);
  const finished = new Map(earlier.filter((row) => row.op === "cell").map((row) => [row.cell, row]));
  const givenUp = new Set(earlier.filter((row) => row.op === "given-up").map((row) => row.cell));
  const repeats = new Map(earlier.filter((row) => row.op === "repeats").map((row) => [row.round, row.cells]));
  const byTool = new Map(tools.map((t) => [t.id, t]));
  const byScenario = new Map(scenarios.map((s) => [s.id, s]));
  const log = fs.openSync(samples, "a");
  const plan = planRun({ scenarios, tools, rounds, seed });
  const total = plan.reduce((sum, cells) => sum + cells.length, 0);
  let done = 0;
  let before = null;

  const runOne = (cell) => {
    const key = cellKey(cell);
    if (finished.has(key) || givenUp.has(key)) return;
    if (gaveUp([...finished.values()], cell)) {
      givenUp.add(key);
      if (cell.attempt === 1) fs.writeSync(log, `${JSON.stringify({ cell: key, ...cell, op: "given-up" })}\n`);
      return;
    }
    before ??= canary();
    const started = Date.now();
    const rows = [];
    const record = (row) => void rows.push({ cell: key, ...cell, ...trim(row) });
    try {
      runCell({ tool: byTool.get(cell.tool), scenario: byScenario.get(cell.scenario), round: cell.round, dir: path.join(MOUNT, "cell"), record });
    } catch (error) {
      // A fault in this harness, not in the tool. It is kept and counted, never hidden.
      record({ op: "crash", state: "failed", reason: `${error.stack ?? error}`.slice(0, 600) });
    }
    const after = canary();
    const summary = {
      cell: key, ...cell, op: "cell", at: new Date(started).toISOString(), took_ms: Date.now() - started,
      interference: interference(rows), before, after,
      ...(rows.some((row) => row.state === "too-slow") ? { too_slow: true } : {}),
      ...(rows.some((row) => row.op === "crash") ? { crashed: true } : {}),
    };
    before = after;
    // Write a cell in one go, so a crash never leaves half a cell behind.
    fs.writeSync(log, [...rows, summary].map((row) => JSON.stringify(row)).join("\n") + "\n");
    fs.fsyncSync(log);
    finished.set(key, summary);
    onProgress({ done: done + Number(cell.attempt === 1), total, cell, took_ms: summary.took_ms, bad: rows.filter((r) => !["ok", "unsupported"].includes(r.state)) });
  };

  /** Chosen once and written down, so that a run that was interrupted repeats the same ones. */
  const repeatsOf = (round, cells) => {
    if (!repeats.has(round)) {
      const first = cells.map((cell) => finished.get(cellKey(cell))).filter(Boolean);
      repeats.set(round, chooseRepeats(first, quietSpeed([...finished.values()])).map((c) => c.cell));
      fs.writeSync(log, `${JSON.stringify({ op: "repeats", round, cells: repeats.get(round) })}\n`);
    }
    return cells.filter((cell) => repeats.get(round).includes(cellKey(cell)));
  };

  plan.forEach((cells, i) => {
    ask(["fstrim", MOUNT], { ok: [0, 1] });
    for (const [k, cell] of cells.entries()) {
      runOne({ ...cell, attempt: 1 });
      done++;
      // Now every tool has done this test equally often.
      if (cells[k + 1]?.scenario !== cell.scenario) onProgress({ finished: cell.scenario });
    }
    for (const cell of repeatsOf(i + 1, cells)) runOne({ ...cell, attempt: 2 });
    onProgress({ round: i + 1, rounds });
  });
  fs.closeSync(log);
  return { cells: finished.size };
}

/** Raw rows keep every number, but what a tool printed only when something went wrong. */
function trim(row) {
  if (!row.steps) return row;
  return {
    ...row,
    steps: row.steps.map(({ stdout, stderr, ...step }) =>
      row.state === "ok" ? step : { ...step, stdout: shorten(stdout), stderr }),
  };
}

export function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

export function describeMachine() {
  const read = (file) => {
    try {
      return fs.readFileSync(file, "utf8").trim();
    } catch {
      return null;
    }
  };
  const cpu = os.cpus();
  return {
    cpu: cpu[0]?.model?.trim() ?? "unknown",
    cpus_visible: cpu.length,
    cpus_used: CPUS,
    memory_bytes: os.totalmem(),
    memory_limit: read("/sys/fs/cgroup/memory.max"),
    kernel: os.release(),
    os: read("/etc/os-release")?.match(/^PRETTY_NAME="?([^"\n]+)/m)?.[1] ?? os.platform(),
    filesystem: ask(["findmnt", "-no", "FSTYPE,OPTIONS", MOUNT]).trim(),
    step_limit_ms: STEP_LIMIT_MS,
    node: process.version,
  };
}
