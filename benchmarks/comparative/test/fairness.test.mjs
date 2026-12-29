// The promises PROTOCOL.md makes about fairness, as tests.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { CATEGORIES, GROWTH, SCENARIOS } from "../corpus/scenarios.mjs";
import { EVERYTHING, runCell, stepsFor } from "../harness/cell.mjs";
import { STEP_LIMIT_MS } from "../harness/measure.mjs";
import { cellKey, chooseRepeats, disturbed, gaveUp, GIVE_UP_AFTER, interference, planRun, QUIET, ROUNDS } from "../harness/runner.mjs";
import { TRIES } from "../harness/safety.mjs";
import { NOT_TESTED, REASONS } from "../harness/not-tested.mjs";
import { isReallyUsed, POPULARITY, REFERENCE } from "../harness/popularity.mjs";
import { AREAS, areaScores, CAP, chooseAttempts, DRAWS, FLOOR, isRanked, joinSafety, METRICS, PENALTY, scoreboard, summarizeRun } from "../harness/summarize.mjs";
import { seededRandom } from "../harness/stats.mjs";
import { largeTargets } from "../harness/tools/git-family.mjs";
import { TOOLS } from "../harness/tools/index.mjs";

const tools = [
  { id: "left", name: "Left", group: "version-control", facts: {} },
  { id: "right", name: "Right", group: "version-control", facts: {} },
  { id: "third", name: "Third", group: "backup", facts: {} },
  { id: "mark", name: "Mark", group: "delta", facts: {} },
  { id: "older", name: "Older", group: "version-control", reference: true, facts: {} },
];
const ids = SCENARIOS.slice(0, 4).map((s) => s.id).concat("code-release");

/** A made-up run. `cost(tool, scenario)` is how many times slower and bigger than 100 ms and 1 MB. */
function fakeRun(cost, { change = (row) => row, noise = () => 1 } = {}) {
  const rows = [];
  for (let round = 1; round <= 3; round++) {
    for (const scenario of ids) {
      for (const tool of tools) {
        const cell = cellKey({ round, scenario, tool: tool.id });
        const base = { cell, round, scenario, tool: tool.id, state: "ok" };
        const factor = cost(tool.id, scenario);
        const timed = { wall_ms: 100 * factor + round, flush_ms: 10 * factor, cpu_ms: 200 * factor, memory_bytes: 5e7 * factor, disk_written_bytes: 1e6 * factor, steps: [{}] };
        const space = (version) => ({ ...base, op: "space", at: "saved", version, history: { allocated: 1e6 * factor * version }, everything: { allocated: 3e6 * factor }, cache: { allocated: 0 } });
        rows.push(...[
          { ...base, op: "save", version: 1, ...timed }, space(1),
          { ...base, op: "status", changed: false, ...timed }, { ...base, op: "status", changed: true, ...timed },
          { ...base, op: "save", version: 2, ...timed }, space(2),
          { ...base, op: "verify", ...timed },
          { ...base, op: "restore", version: 1, ...timed }, { ...base, op: "restore", version: 2, ...timed },
          { ...base, op: "tidy", ...timed }, { ...space(2), at: "tidied", version: undefined },
        ].map(change));
        const speed = { cpu_ns: 1e8 * noise(tool.id, scenario, round), disk_ns: 1e7 };
        rows.push({ ...base, op: "cell", attempt: 1, at: `2026-01-01T00:00:0${round}Z`, interference: 0, before: speed, after: speed });
      }
    }
  }
  const info = {
    started_at: "2026-01-01T00:00:00Z", finished_at: "2026-01-01T01:00:00Z", rounds: 3, seed: 1, tools, machine: {}, quiet_rules: QUIET,
    scenarios: ids.map((id) => ({ id, rounds: 3, versions: [{ bytes: 1e6, files: 1, change: null }, { bytes: 1e6, files: 1, change: { bytes: 1e6, new_bytes: 5, strip: [0, 1] } }] })),
  };
  return summarizeRun({ info, rows, now: new Date(0) });
}
const plain = (tool) => ({ left: 1, right: 2, third: 3, mark: 0.1, older: 0.5 })[tool];

