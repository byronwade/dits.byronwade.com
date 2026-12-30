// One stopwatch for every tool. Wraps rig/measure.c and adds up the commands
// that make up one user-visible action (for example `git add` + `git commit`).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const CPUS = process.env.BENCH_CPUS ?? "4-11";
export const CGROUP = process.env.BENCH_CGROUP ?? "/sys/fs/cgroup";
export const MOUNT = process.env.BENCH_MOUNT ?? "/bench";
/** What the tools print goes here, not onto the measured disk. */
export const LOGS = "/tmp/bench-logs";
/** A step that takes longer than this, its helpers included, is stopped and reported as "took too long". */
export const STEP_LIMIT_MS = Number(process.env.BENCH_STEP_LIMIT_MS ?? 300_000);

/** The start and the end, because some tools say what went wrong first and others last. */
export const shorten = (text, most = 3000) => (text.length > most ? `${text.slice(0, most / 2)}\n[…]\n${text.slice(-most / 2)}` : text);
const printed = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");

/**
 * Run a single command under the stopwatch. `flush` says whether the disk is
 * flushed before (off the clock) and after it (on the clock). `powerCut`
 * ("timeout" or "end") is for the safety test, which must never flush.
 */
export function runStep(step, { env, cwd, powerCut, flush = "both" }) {
  fs.mkdirSync(LOGS, { recursive: true });
  const files = Object.fromEntries(["json", "out", "err"].map((k) => [k, path.join(LOGS, `step.${k}`)]));
  for (const file of Object.values(files)) fs.rmSync(file, { force: true });
  const limit = String(step.limitMs ?? STEP_LIMIT_MS);
  const options = [
    "--out", files.json, "--cgroup", CGROUP, "--cpus", CPUS, "--disk", MOUNT,
    ...(powerCut ? ["--power-cut", MOUNT, "--power-cut-when", powerCut] : ["--flush", flush]),
    "--cwd", step.cwd ?? cwd, "--stdout", files.out, "--stderr", files.err,
    "--timeout-ms", limit, "--linger-ms", limit,
  ];
  if (step.stdin) options.push("--stdin", step.stdin);
  const helper = spawnSync("measure", [...options, "--", ...step.argv], {
    env: { ...env, ...step.env },
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (helper.status !== 0) {
    throw new Error(`measure failed (${helper.status}) for ${step.argv.join(" ")}: ${helper.stderr}`);
  }
  const raw = JSON.parse(fs.readFileSync(files.json, "utf8"));
  const accepted = step.ok ?? [0];
  return {
    argv: step.argv,
    ...raw,
    ok: accepted.includes(raw.exit) && !raw.timed_out && !raw.linger_killed && raw.oom_kills <= 0,
    stdout: printed(files.out),
    stderr: shorten(printed(files.err)),
  };
}

/**
 * Run every command of one action, stopping at the first failure. An action is
 * a list of commands, or `{ steps, check }` when the exit code alone does not
 * tell whether it worked. `check` returns null or what went wrong.
 *
 * The disk is flushed once at the end, not after every command. Otherwise tools
 * that need two commands for one save would pay twice.
 */
export function runAction(plan, context) {
  const { steps, check } = Array.isArray(plan) ? { steps: plan } : plan;
  const done = [];
  for (const [i, step] of steps.entries()) {
    const [first, last] = [i === 0, i === steps.length - 1];
    const result = runStep(step, { ...context, flush: first && last ? "both" : first ? "before" : last ? "after" : "none" });
    done.push(result);
    if (!result.ok) break;
  }
  const total = { ...combine(done), steps: done };
  return { ...total, problem: (total.ok && check?.(total)) || null };
}

/**
 * Add up an action. Times, CPU and disk traffic are sums. Memory is the
 * highest single command, because the commands run one after another.
 */
export function combine(steps) {
  const sum = (key) => steps.reduce((total, s) => total + s[key], 0);
  const max = (key) => steps.reduce((most, s) => Math.max(most, s[key]), 0);
  return {
    ok: steps.length > 0 && steps.every((s) => s.ok),
    timed_out: steps.some((s) => s.timed_out || s.linger_killed),
    oom: steps.some((s) => s.oom_kills > 0),
    // What you wait for before you can type again.
    wall_ms: sum("wall_ns") / 1e6,
    // Extra time until background helpers finished and the data is on the disk.
    flush_ms: (sum("settle_ns") + sum("sync_ns")) / 1e6,
    cpu_ms: sum("cpu_usage_us") / 1e3,
    memory_bytes: max("anon_peak"),
    memory_with_cache_bytes: max("cgroup_peak"),
    largest_process_bytes: max("maxrss_kb") * 1024,
    memory_samples: steps.reduce((least, s) => Math.min(least, s.samples), Infinity),
    disk_read_bytes: sum("disk_read_bytes"),
    disk_written_bytes: sum("disk_written_bytes"),
    cpu_wait_ms: sum("cpu_wait_us") / 1e3,
    background: steps.some((s) => s.lingered),
  };
}

export const pause = (ms) => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Untimed command, for things the harness needs to know (version ids, versions).
 * Some tools leave a helper running. It is stopped after half a second, as after
 * timed commands. Otherwise it would do work for the next timed command that
 * nobody counts.
 */
export function ask(argv, { cwd, env, input, ok = [0] } = {}) {
  const group = path.join(CGROUP, "untimed");
  fs.mkdirSync(group, { recursive: true });
  const inGroup = ["-c", 'echo $$ > "$0/cgroup.procs" && exec "$@"', group, ...argv];
  const result = spawnSync("sh", inGroup, { cwd, env, input, encoding: "utf8", maxBuffer: 1 << 28 });
  const helpers = () => /populated 1/.test(fs.readFileSync(path.join(group, "cgroup.events"), "utf8"));
  if (helpers()) {
    pause(500);
    fs.writeFileSync(path.join(group, "cgroup.kill"), "1");
    while (helpers()) pause(1);
  }
  if (result.error) throw result.error;
  if (!ok.includes(result.status)) {
    throw new Error(`${argv.join(" ")} exited with ${result.status}: ${(result.stderr || result.stdout).slice(-600)}`);
  }
  return result.stdout;
}

/** Processes that still use something on the benchmark disk. */
function usersOfDisk() {
  const pids = fs.readdirSync("/proc").filter((name) => /^\d+$/.test(name));
  return pids.filter((pid) => {
    try {
      const open = fs.readdirSync(`/proc/${pid}/fd`).map((fd) => `fd/${fd}`);
      return ["cwd", "root", "exe", ...open].some((name) => {
        const target = fs.readlinkSync(`/proc/${pid}/${name}`);
        return target === MOUNT || target.startsWith(`${MOUNT}/`);
      });
    } catch {
      return false; // It ended in the meantime.
    }
  }).map((pid) => `${pid} ${printed(`/proc/${pid}/comm`).trim()}`);
}

/** Right after a program was stopped, Linux can need a moment until it lets go of the last file. */
function unmount() {
  for (let left = 100; ; left--) {
    try {
      return ask(["umount", MOUNT]);
    } catch (error) {
      if (left === 0 || !/busy/.test(error.message)) throw new Error(`${error.message.trim()} In use by: ${usersOfDisk().join(", ") || "nobody"}`);
      pause(50);
    }
  }
}

let device;
/**
 * Take the benchmark disk out and put it back in. Afterwards nothing of it is
 * left in memory, neither file contents nor names, as after a restart. While
 * it is out, `meanwhile` may copy the file that the disk is made of.
 */
export function remount(meanwhile) {
  device ??= ask(["findmnt", "-no", "SOURCE", MOUNT]).trim();
  unmount();
  try {
    meanwhile?.(ask(["losetup", "--noheadings", "--output", "BACK-FILE", device]).trim());
  } finally {
    ask(["mount", device, MOUNT]);
  }
}
