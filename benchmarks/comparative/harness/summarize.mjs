// Turns raw samples into the one JSON file the website shows. No tool is
// treated differently here, and nothing is dropped without a trace: failures,
// disturbed attempts and unsupported steps all stay visible.
//
//   node harness/summarize.mjs <run folder>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CATEGORIES, COUNTS, GROWTH, SCENARIOS, SIZES_MB } from "../corpus/scenarios.mjs";
import { fingerprint, replaceFile } from "./files.mjs";
import { STEP_LIMIT_MS } from "./measure.mjs";
import { NOT_TESTED, REASONS } from "./not-tested.mjs";
import { disturbance, disturbed, quietSpeed, readLines } from "./runner.mjs";
import { geomean, median, quantile, ratioToBest, seededRandom, summarize as spread } from "./stats.mjs";

/** Only these take a place in the ranking. Copies, patch tools and older releases are reference marks. */
export const isRanked = (tool) => ["version-control", "backup"].includes(tool.group) && !tool.reference;

/** Differences smaller than this cannot be felt, so they do not decide a score. */
export const FLOOR = { ms: 50, bytes: 100_000, memory: 10_000_000 };
/** A failed test counts like the worst result anybody had in it, and at least as this many times the best. */
export const PENALTY = 10;
/** No single number counts for more than this many times the best. */
export const CAP = 100;
/** How often the rounds are drawn anew to see how much of a place is chance. */
export const DRAWS = 200;

const time = (op, match = {}) => ({ unit: "ms", floor: FLOOR.ms, op, match, value: (r) => r.wall_ms + r.flush_ms, parts: (r) => [r.wall_ms, r.flush_ms] });
const usage = (unit, floor, value, op, match = {}) => ({ unit, floor, op, match, value });
const space = (match, value) => ({ unit: "bytes", floor: FLOOR.bytes, op: "space", match, value });

/** Everything we publish per test and tool. Version 2 is always the save after the edit. */
export const METRICS = {
  space_first: space({ at: "saved", version: 1 }, (r) => r.history.allocated),
  space_total: space({ at: "saved", version: 2 }, (r) => r.history.allocated),
  // What the second save added. Below zero stays below zero. Shown, but not part of a score: see AREAS.
  space_extra: { unit: "bytes", floor: FLOOR.bytes, op: "space", growth: (r) => r.history.allocated },
  space_tidied: space({ at: "tidied" }, (r) => r.history.allocated),
  space_everything: space({ at: "saved", version: 2 }, (r) => r.everything.allocated),
  space_cache: space({ at: "saved", version: 2 }, (r) => r.cache.allocated),
  save_first: time("save", { version: 1 }),
  save_change: time("save", { version: 2 }),
  status_clean: time("status", { changed: false }),
  status_changed: time("status", { changed: true }),
  verify: time("verify"),
  restore_first: time("restore", { version: 1 }),
  restore_latest: time("restore", { version: 2 }),
  tidy: time("tidy"),
  cpu_first: usage("ms", FLOOR.ms, (r) => r.cpu_ms, "save", { version: 1 }),
  cpu_change: usage("ms", FLOOR.ms, (r) => r.cpu_ms, "save", { version: 2 }),
  memory_first: usage("bytes", FLOOR.memory, (r) => r.memory_bytes, "save", { version: 1 }),
  memory_change: usage("bytes", FLOOR.memory, (r) => r.memory_bytes, "save", { version: 2 }),
  written_change: usage("bytes", FLOOR.bytes, (r) => r.disk_written_bytes, "save", { version: 2 }),
};

/**
 * The five scores. Every number inside a score counts the same.
 *
 * Disk space is judged by the three sizes a user really sees. What the second
 * save adds would decide the score nearly alone, because it differs a hundred
 * times more than the sizes, and it is what Dits is made for. `space_tidied` is
 * the size after the tool's own clean-up command, or simply the size as it is
 * for tools without one. Leaving it out would be unfair to tools such as Git,
 * which first save quickly and pack later.
 */
