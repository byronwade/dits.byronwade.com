// One cell = one tool doing one test once, from an empty folder.
// Every tool goes through exactly this script. A tool file can only say which
// commands it needs; it cannot change the order, the inputs or the checks.
import fs from "node:fs";
import path from "node:path";
import { applyVersion, differences, diskUsage, emptyWorkingFiles, removeTree } from "./files.mjs";
import { remount, runAction } from "./measure.mjs";
import { waitUntil } from "./tools/common.mjs";

/** What a full test does. Growth and size tests name the few steps they need. */
export const EVERYTHING = ["status-clean", "status-changed", "restore-first", "restore-latest", "verify", "tidy"];
/** These come last and only in the first round. No time score needs them, and sizes hardly vary. */
export const ONCE = ["verify", "tidy"];
export const stepsFor = (scenario, round) => (scenario.steps ?? EVERYTHING).filter((step) => round === 1 || !ONCE.includes(step));

/**
 * Version n was "exported" n days after a fixed date, never "right now". As with
 * files from real programs, the time has a fraction of a second. Dits takes whole
 * seconds as the sign of a disk with a coarse clock and then trusts them less.
 */
export const modifiedAt = (n) => new Date(Date.UTC(2026, 0, 1 + n, 12, 0, 0, 123));

/** The same clean, offline, single-user environment for everyone. */
export function baseEnv(home) {
  return {
    PATH: process.env.PATH,
    HOME: home,
    XDG_CONFIG_HOME: path.join(home, ".config"),
    XDG_CACHE_HOME: path.join(home, ".cache"),
    XDG_DATA_HOME: path.join(home, ".local/share"),
    XDG_STATE_HOME: path.join(home, ".local/state"),
    TMPDIR: path.join(home, "tmp"),
    USER: "bench",
    LOGNAME: "bench",
    LANG: "C.UTF-8",
    LC_ALL: "C.UTF-8",
    TZ: "UTC",
    TERM: "dumb",
    NO_COLOR: "1",
  };
}

export function openCell({ tool, dir }) {
  removeTree(dir);
  const ctx = { dir, revisions: [], removed: [] };
  for (const name of ["home", "project", "store", "out"]) {
    ctx[name] = path.join(dir, name);
    fs.mkdirSync(ctx[name], { recursive: true });
  }
  fs.mkdirSync(path.join(ctx.home, "tmp"));
  ctx.env = { ...baseEnv(ctx.home), ...tool.env?.(ctx) };
  return ctx;
}

function removedFiles(previous, current) {
  const kept = new Set(current.files.map((f) => f.path));
  return (previous?.files ?? []).map((f) => f.path).filter((file) => !kept.has(file));
}

/** Disk space after a save: the tool's data, and everything together. */
export function measureSpace(tool, ctx) {
  const { store, caches = [] } = tool.space(ctx);
  const history = diskUsage(store, caches);
  const cache = diskUsage(caches);
  const everything = diskUsage([ctx.project, ctx.store], caches);
  return { history, cache, everything };
}

/**
 * @param {object} options
 * @param {object} options.tool      adapter from tools/
 * @param {object} options.scenario  { id, dir, versions: [manifest, ...], steps? }
 * @param {number} options.round     only the first round does everything
 * @param {string} options.dir       empty folder on the benchmark disk
 * @param {(row: object) => void} options.record
 * @param {object} [options.stopwatch] only the tests of this harness bring their own
 */