test("swapping two tools' measurements swaps their scores and nothing else", () => {
  const before = fakeRun(plain).scores;
  const after = fakeRun((tool) => plain({ left: "right", right: "left" }[tool] ?? tool)).scores;
  for (const group of Object.keys(before)) {
    assert.deepEqual(after[group].left, before[group].right);
    assert.deepEqual(after[group].right, before[group].left);
    assert.deepEqual(after[group].third, before[group].third);
  }
});

test("the best tool in everything gets 100, and nobody else does", () => {
  const { all } = fakeRun(plain).scores;
  for (const area of Object.keys(AREAS)) {
    assert.equal(all.left[area], 100);
    assert.ok(all.right[area] < 100 && all.right[area] > all.third[area], area);
  }
});

test("a score of 50 means twice the best", () => {
  const { results, tests } = fakeRun(plain);
  const { left, right } = areaScores("load", results, tests, tools, { floors: 0 });
  assert.ok(Math.abs(left - 100) < 1e-9 && Math.abs(right - 50) < 1e-9);
});

test("there is no overall winner, only the five areas", () => {
  const { all } = fakeRun(plain).scores;
  assert.deepEqual(Object.keys(all.left), Object.keys(AREAS));
});

test("copies, patch tools and older releases take no place and never set the best value", () => {
  const fast = fakeRun(plain);
  const slow = fakeRun((tool) => (["mark", "older"].includes(tool) ? 50 : plain(tool)));
  assert.deepEqual(tools.filter(isRanked).map((t) => t.id), ["left", "right", "third"]);
  for (const id of ["left", "right", "third"]) assert.deepEqual(fast.scores.all[id], slow.scores.all[id]);
  assert.deepEqual(fast.places, slow.places);
  assert.deepEqual(Object.keys(fast.places.all.save), ["left", "right", "third"]);
});

test("a failure never helps a score and stays visible", () => {
  const healthy = fakeRun(plain);
  const broken = fakeRun(plain, {
    change: (row) => (row.tool === "third" && row.op === "save" && row.version === 2 && row.scenario === ids[0] ? { ...row, state: "failed" } : row),
  });
  assert.ok(broken.scores.all.third.save < healthy.scores.all.third.save);
  assert.equal(broken.results[ids[0]].third.save_change.state, "failed");
});

test("losing files cannot buy a faster save or a smaller history", () => {
  const broken = fakeRun((id) => id === "left" ? 0.1 : 1, {
    change: (row) => row.tool === "left" && row.op === "restore" && row.version === 2 && row.round === 1
      ? { ...row, state: "wrong", reason: "missing clip" } : row,
  });
  const entry = broken.results[ids[0]].left;
  assert.equal(entry.restore_latest.state, "wrong");
  for (const metric of ["space_total", "save_change", "cpu_first", "memory_change"]) {
    assert.equal(entry[metric].state, "failed");
    assert.match(entry[metric].why, /missing clip/);
    assert.ok(entry[metric].before_restore_check.value > 0);
  }
  for (const area of ["space", "save", "load"]) {
    assert.ok(broken.scores.all.left[area] <= 10);
    assert.equal(broken.scores.all.right[area], 100);
  }
});

test("failing is never better than being the slowest", () => {
  const verySlow = (tool) => (tool === "right" ? 60 : plain(tool));
  const fails = fakeRun(verySlow, { change: (row) => (row.tool === "third" && row.op === "restore" ? { ...row, state: "failed" } : row) });
  assert.ok(fails.scores.all.third.restore <= fails.scores.all.right.restore);
});

test("one failure costs the whole test, however good the other numbers are", () => {
  const { results, tests } = fakeRun(plain, {
    change: (row) => (row.tool === "left" && row.op === "restore" && row.version === 2 ? { ...row, state: "wrong" } : row),
  });
  const { left, right } = areaScores("restore", results, tests, tools);
  assert.ok(left <= 10 && left < right, String(left));
});

test("being stopped at the time limit is never cheaper than finishing just before it", () => {
  const { results, tests } = fakeRun(plain);
  const slow = structuredClone(results);
  const stopped = structuredClone(results);
  for (const id of ids) {
    slow[id].third.restore_first = { value: 299_000, runs: [299_000] };
    stopped[id].third.restore_first = { state: "too-slow", failed: 1, tried: 1, why: "" };
  }
  assert.ok(areaScores("restore", stopped, tests, tools).third <= areaScores("restore", slow, tests, tools).third);
});