export const AREAS = {
  space: ["space_first", "space_total", "space_tidied"],
  save: ["save_first", "save_change"],
  restore: ["restore_first", "restore_latest"],
  notice: ["status_clean", "status_changed"],
  load: ["cpu_first", "cpu_change", "memory_first", "memory_change"],
};

const matches = (row, match) => Object.entries(match).every(([key, value]) => row[key] === value);

/**
 * One attempt per round: the first one on a quiet computer, or the quietest when
 * there was none. Never looks at a result. An attempt in which our own harness
 * crashed says nothing about the tool and is left out.
 */
export function chooseAttempts(cells, quiet) {
  const rounds = Map.groupBy(cells.filter((c) => !c.crashed), (c) => c.round);
  return [...rounds.values()].map((tries) => {
    const inOrder = tries.toSorted((a, b) => a.attempt - b.attempt);
    return inOrder.find((c) => !disturbed(c, quiet)) ?? inOrder.toSorted((a, b) => disturbance(a, quiet) - disturbance(b, quiet))[0];
  }).toSorted((a, b) => a.round - b.round);
}

/** What one attempt says about one number: a value, a failure, "not offered", or null when the test does not ask for it. */
function observe(metric, rows) {
  if (metric.growth) {
    const sizes = [1, 2].map((version) => rows.find((r) => r.op === "space" && r.at === "saved" && r.version === version));
    if (sizes.every((r) => r?.state === "ok")) return { value: metric.growth(sizes[1]) - metric.growth(sizes[0]) };
    return { bad: rows.find((r) => r.op === "save" && r.state !== "ok") ?? sizes.find((r) => r && r.state !== "ok") ?? { state: "not-reached" } };
  }
  const hits = rows.filter((r) => r.op === metric.op && matches(r, metric.match));
  if (!hits.length) return null;
  const bad = hits.find((r) => !["ok", "unsupported"].includes(r.state));
  if (bad) return { bad };
  if (hits.some((r) => r.state === "unsupported")) return { unsupported: true };
  // Repeats inside one cell (three status calls) count as one observation.
  return { value: median(hits.map(metric.value)), parts: metric.parts && [0, 1].map((i) => median(hits.map((r) => metric.parts(r)[i]))) };
}

/**
 * One number with every run behind it, or the reason why there is none.
 * `left` are attempts that do not count because the computer was busy. A
 * failure in one of them is a failure all the same.
 */
export function measureMetric(metric, attempts, left = []) {
  const [counted, others] = [attempts, left].map((list) => list.map((rows) => observe(metric, rows)).filter(Boolean));
  const trouble = [...counted, ...others].filter((o) => o.bad).map((o) => o.bad);
  if (trouble.length) return { state: trouble[0].state, failed: trouble.length, tried: counted.length + others.length, why: reason(trouble[0]) };
  const values = counted.filter((o) => !o.unsupported).map((o) => o.value);
  if (!values.length) return counted.length ? { state: "unsupported" } : null;
  const s = spread(values);
  const round = (x) => (metric.unit === "ms" ? Math.round(x * 10) / 10 : Math.round(x));
  const part = (i) => round(median(counted.map((o) => o.parts[i])));
  return {
    value: round(s.median), min: round(s.min), max: round(s.max), runs: values.map(round),
    ...(metric.parts ? { wait: part(0), flush: part(1) } : {}),
  };
}

function reason(row) {
  if (row.reason) return row.reason;
  if (row.state === "too-slow") return "Stopped after the time limit";
  if (row.state === "out-of-memory") return "Needed more memory than the test computer allows";
  const last = row.steps?.at(-1);
  return `${last?.stderr || last?.stdout || "failed"}`.trim().split("\n").at(-1).slice(0, 200);
}

