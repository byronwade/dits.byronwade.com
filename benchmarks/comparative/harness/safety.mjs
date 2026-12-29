// Two questions no speed chart answers.
//
//  Damage: one single bit in the tool's own storage flips, as on an ageing
//  disk. Does its check command notice? What does a restore do?
//    exact       the files come back unharmed, the damage did not matter
//    refused     the tool ends with an error, whatever it wrote until then
//    warned      files are damaged or missing. It says so, but ends as if all was well
//    wrong       files are damaged or missing, and it does not say a word
//
//  Power cut: the power fails, either while a save is running or the moment it
//  says it is done. What does it take until you can go on? That means the next
//  save works, and after it every version comes back exact.
//    kept        nothing, the new version is there
//    save-again  the new version has to be saved again
//    repair      a repair from the tool's own manual or its public issue list, or else
//                the same last try for every tool: without the files that were left empty
//    stuck       nothing helps, but the older version is fine
//    lost        nothing helps, and the older version is damaged too
//
// The power cut is real for the file system: ext4 drops everything that has not
// reached the disk. Every try starts from a copy of the whole disk. Copied files
// would have other numbers and dates, and a tool that remembers those would read
// everything again and look better than after a real power cut. Places and moments
// come from the same random numbers for every tool.
import fs from "node:fs";
import path from "node:path";
import { modifiedAt, openCell } from "./cell.mjs";
import { applyVersion, differences, emptyWorkingFiles, listFiles, removeTree } from "./files.mjs";
import { ask, remount, runAction, runStep, shorten } from "./measure.mjs";
import { median, seededRandom } from "./stats.mjs";

/** How often a bit is flipped, and how often the power fails during a save. Half as often it fails at the end. */
export const TRIES = 10;