test("a crash of our own harness never counts against the tool", () => {
  const cell = (round, attempt, more) => ({ op: "cell", cell: `${round}.${attempt}`, scenario: "one", tool: "left", round, attempt, interference: 0, before: { cpu_ns: 100, disk_ns: 100 }, after: { cpu_ns: 100, disk_ns: 100 }, ...more });
  const quiet = { cpu_ns: 100, disk_ns: 100 };
  const kept = chooseAttempts([cell(1, 1, { crashed: true }), cell(1, 2), cell(2, 1), cell(3, 1, { crashed: true })], quiet);
  assert.deepEqual(kept.map((c) => c.cell), ["1.2", "2.1"]);
  const info = { scenarios: [{ id: "one", rounds: 3 }], tools: [tools[0]], planned: 3 };
  assert.equal(summarizeRun({ info, rows: [cell(1, 1, { crashed: true }), cell(1, 2), cell(2, 1), cell(3, 1, { crashed: true })] }).run.missing, 1);
});

test("what another program does counts over a whole test, not per command", () => {
  const step = (busy_ns, cpu_usage_us) => ({ window_ns: 1e7, cpus: 8, busy_ns, cpu_usage_us });
  // Linux books work in steps of 10 ms, so single short commands look too busy or too idle.
  assert.equal(interference([{ steps: [step(4e7, 1e4)] }, { steps: [step(0, 3e4)] }]), 0);
  assert.equal(interference([{ steps: [step(6e7, 2e4)] }]), 0.5);
  assert.equal(interference([{}]), 0);
});

test("two stops at the time limit are enough", () => {
  const stop = { scenario: "one", tool: "left", too_slow: true };
  assert.equal(gaveUp([stop], stop), false);
  assert.equal(gaveUp([stop, stop], stop), true);
  assert.equal(gaveUp([stop, { ...stop, tool: "right" }], stop), false);
  assert.equal(gaveUp([stop, stop], { scenario: "two", tool: "left" }), false);
});

test("the ranges of two equally fast tools overlap, so nobody is called better by chance", () => {
  const random = seededRandom(11);
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const tests = SCENARIOS.map(({ id, category }) => ({ id, category }));
  let apart = 0;
  const trials = 25;
  for (let trial = 0; trial < trials; trial++) {
    const metric = () => {
      const runs = Array.from({ length: 3 }, () => 1000 * (1 + 0.1 * normal()));
      return { value: runs.toSorted((a, b) => a - b)[1], runs };
    };
    const results = Object.fromEntries(tests.map((t) => [t.id, Object.fromEntries(["left", "right"].map((id) => [id, { save_first: metric(), save_change: metric() }]))]));
    const { left, right } = scoreboard(results, tests, tools.slice(0, 2)).places.all.save;
    if (left.worst < right.best || right.worst < left.best) apart++;
  }
  assert.ok(apart <= 2, `${apart} of ${trials}`);
});

test("a place comes with the range it would have under other reasonable rules", () => {
  // "third" wins only the code test, so its place depends on that single test.
  const { places } = fakeRun((tool, scenario) => (tool === "third" && scenario === "code-release" ? 0.02 : plain(tool)));
  const { place, best, worst, of } = places.all.save.third;
  assert.equal(of, 3);
  assert.ok(best <= place && place <= worst);
  assert.equal(worst, 3, "without the code test it is last");
  assert.deepEqual(fakeRun(plain).places.all.save.left, { place: 1, of: 3, best: 1, worst: 1 });
});

test("a tool that does not offer something is left out of that area, not punished", () => {
  const run = fakeRun(plain, { change: (row) => (row.tool === "third" && row.op === "status" ? { ...row, state: "unsupported" } : row) });
  assert.equal(run.scores.all.third.notice, null);
  assert.equal(run.places.all.notice.third, undefined);
  assert.equal(run.places.all.notice.left.of, 2);
  assert.equal(run.scores.all.third.save, fakeRun(plain).scores.all.third.save);
});