export function summarizeRun({ info, rows, safety = null, now = new Date() }) {
  const cells = rows.filter((r) => r.op === "cell");
  const given_up = rows.filter((r) => r.op === "given-up").length;
  const byCell = Map.groupBy(rows.filter((r) => !["cell", "given-up", "repeats"].includes(r.op)), (r) => r.cell);
  const quiet = quietSpeed(cells);
  const planned = new Map(info.scenarios.map((s) => [s.id, s]));
  const grouped = Map.groupBy(cells, (c) => `${c.scenario}/${c.tool}`);
  const kept = new Map([...grouped].map(([key, list]) => [key, chooseAttempts(list, quiet)]));
  const rowsOf = (list) => list.map((c) => byCell.get(c.cell) ?? []);
  const attempts = (scenario, tool) => rowsOf(kept.get(`${scenario}/${tool}`) ?? []);
  const measure = (scenario, tool, metric) => {
    const key = `${scenario}/${tool}`;
    const left = (grouped.get(key) ?? []).filter((c) => !c.crashed && !kept.get(key).includes(c));
    const counted = attempts(scenario, tool);
    const others = rowsOf(left);
    const result = measureMetric(metric, counted, others);
    // Dropping or corrupting data can make a save look cheap. Keep the actual
    // readings for audit, but never use that save as a comparison baseline.
    if (result && !result.state && (metric.op === "save" || metric.op === "space")) {
      const failed = [...counted, ...others].flatMap((rows) => rows.filter((r) =>
        r.op === "restore" && !["ok", "unsupported", "not-reached"].includes(r.state)));
      if (failed.length) {
        const row = failed[0];
        return {
          state: "failed", why: `Version ${row.version} did not restore correctly. ${reason(row)}`,
          failed: failed.length, tried: [...counted, ...others].flat().filter((r) => r.op === "restore").length,
          before_restore_check: result,
        };
      }
    }
    return result;
  };
  /** Every tool that takes part has done it. While a run is going on, half a test says nothing. */
  const whole = (id) => planned.has(id) && info.tools.every((tool) => {
    const { skip = [] } = planned.get(id);
    return skip.includes(tool.id) || skip.includes(tool.group) || grouped.has(`${id}/${tool.id}`);
  });

  const results = {};
  for (const { id } of SCENARIOS.filter((s) => whole(s.id))) {
    results[id] = {};
    for (const tool of info.tools) {
      if (!attempts(id, tool.id).length) continue;
      const measured = Object.entries(METRICS).map(([name, metric]) => [name, measure(id, tool.id, metric)]);
      results[id][tool.id] = Object.fromEntries(measured.filter(([, m]) => m));
    }
  }

  const tests = SCENARIOS.filter((s) => results[s.id]).map((s) => ({
    id: s.id, category: s.category, title: s.title, story: s.story, lesson: s.lesson, ...describeInput(planned.get(s.id)),
  }));
  // Giving up on a tool that is always too slow counts as done.
  const roundsOf = Map.groupBy(rows.filter((r) => ["cell", "given-up"].includes(r.op)), (r) => `${r.scenario}/${r.tool}`);
  const timesDone = (test, tool) => new Set((roundsOf.get(`${test}/${tool}`) ?? []).map((r) => r.round)).size;
  const everything = [...byCell.values()].flat();
  const restores = everything.filter((r) => r.op.startsWith("restore"));
  return {
    schema: "dits-comparison/1",
    generated_at: now.toISOString(),
    run: {
      status: info.finished_at ? "complete" : "running",
      started_at: info.started_at, finished_at: info.finished_at ?? null, commit: info.commit, seed: info.seed, rounds: info.rounds,
      // How often every tool has done all of the tests that are in here so far.
      rounds_done: Math.min(info.rounds, ...tests.flatMap((t) => info.tools.filter(isRanked).map((tool) => timesDone(t.id, tool.id)))),
      // The rules and the code as they were when it was measured, and when it was added up. They must be the same.
      protocol_sha256: info.protocol_sha256, harness_sha256: info.harness_sha256, summary_sha256: info.summary_sha256 ?? info.harness_sha256,
      // `cells` includes the repeats of disturbed measurements, `done` does not.
      planned: info.planned, done: cells.filter((c) => c.attempt === 1).length + given_up,
      given_up,
      cells: cells.length, kept: [...kept.values()].reduce((n, list) => n + list.length, 0),
      disturbed_kept: [...kept.values()].flat().filter((c) => disturbed(c, quiet)).length,
      // How long the fixed job usually took, compared with its fastest moment. 1 would be an idle computer.
      busy: cells.length ? Math.round((100 * median(cells.map((c) => c.after.cpu_ns))) / Math.min(...cells.map((c) => c.after.cpu_ns))) / 100 : null,
      crashes: everything.filter((r) => r.op === "crash").length,
      // Tests in which our own harness crashed in every attempt of a round, so that a result is missing.
      missing: cells.filter((c) => c.attempt === 1 && !kept.get(`${c.scenario}/${c.tool}`).some((k) => k.round === c.round)).length,
      commands: everything.reduce((n, r) => n + (r.steps?.length ?? 0), 0),
      restores_checked: restores.filter((r) => ["ok", "wrong"].includes(r.state)).length,
      restores_wrong: restores.filter((r) => r.state === "wrong").length,
      quiet_rules: info.quiet_rules,
    },
    machine: info.machine,
    categories: CATEGORIES,
    tools: info.tools.map((t) => ({ ...t, ranked: isRanked(t) })),
    not_tested: { reasons: REASONS, tools: NOT_TESTED },
    tests,
    results,
    ...scoreboard(results, tests, info.tools),
    growth: GROWTH.filter((g) => whole(g.id)).map((g) => growth(g, planned.get(g.id), info.tools, attempts)),
    sweeps: {
      insert: sweep("insert", SIZES_MB, info.tools, measure, whole),
      spread: sweep("spread", SIZES_MB, info.tools, measure, whole),
      files: sweep("files", COUNTS, info.tools, measure, whole),
    },
    safety: safety && publicSafety(safety),
  };
}