/** For clean timing the tools run quietly. Here they may talk, so that no warning is lost. */
const loud = (steps) => steps.map((step) => ({ ...step, argv: step.argv.filter((arg) => !["-q", "-quiet", "--quiet"].includes(arg)) }));
/** The same words for every tool. File names such as strerror.c do not match. */
const COMPLAINT = /\b(warn(ing)?|errors?|corrupt\w*|damaged?|mismatch\w*|invalid|failed|failure|does(n't| not) (agree|match))\b/i;
/** What a command printed, line by line, without the numbers and ids that change each time. */
const spoken = (result) =>
  result.steps.flatMap((s) => `${s.stderr}\n${s.stdout}`.split("\n")).map((line) => ({ line, words: line.replace(/[0-9a-f]{6,}|\d+/gi, "#").trim() }));

/** Works on throw-away copies of the disk, so one accident never influences the next. */
class Bench {
  constructor({ tool, scenario, dir }) {
    Object.assign(this, { tool, scenario, dir });
    this.ctx = openCell({ tool, dir });
    this.context = { env: this.ctx.env, cwd: this.ctx.project };
    /** What the tool prints when all is well. Only filled before anything is damaged. */
    this.usual = new Set();
    this.healthy = true;
    this.copies = {};
    const setup = tool.init(this.ctx);
    if (setup) this.must(runAction(loud(setup), this.context), "init");
  }

  must(result, what) {
    if (result.ok && !result.problem) return result;
    throw new Error(`${what}: ${result.problem ?? said(result)}`);
  }

  /** Only the power test needs a third version. It takes the project back to how it was in the first. */
  version(n) {
    return this.scenario.versions[n === 3 ? 0 : n - 1];
  }

  put(n) {
    const [now, before] = [this.version(n), this.version(n - 1)];
    applyVersion(this.ctx.project, this.scenario.dir, now, before, modifiedAt(n));
    const kept = new Set(now.files.map((f) => f.path));
    this.ctx.removed = (before?.files ?? []).map((f) => f.path).filter((f) => !kept.has(f));
  }

  save(n) {
    this.ctx.version = n;
    const result = runAction(loud(this.tool.save(this.ctx, n)), this.context);
    if (result.ok) this.ctx.revisions[n] = this.revision(n);
    return result;
  }

  revision(n) {
    return this.tool.revision ? this.tool.revision(this.ctx, n) : n;
  }

  /** The disk as it is now. After a power cut that is what the cut has left, before anything looks at it. */
  keep(name) {
    remount((disk) => {
      const copy = `${disk}.${name}`;
      ask(["cp", "--sparse=always", disk, copy]);
      this.copies[name] = { copy, revisions: [...this.ctx.revisions], version: this.ctx.version, removed: this.ctx.removed };
    });
  }

  back(name) {
    const { copy, revisions, version, removed } = this.copies[name];
    remount((disk) => void ask(["cp", "--sparse=always", copy, disk]));
    Object.assign(this.ctx, { revisions: [...revisions], version, removed, retry: false });
  }

  compare(root, n) {
    try {
      return differences(root, this.version(n), root === this.ctx.project ? this.tool.owns : undefined);
    } catch (error) {
      return [error.message];
    }
  }

  /** The tool's own check. True when it reports a problem. */
  complains() {
    const plan = this.tool.verify(this.ctx);
    const result = runAction(Array.isArray(plan) ? loud(plan) : { ...plan, steps: loud(plan.steps) }, this.context);
    return !result.ok || result.problem !== null;
  }

  restore(n) {
    const plan = this.tool.restore(this.ctx, n);
    emptyWorkingFiles(this.ctx.project, this.tool.owns);
    removeTree(this.ctx.out);
    fs.mkdirSync(this.ctx.out);
    const result = runAction(loud(plan.steps), this.context);
    const problems = this.compare(plan.root ?? this.ctx.project, n);
    if (!result.ok) return { outcome: "refused", said: said(result), problems };
    // Some tools print the same warning every time. It says nothing about damage.
    if (this.healthy) for (const { words } of spoken(result)) this.usual.add(words);
    if (!problems.length) return { outcome: "exact" };
    const warning = spoken(result).find(({ line, words }) => COMPLAINT.test(line) && !this.usual.has(words))?.line;
    return { outcome: warning ? "warned" : "wrong", said: warning?.trim().slice(0, 240) ?? said(result), problems };
  }

  close() {
    removeTree(this.dir);
    for (const { copy } of Object.values(this.copies)) fs.rmSync(copy, { force: true });
  }
}

const said = (result) => {
  const last = result.steps.at(-1);
  return `$ ${last.argv.join(" ").slice(0, 200)} -> ${last.exit} ${shorten(`${last.stderr}\n${last.stdout}`.trim(), 1500)}`;
};

const count = (cases, key, names) => Object.fromEntries(names.map((name) => [name, cases.filter((c) => c[key] === name).length]));

export function damageTest({ tool, scenario, dir, tries, seed }) {
  const bench = new Bench({ tool, scenario, dir });
  try {
    for (const n of [1, 2]) {
      bench.put(n);
      bench.must(bench.save(n), `save ${n}`);
    }
    bench.keep("healthy");
    // Without damage everything must be fine, or the test says nothing about damage.
    if (tool.verify && bench.complains()) throw new Error("its check reports a problem in healthy storage");
    for (const n of [2, 1]) {
      bench.back("healthy");
      const { outcome, said: words } = bench.restore(n);
      if (outcome !== "exact") throw new Error(`could not restore version ${n} from healthy storage: ${words}`);
    }
    bench.healthy = false;
    bench.back("healthy");
    const { store, caches = [] } = tool.space(bench.ctx);
    const files = store.flatMap((root) => (fs.statSync(root).isDirectory() ? listFiles(root).map((rel) => path.join(root, rel)) : [root]))
      .filter((file) => !caches.some((c) => file === c || file.startsWith(`${c}/`)) && fs.lstatSync(file).isFile())
      .map((file) => ({ file, bytes: fs.statSync(file).size })).filter((f) => f.bytes > 0);
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (!total) throw new Error("no stored bytes available for the damage test");
    const random = seededRandom(seed);
    const cases = [];
    for (let i = 0; i < tries; i++) {
      let at = Math.floor(random() * total);
      const hit = files.find((f) => (at < f.bytes ? true : ((at -= f.bytes), false)));
      const bit = 1 << Math.floor(random() * 8);
      const damage = () => {
        bench.back("healthy");
        flipBit(hit.file, at, bit);
      };
      const entry = { file: path.relative(dir, hit.file), offset: at, bit_mask: bit };
      damage();
      if (tool.verify) entry.noticed = bench.complains();
      entry.restores = [2, 1].map((n) => {
        damage();
        return bench.restore(n);
      });
      entry.worst = ["wrong", "warned", "refused", "exact"].find((o) => entry.restores.some((r) => r.outcome === o));
      cases.push(entry);
    }
    // Damage that never reaches a restored file is harmless, so missing it is no fault.
    const harmful = cases.filter((c) => c.worst !== "exact");
    return {
      tries,
      harmful: harmful.length,
      check: tool.verify ? harmful.filter((c) => c.noticed).length : null,
      restore: count(cases, "worst", ["exact", "refused", "warned", "wrong"]),
      cases,
    };
  } finally {
    bench.close();
  }
}

function flipBit(file, at, bit) {
  const { atime, mtime, mode } = fs.statSync(file);
  fs.chmodSync(file, 0o600);
  const fd = fs.openSync(file, "r+");
  const byte = Buffer.alloc(1);
  try {
    if (fs.readSync(fd, byte, 0, 1, at) !== 1) throw new Error("missing damage target");
    byte[0] ^= bit;
    if (fs.writeSync(fd, byte, 0, 1, at) !== 1) throw new Error("damage was not applied");
  } finally {
    fs.closeSync(fd);
    fs.chmodSync(file, mode);
    fs.utimesSync(file, atime, mtime);
  }
}

const OUTCOMES = ["kept", "save-again", "repair", "stuck", "lost"];

export function powerTest({ tool, scenario, dir, tries, seed }) {
  const bench = new Bench({ tool, scenario, dir });
  try {
    bench.put(1);
    bench.must(bench.save(1), "save 1");
    bench.put(2);
    bench.keep("before");
    bench.alwaysHollow = new Set(hollowFiles(bench));
    // How long does this save normally take? The cuts spread over that time.
    const usual = median([1, 2, 3].map(() => {
      bench.back("before");
      return bench.must(bench.save(2), "save 2").wall_ms;
    }));
    const random = seededRandom(seed);
    const attempt = (moment) => {
      bench.back("before");
      bench.ctx.version = 2;
      const steps = loud(tool.save(bench.ctx, 2));
      const entry = { moment, interrupted: false };
      let left = moment === "end" ? Infinity : Math.max(1, moment * usual);
      for (const [i, step] of steps.entries()) {
        const last = i === steps.length - 1;
        const limited = Number.isFinite(left) ? { ...step, limitMs: Math.max(1, Math.round(left)) } : step;
        const result = runStep(limited, { ...bench.context, powerCut: last ? "end" : "timeout" });
        left -= result.wall_ns / 1e6;
        // Helpers that go on working do not matter here, only what the tool itself said.
        entry.said_done = last && !result.timed_out && (step.ok ?? [0]).includes(result.exit);
        if (result.power_cut) {
          entry.interrupted = true;
          break;
        }
        bench.must({ ok: result.ok, steps: [result] }, "interrupted save");
      }
      if (!entry.interrupted) throw new Error("the simulator did not interrupt the filesystem");
      bench.keep("crashed");
      return { ...entry, ...aftermath(bench) };
    };
    const during = Array.from({ length: tries }, (_, i) => attempt((i + random()) / tries));
    const after = Array.from({ length: Math.ceil(tries / 2) }, () => attempt("end"));
    const cases = [...during, ...after];
    // Every step that it took in any of the cases, or all of them when they did not always help.
    const beyond = cases.some((c) => ["stuck", "lost"].includes(c.outcome));
    const repairs = [...repairOf(bench).map((step) => plain(step, bench.ctx)), LAST_TRY].filter((words) => beyond || cases.some((c) => c.repair?.includes(words)));
    return {
      tries: { during: during.length, after: after.length },
      usual_ms: Math.round(usual),
      during_already_done: during.filter((c) => c.said_done).length,
      during: count(during, "outcome", OUTCOMES),
      after: count(after, "outcome", OUTCOMES),
      project_damaged: cases.filter((c) => !c.project_exact).length,
      repair_command: repairs.length ? repairs : null,
      cases,
    };
  } catch (error) {
    // Never leave the next tool with a disk that is still switched off.
    remount();
    throw error;
  } finally {
    bench.close();
  }
}

const repairOf = ({ tool, ctx }) => loud(tool.recover?.(ctx) ?? []);
/** A few plain words, or the command as you would type it, without the folders of this test. */
const plain = ({ argv, note }, ctx) => (note ?? argv.join(" ")).replaceAll(ctx.store, "…").replaceAll(ctx.project, ".").replaceAll(ctx.home, "~");

/**
 * The last try is the same for every tool. Kopia's manual says to do it, and a careful
 * person would try it with any other tool, too.
 */
const LAST_TRY = "delete the files that the power cut left empty";
/** Files in the tool's own folders with nothing in them, or nothing but zeros. */
function hollowFiles({ tool, ctx }) {
  const { store, caches = [] } = tool.space(ctx);
  const files = [...store, ...caches].filter((root) => fs.existsSync(root))
    .flatMap((root) => (fs.statSync(root).isDirectory() ? listFiles(root).map((rel) => path.join(root, rel)) : [root]));
  return [...new Set(files)].filter((file) => {
    if (!fs.lstatSync(file).isFile()) return false;
    const content = fs.readFileSync(file);
    return content.equals(Buffer.alloc(content.length));
  });
}

/** The computer is back on. The least that lets you go on decides how the case ends. */
function aftermath(bench) {
  const { ctx, context } = bench;
  const entry = { project_exact: bench.compare(ctx.project, 2).length === 0, tried: [] };

  /** From the state right after the crash: do something, make the next save, and get all versions back. */
  const canGoOn = (what, prepare = () => {}) => {
    const attempt = { what };
    entry.tried.push(attempt);
    try {
      bench.back("crashed");
      attempt.said = prepare();
      const revision = bench.revision(2);
      if (revision === ctx.revisions[1]) throw new Error("the tool only knows the older version");
      ctx.revisions[2] = revision;
      bench.put(3);
      const next = bench.save(3);
      if (!next.ok) throw new Error(`the next save fails: ${said(next)}`);
      attempt.restores = [2, 1, 3].map((n) => bench.restore(n));
      return attempt.restores.every((r) => r.outcome === "exact");
    } catch (error) {
      attempt.problem = shorten(error.message, 1500);
      return false;
    }
  };
  // Some tools first finish the save that was cut off and then say that there is nothing left to
  // save. So it does not matter what this command says, only what is there afterwards.
  const saveAgain = () => {
    ctx.retry = true;
    return said(bench.save(2));
  };
  // A step that does not apply ends with an error such as "nothing to recover". The next one still runs.
  const own = repairOf(bench).map((step) => ({ words: plain(step, ctx), run: () => said({ steps: [runStep(step, context)] }) }));
  // Some tools use empty files as markers. Those were there before.
  const lastTry = {
    words: LAST_TRY,
    run: () => hollowFiles(bench).filter((file) => !bench.alwaysHollow.has(file)).map((file) => (fs.rmSync(file, { force: true }), path.relative(bench.dir, file))),
  };
  // Its own repair step by step, then the last try alone, then all of it.
  const repairs = [...own.map((_, i) => own.slice(0, i + 1)), [lastTry], ...(own.length ? [[...own, lastTry]] : [])];
  const carryOut = (steps) => steps.map((step) => step.run());

  if (canGoOn("nothing")) return { ...entry, outcome: "kept" };
  if (canGoOn("save again", saveAgain)) return { ...entry, outcome: "save-again" };
  for (const steps of repairs) {
    const words = steps.map((step) => step.words);
    const helped = canGoOn(words.join(", then "), () => carryOut(steps))
      || canGoOn([...words, "save again"].join(", then "), () => [...carryOut(steps), saveAgain()]);
    if (helped) return { ...entry, outcome: "repair", repair: words };
  }

  // Nothing helps. Is at least the older version still there?
  const olderIsFine = [[], ...repairs.slice(Math.max(0, own.length - 1))].some((steps) => {
    bench.back("crashed");
    carryOut(steps);
    entry.older = bench.restore(1);
    return entry.older.outcome === "exact";
  });
  return { ...entry, outcome: olderIsFine ? "stuck" : "lost" };
}