test("the published middle, lowest and highest value belong to the published runs", () => {
  const { runs, value, min, max } = fakeRun(plain).results[ids[0]].right.save_first;
  assert.deepEqual(runs, [221, 222, 223]);
  assert.deepEqual([min, value, max], [221, 222, 223]);
});

test("a wrong restore is counted and shown", () => {
  const run = fakeRun(plain, { change: (row) => (row.tool === "right" && row.op === "restore" ? { ...row, state: "wrong", reason: "size film.mp4" } : row) });
  assert.equal(run.run.restores_wrong, 3 * ids.length * 2);
  assert.equal(run.results[ids[0]].right.restore_first.state, "wrong");
});

test("savings below zero are shown as they are", () => {
  const run = fakeRun(plain, {
    change: (row) => (row.op === "space" && row.version === 2 && row.tool === "left" ? { ...row, history: { allocated: 900_000 } } : row),
  });
  assert.equal(run.results[ids[0]].left.space_extra.value, -100_000);
});

test("the choice between attempts only looks at how busy the computer was", () => {
  const quiet = { cpu_ns: 100, disk_ns: 100 };
  const cell = (attempt, cpu_ns, result, more) => ({ round: 1, attempt, interference: 0, before: { cpu_ns, disk_ns: 100 }, after: { cpu_ns, disk_ns: 100 }, result, ...more });
  const pick = (cells) => chooseAttempts(cells, quiet).map((c) => c.attempt);
  for (const [good, poor] of [["fast", "slow"], ["slow", "fast"]]) {
    assert.deepEqual(pick([cell(1, 140, good), cell(2, 110, poor), cell(3, 100, good)]), [2], "the first quiet one, not the best one");
    assert.deepEqual(pick([cell(1, 140, good), cell(2, 130, poor), cell(3, 150, good)]), [2], "the quietest when none was quiet");
  }
  assert.equal(disturbed(cell(1, 140), quiet), true);
  assert.equal(disturbed(cell(2, 100), quiet), false);
  assert.equal(disturbed(cell(2, 100, "", { interference: 0.3 }), quiet), true);
  assert.equal(disturbed(cell(2, 100, "", { after: { cpu_ns: 100, disk_ns: 250 } }), quiet), true);
});

test("only the most disturbed tenth of a round is repeated, whatever the results were", () => {
  const quiet = { cpu_ns: 100, disk_ns: 100 };
  const cell = (name, cpu_ns, more) => ({ cell: name, interference: 0, before: { cpu_ns, disk_ns: 100 }, after: { cpu_ns, disk_ns: 100 }, ...more });
  const calm = Array.from({ length: 16 }, (_, i) => cell(`calm ${i}`, 110));
  const names = (cells) => chooseRepeats(cells, quiet).map((c) => c.cell);
  assert.deepEqual(names(calm), []);
  assert.deepEqual(names([...calm, cell("a bit", 130, { result: "slow" }), cell("much", 300, { result: "fast" }), cell("more", 200)]), ["much", "more"], "two of nineteen, the worst first");
  assert.deepEqual(names([...calm, cell("spoiled", 100, { crashed: true }), cell("much", 300), cell("more", 200), cell("a bit", 130)]), ["spoiled", "much", "more"], "our own crashes come on top");
});

test("check and clean-up come last and only in the first round, everything with a time score in every round", () => {
  assert.deepEqual(stepsFor({}, 1), EVERYTHING);
  assert.deepEqual(stepsFor({}, 2), ["status-clean", "status-changed", "restore-first", "restore-latest"]);
  assert.deepEqual(EVERYTHING.slice(0, 4), stepsFor({}, 3), "so what comes before is the same in every round");
  assert.deepEqual(stepsFor({ steps: ["tidy"] }, 1), ["tidy"]);
});