function describeInput(planned) {
  const [before, after] = planned.versions;
  const { bytes, new_bytes, strip, ...files } = after.change;
  void bytes;
  return { bytes_before: before.bytes, bytes_after: after.bytes, files_before: before.files, files_after: after.files, new_bytes, strip, ...files };
}

/**
 * One score per tool for one area, unrounded, or null when the tool does not
 * offer it.
 *
 * Every number becomes "how many times the best ranked tool". Then geometric
 * means: first over the numbers of one test, then over the tests of one kind
 * of work, then over the kinds of work, so six video tests do not outvote one
 * code test. 100 is the best tool in everything, 50 is twice the best.
 *
 * When one number of a test failed, the whole test counts as failed for this
 * area. Otherwise a tool that gets only half of your files back would share in
 * the glory of the other half.
 */
export function areaScores(area, results, tests, tools, { floors = 1, penalty = PENALTY } = {}) {
  const ranked = tools.filter(isRanked).map((t) => t.id);
  const perTest = tests.map((test) => {
    const collected = Object.fromEntries(tools.map((t) => [t.id, []]));
    const failed = new Set();
    for (const name of AREAS[area]) {
      const of = (id) => results[test.id][id]?.[name];
      const values = ranked.map((id) => of(id)?.value).filter(Number.isFinite);
      if (!values.length) continue;
      const best = Math.max(0, Math.min(...values));
      const times = (value) => Math.min(CAP, ratioToBest(Math.max(0, value), best, METRICS[name].floor * floors));
      for (const { id } of tools) {
        const m = of(id);
        if (!m || m.state === "unsupported") continue;
        if (!m.state) collected[id].push(times(m.value));
        else failed.add(id);
        // Being stopped must not be cheaper than being slow. It took at least this long.
        if (m.state === "too-slow" && METRICS[name].parts) collected[id].push(times(STEP_LIMIT_MS));
      }
    }
    const own = Object.fromEntries(tools.map((t) => [t.id, geomean(collected[t.id])]));
    const worst = Math.max(penalty, ...ranked.map((id) => own[id] ?? 0));
    return { kind: test.category, ratio: Object.fromEntries(tools.map(({ id }) => [id, failed.has(id) ? Math.max(worst, own[id] ?? 0) : own[id]])) };
  });
  const kinds = [...new Set(perTest.map((t) => t.kind))];
  return Object.fromEntries(tools.map(({ id }) => {
    const perKind = kinds.map((kind) => geomean(perTest.filter((t) => t.kind === kind).map((t) => t.ratio[id])));
    const mean = geomean(perKind);
    return [id, mean && 100 / mean];
  }));
}