export function runCell({ tool, scenario, round = 1, dir, record, stopwatch = { runAction, remount } }) {
  const ctx = openCell({ tool, dir });
  const context = { env: ctx.env, cwd: ctx.project };
  const wanted = new Set(stepsFor(scenario, round));
  const { versions } = scenario;
  let broken = null;

  /** Does it, writes it down and returns how it went. */
  const act = (op, plan, extra = {}) => {
    if (broken || !plan) {
      const state = broken ? "not-reached" : "unsupported";
      record({ op, ...extra, state, ...(broken ? { reason: broken } : {}) });
      return state;
    }
    const { problem, ...result } = stopwatch.runAction(plan, context);
    const state = result.timed_out ? "too-slow" : result.oom ? "out-of-memory" : !result.ok ? "failed" : problem ? "wrong" : "ok";
    record({ op, ...extra, state, ...(problem ? { reason: problem } : {}), ...result });
    return state;
  };
  const wentWrong = (state) => !["ok", "unsupported", "not-reached"].includes(state);
  const space = (at, size, extra = {}, problem = broken) =>
    void record({ op: "space", at, ...extra, state: broken ? "not-reached" : problem ? "failed" : "ok", ...(problem ? { reason: problem } : {}), ...size });
  const sizeNow = () => (broken ? null : measureSpace(tool, ctx));
  const save = (n) => {
    ctx.version = n;
    // Preparing the commands is untimed, but it is skipped once something broke.
    if (act("save", broken ? null : tool.save(ctx, n), { version: n }) !== "ok") {
      broken ??= `could not save version ${n}`;
      return;
    }
    try {
      ctx.revisions[n] = tool.revision ? tool.revision(ctx, n) : n;
    } catch (error) {
      broken = `the tool did not name version ${n}`;
      record({ op: "save-id", version: n, state: "failed", reason: error.message.slice(-300) });
    }
  };
  const restore = (n, op = "restore") => {
    if (broken) return act(op, null, { version: n });
    const plan = tool.restore(ctx, n);
    emptyWorkingFiles(ctx.project, tool.owns);
    removeTree(ctx.out);
    fs.mkdirSync(ctx.out);
    stopwatch.remount();
    const root = plan.root ?? ctx.project;
    return act(op, {
      steps: plan.steps,
      check: () => {
        const problems = differences(root, versions[n - 1], root === ctx.project ? tool.owns : undefined);
        return problems.length ? problems.join("; ") : null;
      },
    }, { version: n });
  };
  const status = (changed, extra) => {
    const plan = broken ? null : tool.status?.(ctx);
    act("status", plan && {
      steps: plan.steps,
      check: ({ steps }) => {
        const saw = plan.sawChange(steps.at(-1), steps);
        return saw === changed ? null : changed ? "missed the change" : "reported a change that is not there";
      },
    }, { changed, ...extra });
  };

  try {
    // Untimed. Loads the program itself, so no tool pays for a cold start of its own files.
    tool.version();
    const setup = tool.init(ctx);
    if (setup && act("init", setup) !== "ok") broken = "could not create a repository";
    versions.forEach((version, i) => {
      const n = i + 1;
      if (!broken) applyVersion(ctx.project, scenario.dir, version, versions[i - 1], modifiedAt(n));
      // Nobody saves in the very second they stop working. bup rightly distrusts files that
      // are newer than that, and would read them all again at the next save.
      if (!broken && n < versions.length) waitUntil(Date.now() + 1100);
      // Some tools want to be told which files are gone, as their users would do.
      ctx.removed = removedFiles(versions[i - 1], version);
      save(n);
      space("saved", sizeNow(), { version: n });
      if (n === 1 && wanted.has("status-clean")) for (let k = 0; k < 3; k++) status(false, { again: k });
    });

    if (wanted.has("status-changed")) {
      // Asked only after the last save. In some tools the answer already does part of the next save,
      // which would then look faster than it is. So the files that changed are put back instead.
      const n = versions.length;
      if (!broken) {
        applyVersion(ctx.project, scenario.dir, versions[n - 2], versions[n - 1], modifiedAt(n + 1));
        waitUntil(Date.now() + 1100);
      }
      status(true);
    }
    const first = wanted.has("restore-first") ? restore(1) : null;
    if (wanted.has("restore-latest")) restore(versions.length);
    if (wanted.has("verify")) {
      if (!broken) stopwatch.remount();
      act("verify", broken ? null : tool.verify?.(ctx));
    }
    if (wanted.has("tidy")) {
      const cleaned = act("tidy", broken ? null : tool.tidy?.(ctx));
      const size = sizeNow();
      // Tidying up must not lose anything. A small size that costs a version is worth nothing.
      // Whoever was too slow for this restore before would only be too slow again, which says nothing about the clean-up.
      const back = tool.tidy && first !== "too-slow" ? restore(1, "restore-after-tidy") : "ok";
      const problem = wentWrong(cleaned) ? "its own clean-up failed" : wentWrong(back) ? "the first version did not come back after the clean-up" : null;
      space("tidied", size, {}, broken ?? problem);
    }
  } finally {
    removeTree(dir);
  }
}