/** One whole test with a make-believe tool that copies the folder. `went` can say how a command ended. */
function cellWith({ steps, tidy = () => {}, went = () => ({}) }) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "dits-cell-"));
  const versions = ["first", "second"].map((text, i) => {
    fs.mkdirSync(path.join(base, `v${i + 1}`));
    fs.writeFileSync(path.join(base, `v${i + 1}`, "note.txt"), text);
    return { dir: `v${i + 1}`, files: [{ path: "note.txt", bytes: text.length, sha256: createHash("sha256").update(text).digest("hex"), executable: false }] };
  });
  const seen = [];
  const say = (what) => () => void seen.push(what);
  const copyOf = (ctx, n) => path.join(ctx.store, `${n}`);
  const tool = {
    id: "copier",
    version: () => "1",
    init: () => null,
    save: (ctx, n) => [{ name: `save ${n}`, work: () => fs.cpSync(ctx.project, copyOf(ctx, n), { recursive: true }) }],
    status: (ctx) => ({
      steps: [{ name: "ask", work: () => {} }],
      sawChange: () => fs.readFileSync(path.join(ctx.project, "note.txt"), "utf8") !== fs.readFileSync(path.join(copyOf(ctx, ctx.version), "note.txt"), "utf8"),
    }),
    verify: () => [{ name: "check", work: () => {} }],
    restore: (ctx, n) => ({ steps: [{ name: `restore ${n}`, work: () => fs.cpSync(copyOf(ctx, n), ctx.project, { recursive: true }) }] }),
    tidy: (ctx) => [{ name: "clean up", work: () => tidy(copyOf(ctx, 1)) }],
    space: (ctx) => ({ store: [ctx.store] }),
  };
  const stopwatch = {
    remount: say("disk out and in"),
    runAction(plan) {
      const { steps: [step], check } = Array.isArray(plan) ? { steps: plan } : plan;
      say(step.name)();
      step.work();
      const total = { ok: true, timed_out: false, oom: false, steps: [step], ...went(step.name) };
      return { ...total, problem: (total.ok && check?.(total)) || null };
    },
  };
  const rows = [];
  runCell({ tool, scenario: { id: "note", dir: base, versions, steps }, dir: path.join(base, "cell"), record: (row) => rows.push(row), stopwatch });
  fs.rmSync(base, { recursive: true });
  return { seen, rows, tidied: rows.find((r) => r.op === "space" && r.at === "tidied") };
}

test("a test goes through the steps in the order the rules give", () => {
  const { seen, rows } = cellWith({});
  assert.deepEqual(seen, [
    "save 1", "ask", "ask", "ask", "save 2", "ask", "disk out and in", "restore 1", "disk out and in", "restore 2",
    "disk out and in", "check", "clean up", "disk out and in", "restore 1",
  ]);
  assert.ok(rows.every((r) => r.state === "ok"), JSON.stringify(rows.filter((r) => r.state !== "ok")));
  assert.deepEqual(rows.filter((r) => r.op === "status").map((r) => r.changed), [false, false, false, true]);
  assert.deepEqual(rows.filter((r) => r.op === "space").map((r) => r.version ?? r.at), [1, 2, "tidied"]);
});

test("a clean-up that costs a version is a failure, but nobody waits twice for a restore that is too slow", () => {
  const steps = ["restore-first", "tidy"];
  const lost = cellWith({ steps, tidy: (copy) => fs.writeFileSync(path.join(copy, "note.txt"), "gone!") });
  assert.deepEqual([lost.tidied.state, lost.tidied.reason], ["failed", "the first version did not come back after the clean-up"]);
  const slow = cellWith({ steps, went: (name) => (name === "restore 1" ? { ok: false, timed_out: true } : {}) });
  assert.deepEqual(slow.seen, ["save 1", "save 2", "disk out and in", "restore 1", "clean up"]);
  assert.equal(slow.rows.find((r) => r.op === "restore").state, "too-slow", "this failure counts");
  assert.equal(slow.tidied.state, "ok", "the size does not fail for it a second time");
});

test("the parts of the safety test only fit together when the rules were the same", () => {
  const part = (id, more) => ({ harness_sha256: "a", tries: 10, seed: 1, tools: { [id]: { damage: {}, power: {} } }, ...more });
  assert.equal(joinSafety([]), null);
  assert.deepEqual(Object.keys(joinSafety([part("left"), part("right")]).tools), ["left", "right"]);
  assert.throws(() => joinSafety([part("left"), part("right", { tries: 4 })]), /different rules/);
  assert.throws(() => joinSafety([part("left"), part("right", { harness_sha256: "b" })]), /different rules/);
});