/** Place among the ranked tools. The same shown score means the same place. */
function placesFor(scores, tools) {
  const ranked = tools.filter(isRanked).filter((t) => scores[t.id] !== null);
  const shown = (id) => Math.round(scores[id]);
  return Object.fromEntries(ranked.map(({ id }) => [id, 1 + ranked.filter((other) => shown(other.id) > shown(id)).length]));
}

/**
 * The same results as if other rounds had counted. `draw` names the rounds, some
 * twice and some not at all: anew for each test, but the same ones for every
 * tool in it. Drawn once for all tests together, three rounds would allow so few
 * combinations that chance looks too small.
 */
function redraw(results, draw) {
  const names = [...new Set(Object.values(AREAS).flat())];
  return Object.fromEntries(Object.entries(results).map(([test, byTool]) => {
    const rounds = draw();
    const again = (m) => (m?.runs ? { value: median(rounds.map((i) => m.runs[i % m.runs.length])) } : m);
    return [test, Object.fromEntries(Object.entries(byTool).map(([tool, r]) => [tool, Object.fromEntries(names.map((name) => [name, again(r[name])]))]))];
  }));
}

/**
 * Scores for all work and for each kind of work, plus how firm every place is.
 *
 * Would the place change with other rules? For that the thresholds and the
 * penalty are varied, and each test is left out once. Is it chance? For that the
 * rounds are drawn again at random, and the middle 95 of 100 places count. The
 * range covers both.
 */
export function scoreboard(results, tests, tools) {
  const scores = {};
  const places = {};
  const groups = { all: tests, ...Object.fromEntries([...new Set(tests.map((t) => t.category))].map((kind) => [kind, tests.filter((t) => t.category === kind)])) };
  const random = seededRandom(1);
  const rounds = Object.values(results).flatMap((r) => Object.values(r)).flatMap((r) => Object.values(r)).reduce((most, m) => Math.max(most, m.runs?.length ?? 0), 1);
  const chance = Array.from({ length: DRAWS }, () => {
    const drawn = redraw(results, () => Array.from({ length: rounds }, () => Math.floor(random() * rounds)));
    return Object.fromEntries(Object.entries(groups).map(([group, chosen]) => [group,
      Object.fromEntries(Object.keys(AREAS).map((area) => [area, placesFor(areaScores(area, drawn, chosen, tools), tools)]))]));
  });
  for (const [group, chosen] of Object.entries(groups)) {
    scores[group] = Object.fromEntries(tools.map((t) => [t.id, {}]));
    places[group] = {};
    for (const area of Object.keys(AREAS)) {
      const main = areaScores(area, results, chosen, tools);
      for (const { id } of tools) scores[group][id][area] = main[id] === null ? null : Math.round(main[id]);
      const others = [
        ...[0.2, 2, 10].map((floors) => areaScores(area, results, chosen, tools, { floors })),
        ...[5, 20].map((penalty) => areaScores(area, results, chosen, tools, { penalty })),
        ...(chosen.length > 1 ? chosen.map((left) => areaScores(area, results, chosen.filter((t) => t !== left), tools)) : []),
      ].map((s) => placesFor(s, tools));
      const place = placesFor(main, tools);
      const of = Object.keys(place).length;
      places[group][area] = Object.fromEntries(Object.entries(place).map(([id, at]) => {
        const drawn = chance.map((c) => c[group][area][id]);
        const all = [at, ...others.map((o) => o[id]), Math.floor(quantile(drawn, 0.025)), Math.ceil(quantile(drawn, 0.975))].filter(Number.isFinite);
        return [id, { place: at, of, best: Math.min(...all), worst: Math.max(...all) }];
      }));
    }
  }
  return { scores, places };
}

function growth({ id, title, story, steps }, planned, tools, attempts) {
  const series = {};
  for (const tool of tools) {
    const rows = attempts(id, tool.id)[0];
    if (!rows) continue;
    const saved = rows.filter((r) => r.op === "space" && r.at === "saved" && r.state === "ok");
    // Tools without a clean-up command stay as they are. A clean-up that went wrong has no size.
    const tidied = rows.find((r) => r.op === "space" && r.at === "tidied" && r.state === "ok");
    series[tool.id] = {
      history: saved.map((r) => r.history.allocated),
      tidied: tidied?.history.allocated ?? null,
      everything: saved.map((r) => r.everything.allocated),
      seconds: rows.filter((r) => r.op === "save").map((r) => (r.state === "ok" ? Math.round(r.wall_ms + r.flush_ms) / 1000 : null)),
    };
  }
  return { id, title, story, steps, project_bytes: planned.versions.map((v) => v.bytes), new_bytes: planned.versions.map((v) => v.change?.new_bytes ?? null), series };
}

function sweep(kind, points, tools, measure, whole) {
  const at = points.filter((x) => whole(`${kind}-${x}`));
  const pick = {
    save: METRICS.save_first, change: METRICS.save_change, status: METRICS.status_clean, restore: METRICS.restore_latest,
    memory: METRICS.memory_first, extra: METRICS.space_extra,
  };
  const series = {};
  for (const tool of tools) {
    const own = Object.entries(pick).map(([name, metric]) => [name, at.map((x) => measure(`${kind}-${x}`, tool.id, metric))]);
    if (own.some(([, points]) => points.some(Boolean))) series[tool.id] = Object.fromEntries(own);
  }
  return at.length ? { points: at, series } : null;
}

/** The safety test may have run in several parts. They only belong together when the rules were the same. */
export function joinSafety(parts) {
  if (!parts.length) return null;
  const rules = parts.map(({ tools, ...rest }) => (void tools, JSON.stringify(rest)));
  if (new Set(rules).size > 1) throw new Error("the parts of the safety test were made with different rules or code");
  const ids = parts.flatMap((p) => Object.keys(p.tools));
  if (ids.length !== new Set(ids).size) throw new Error("duplicate tool in safety parts");
  return { ...parts[0], tools: Object.assign({}, ...parts.map((p) => p.tools)) };
}

/** The counts are published here. Every single case stays in the raw file next to it. */
function publicSafety({ tools, tries, seed, harness_sha256 }) {
  const short = (test) => {
    if (!test) return null;
    const { cases, ...counts } = test;
    void cases;
    return counts;
  };
  return { tries, seed, harness_sha256, tools: Object.fromEntries(Object.entries(tools).map(([id, t]) => [id, { damage: short(t.damage), power: short(t.power) }])) };
}

/**
 * Writes the two files the website reads: all results, and a tiny one that
 * tells an open page whether there is anything new.
 */
export function publish(folder) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(folder, name), "utf8"));
  const summary = summarizeRun({
    info: { ...read("run.json"), summary_sha256: fingerprint() },
    rows: readLines(path.join(folder, "samples.jsonl")),
    safety: joinSafety(fs.readdirSync(folder).filter((name) => /^safety-\d+\.json$/.test(name)).map(read)),
  });
  const { generated_at, run: { status, done, planned } } = summary;
  replaceFile(path.join(folder, "latest.json"), `${JSON.stringify(summary)}\n`);
  replaceFile(path.join(folder, "status.json"), `${JSON.stringify({ generated_at, status, done, planned })}\n`);
  return summary;
}

/** While a test is going on, only the counter moves. The date stays that of the results. */
export function countUp(folder, done, planned) {
  const file = path.join(folder, "status.json");
  const { generated_at } = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { generated_at: null };
  replaceFile(file, `${JSON.stringify({ generated_at, status: "running", done, planned })}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { tests, tools, run, safety } = publish(process.argv[2]);
  console.log(`${tests.length} tests, ${tools.length} tools, ${run.done} of ${run.planned} done, ${run.cells - run.kept} repeated, ${run.disturbed_kept} still disturbed`);
  if (run.missing) console.log(`!! ${run.missing} results are missing, because the harness itself crashed`);
  if (new Set([run.harness_sha256, run.summary_sha256, safety?.harness_sha256].filter(Boolean)).size > 1) console.log("!! the rules or the code changed between measuring and adding up");
}