test("a test counts once every tool has done it, so nobody is compared with half a test", () => {
  const speed = { cpu_ns: 100, disk_ns: 100 };
  const cell = (scenario, tool) => ({ op: "cell", cell: `1/${scenario}/${tool}/1`, scenario, tool, round: 1, attempt: 1, interference: 0, before: speed, after: speed });
  const versions = [{ bytes: 1, files: 1 }, { bytes: 1, files: 1, change: { bytes: 1, new_bytes: 1, strip: [1] } }];
  const [one, two] = ids;
  const info = { scenarios: [{ id: one, versions }, { id: two, versions, skip: ["delta"] }], tools: [tools[0], tools[1], tools[3]], planned: 5 };
  const seen = (...cells) => summarizeRun({ info, rows: cells.map(([scenario, tool]) => cell(scenario, tool)) });
  assert.deepEqual(Object.keys(seen([one, "left"], [one, "right"]).results), [], "the patch tool is missing");
  assert.deepEqual(Object.keys(seen([one, "left"], [one, "right"], [one, "mark"], [two, "left"]).results), [one]);
  const both = seen([one, "left"], [one, "right"], [one, "mark"], [two, "left"], [two, "right"]);
  assert.deepEqual(both.tests.map((t) => t.id), [one, two], "whoever does not take part is not waited for");
});

test("series that run once come after the tests with several rounds", () => {
  const [first, second] = planRun({ scenarios: [{ id: "series", rounds: 1 }, ...ids.map((id) => ({ id }))], tools, rounds: 2, seed: 3 });
  assert.deepEqual(new Set(first.slice(-tools.length).map((c) => c.scenario)), new Set(["series"]));
  assert.ok(second.every((c) => c.scenario !== "series"));
});

test("every round holds each test and tool once, in a new order", () => {
  const scenarios = ids.map((id) => ({ id }));
  const plan = planRun({ scenarios, tools, rounds: 3, seed: 7 });
  const names = plan.map((cells) => cells.map((c) => `${c.scenario}/${c.tool}`));
  for (const round of names) assert.equal(new Set(round).size, ids.length * tools.length);
  assert.notDeepEqual(names[0], names[1]);
  assert.deepEqual([...names[0]].sort(), [...names[1]].sort());
  assert.deepEqual(plan, planRun({ scenarios, tools, rounds: 3, seed: 7 }), "the same seed gives the same order");
});

test("a kind of work counts once, however many tests it has", () => {
  const favoursVideo = (tool, scenario) => (scenario === "code-release" ? { left: 4, right: 1 } : { left: 1, right: 4 })[tool] ?? 8;
  const { all } = fakeRun(favoursVideo).scores;
  assert.equal(all.left.save, all.right.save, "four video tests weigh as much as one code test");
  const { tests, results } = fakeRun(favoursVideo);
  const unrounded = areaScores("save", results, tests, tools);
  assert.ok(Math.abs(unrounded.left - unrounded.right) < 1e-9);
});

test("tool files can only describe commands, not measurements", () => {
  const allowed = new Set(["id", "name", "tag", "group", "reference", "site", "license", "facts", "program", "version", "env", "owns", "init", "save", "revision",
    "status", "verify", "restore", "tidy", "recover", "space", "rounds"]);
  for (const tool of TOOLS) {
    for (const key of Object.keys(tool)) assert.ok(allowed.has(key), `${tool.id} has an unexpected "${key}"`);
    for (const key of ["id", "name", "group", "facts", "version", "init", "save", "restore", "space"]) assert.ok(tool[key], `${tool.id} lacks ${key}`);
    assert.ok(tool.facts.reuse && tool.facts.compression && tool.facts.encryption, `${tool.id} must disclose how it stores files`);
    assert.ok(tool.rounds === undefined || !isRanked(tool), `${tool.id}: only reference marks may run fewer rounds`);
  }
  assert.equal(new Set(TOOLS.map((t) => t.id)).size, TOOLS.length);
});

test("every repair can be read by somebody who does not know shell scripts", () => {
  const ctx = { home: "/home", store: "/store", project: "/project", out: "/out", revisions: [undefined, "a", "b"], env: {} };
  for (const tool of TOOLS) {
    for (const { argv, note } of tool.recover?.(ctx) ?? []) assert.ok(note || !["sh", "find", "rm"].includes(argv[0]) || argv.length < 4, `${tool.id}: ${argv.join(" ").slice(0, 60)}`);
  }
});

test("DVC is given the folders with large files, one level down where code lies next to them", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "dits-dvc-"));
  const make = (...files) => files.forEach((file) => {
    fs.mkdirSync(path.join(folder, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(folder, file), "");
  });
  const none = () => false;
  make("film.mp4", "notes.txt", "photos/a.jpg", "photos/list.txt");
  assert.deepEqual(largeTargets(folder, none), ["film.mp4", "photos"], "a folder with large files goes as a whole");
  make("game/art/hero.png", "game/art/sky.png", "game/source/main.java", "game/readme.txt", "game/icon.png");
  assert.deepEqual(largeTargets(folder, none), ["film.mp4", "game/art", "game/icon.png", "photos"], "code next to them stays with Git");
  make("photos/raw/readme.txt");
  assert.deepEqual(largeTargets(folder, none, ["film.mp4", "photos"]).filter((t) => t.startsWith("photos")), ["photos"], "named as a whole before, so it stays whole");
  fs.rmSync(path.join(folder, "game/source"), { recursive: true });
  assert.ok(largeTargets(folder, none, ["game/art", "game/icon.png"]).includes("game/art"), "and the other way round");
  assert.deepEqual(largeTargets(folder, (rel) => rel === "film.mp4", []).includes("film.mp4"), false, "never its own files");
  fs.rmSync(folder, { recursive: true });
});

test("everybody can see that the ranked Dits is not released, unlike every rival", () => {
  const [ranked, released] = ["dits", "dits-release"].map((id) => TOOLS.find((t) => t.id === id));
  assert.equal(ranked.tag, "unreleased");
  assert.match(ranked.facts.note, /^Not released yet/);
  assert.ok(isRanked(ranked) && !isRanked(released));
  for (const tool of TOOLS) assert.equal(Boolean(tool.program), tool.id.startsWith("dits"), `${tool.id}: only Dits needs a checksum to tell its versions apart`);
});

test("a tool that is measured once keeps one attempt, however often it was repeated", () => {
  const speed = { cpu_ns: 100, disk_ns: 100 };
  const rows = [1, 2, 3].map((attempt) => ({ op: "cell", cell: `${attempt}`, scenario: "one", tool: "mark", round: 1, attempt, interference: 0, before: speed, after: speed }));
  const info = { scenarios: [{ id: "one", rounds: 5 }], tools: [{ ...tools[3], rounds: 1 }], planned: 1 };
  const { run } = summarizeRun({ info, rows });
  assert.deepEqual([run.planned, run.done, run.cells, run.kept], [1, 1, 3, 1]);
});

test("every test explains itself in plain words", () => {
  for (const s of SCENARIOS) {
    assert.ok(CATEGORIES[s.category], s.id);
    for (const key of ["title", "story", "lesson"]) assert.match(s[key], /^[A-Z].*[^,;]$/, `${s.id}.${key}`);
  }
  for (const names of Object.values(AREAS)) for (const name of names) assert.ok(METRICS[name], name);
});

test("every ranked rival fulfils the written rule about real use, and Dits is openly shown not to", () => {
  for (const { id } of TOOLS.filter((t) => isRanked(t) && t.id !== "dits")) assert.ok(POPULARITY[id] && isReallyUsed(POPULARITY[id]), id);
  assert.equal(isReallyUsed(REFERENCE.dits), false);
  const known = new Set(TOOLS.map((t) => t.id));
  for (const id of Object.keys({ ...POPULARITY, ...REFERENCE })) assert.ok(known.has(id), `${id} is listed but not in the test`);
});

test("a save or clean-up that failed leaves a gap in the growth chart, not a small number", () => {
  const { id, title } = GROWTH[0];
  const rowsFor = (tool, broken) => {
    const base = { cell: `1.1/${id}/${tool}`, round: 1, attempt: 1, scenario: id, tool, state: "ok" };
    const speed = { cpu_ns: 100, disk_ns: 100 };
    const save = (version, state = "ok") => ({ ...base, op: "save", version, state, wall_ms: 1500, flush_ms: 500, steps: [] });
    const size = (at, version, state = "ok") => ({ ...base, op: "space", at, version, state, history: { allocated: 1000 * version }, everything: { allocated: 2000 * version } });
    return [
      save(1), size("saved", 1), save(2, broken ? "failed" : "ok"), ...(broken ? [] : [size("saved", 2)]),
      size("tidied", 2, broken ? "failed" : "ok"), { ...base, op: "cell", interference: 0, before: speed, after: speed },
    ];
  };
  const info = { scenarios: [{ id, rounds: 1, versions: [{ bytes: 10 }, { bytes: 20, change: { new_bytes: 5 } }] }], tools: tools.slice(0, 2), planned: 2 };
  const { growth } = summarizeRun({ info, rows: [...rowsFor("left", false), ...rowsFor("right", true)] });
  assert.equal(growth.length, 1);
  assert.deepEqual([growth[0].title, growth[0].project_bytes, growth[0].new_bytes], [title, [10, 20], [null, 5]]);
  assert.deepEqual(growth[0].series.left, { history: [1000, 2000], tidied: 2000, everything: [2000, 4000], seconds: [2, 2] });
  assert.deepEqual(growth[0].series.right, { history: [1000], tidied: null, everything: [2000], seconds: [2, null] });
});

test("the written rules name the same numbers and tools as the code", () => {
  const rules = fs.readFileSync(path.join(import.meta.dirname, "../PROTOCOL.md"), "utf8");
  const text = rules.replace(/\s+/g, " ");
  const agree = (inCode, expected, ...sentences) => {
    assert.deepEqual(inCode, expected, `the code changed, so the rules must too: ${sentences[0]}`);
    for (const sentence of sentences) assert.ok(text.includes(sentence), `PROTOCOL.md does not say: ${sentence}`);
  };
  agree(ROUNDS, 3, "does every test three times", "when the three rounds are drawn again");
  agree(TRIES, 10, "That is done ten times", "at ten moments", "and five times at the very moment");
  agree(STEP_LIMIT_MS, 300_000, "longer than five minutes");
  agree(GIVE_UP_AFTER, 2, "stopped by the time limit twice");
  agree(QUIET, { slowdown: 1.25, disk_slowdown: 2, interference: 0.25, repeat_share: 0.1 },
    "over 1.25 times as long", "over twice as long", "more than a quarter of the processors", "at most a tenth of the round");
  agree(FLOOR, { ms: 50, bytes: 100_000, memory: 10_000_000 }, "50 milliseconds, 100 kB of disk space and 10 MB of memory are added");
  agree([PENALTY, CAP, DRAWS], [10, 100, 200], "at least ten times the best", "more than a hundred times the best", "two hundred times");
  assert.equal(SCENARIOS.length, 16);
  assert.ok(text.includes("Sixteen tests in seven kinds of work") && Object.keys(CATEGORIES).length === 7);

  const names = new Set([...TOOLS.map((t) => t.name), "All"]);
  const exceptions = rules.split("## How the tools are set up")[1].split("\n## ")[0].split("\n").filter((line) => /^\| (?!Tool |---)/.test(line));
  for (const line of exceptions) for (const name of line.split("|")[1].split(",")) assert.ok(names.has(name.trim()), `${name.trim()} has an exception but is not in the test`);
  const marks = text.split("These are shown as reference marks")[1].split("## How the tools are set up")[0];
  for (const tool of TOOLS.filter((t) => !isRanked(t))) assert.ok(marks.includes(tool.name), `the rules do not say that ${tool.name} takes no place`);
});

test("every rival that is not tested comes with a reason and a source", () => {
  const charted = new Set(TOOLS.map((t) => t.name));
  for (const { name, reason, url } of NOT_TESTED) {
    assert.ok(REASONS[reason], `${name}: ${reason}`);
    assert.match(url, /^https?:\/\//, name);
    assert.ok(!charted.has(name), `${name} is in the charts`);
  }
});
