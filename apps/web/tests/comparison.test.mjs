// What the benchmark page says about Dits and its rivals must follow from the
// numbers alone, with the same words for everybody.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { AREAS as SCORES, METRICS as MEASURED } from "../../../benchmarks/comparative/harness/summarize.mjs";
import { AREAS, compare, METRICS, NOTICEABLE, pack, readingOf, sameRules, SCORED, shortList, slim, sumOf, SWEEPS, unitOf, unpack } from "../src/lib/comparison/data.ts";
import { AREA_TEXT, METRIC_TEXT, realLife } from "../src/lib/comparison/explain.ts";
import { formatBytes, formatFactor, formatPlace, formatSeconds, formatTimes, formatTrouble, listOf, sentence } from "../src/lib/comparison/format.ts";
import { damageRank, damageWords, powerRank, powerWords } from "../src/lib/comparison/safety.ts";
import { publishedSnapshot, validSafetyCheck, validStatus } from "../src/lib/comparison/snapshot.ts";
import { yearOf } from "../src/lib/comparison/year.ts";

const at = (value, min = value, max = value) => ({ value, min, max });
const swap = (text, a, b) => text.replaceAll(a, "\0").replaceAll(b, a).replaceAll("\0", b);

test("the page counts the same numbers as the scores", () => {
  assert.deepEqual(SCORED, SCORES);
  assert.deepEqual(AREAS.toSorted(), Object.keys(SCORES).toSorted());
  for (const metric of METRICS) {
    assert.ok(MEASURED[metric], `${metric} is not measured`);
    assert.ok(METRIC_TEXT[metric], `${metric} has no explanation`);
  }
  assert.deepEqual(METRICS.toSorted(), Object.keys(MEASURED).toSorted(), "everything that is measured is shown");
  for (const area of AREAS) assert.ok(AREA_TEXT[area].what);
});

test("differences nobody can feel are the same on the page and in the scores", () => {
  for (const metric of METRICS) assert.equal(NOTICEABLE[unitOf(metric)], MEASURED[metric].floor, metric);
});

test("packing keeps every kind of result", () => {
  const readings = [
    null,
    { value: 12, min: 12, max: 12 },
    { value: 12345.67891, min: 12344.799, max: 12495.008, flush: 0 },
    { value: 12, min: 10, max: 15 },
    { value: 900, min: 800, max: 1000, flush: 300 },
    { state: "unsupported" },
    { state: "failed", why: "disk full", failed: 2, tried: 5 },
  ];
  for (const reading of readings) assert.deepEqual(JSON.parse(JSON.stringify(unpack(pack(reading)))), reading);
  assert.equal(unpack(pack({ value: -100_000, min: -100_000, max: -90_000 })).value, -100_000, "savings below zero stay below zero");
});

test("two results are too close to call when nobody could tell them apart", () => {
  assert.equal(compare("ms", at(1000, 900, 1200), at(1300, 1100, 1500)).better, null, "ranges overlap");
  assert.equal(compare("ms", at(10), at(55)).better, null, "less than 50 ms");
  assert.equal(compare("ms", at(10_000), at(10_400)).better, null, "less than 5 percent");
  assert.equal(compare("bytes", at(0), at(90_000)).better, null, "less than 100 kB");
  assert.equal(compare("ms", at(1000), at(1300)).better, "first");
  assert.equal(compare("ms", at(1300), at(1000)).better, "second");
  assert.equal(compare("bytes", at(0), at(1e6)).factor, Infinity);
});

test("the sentences do not care who is Dits", () => {
  const pairs = [
    [at(1000), at(3000)],
    [at(3000), at(1000)],
    [at(1000), at(1010)],
    [at(0), at(5_000_000)],
  ];
  for (const metric of METRICS) {
    for (const [a, b] of pairs) {
      const one = sentence(metric, { name: "Dits", reading: a }, { name: "Rival", reading: b });
      const other = sentence(metric, { name: "Dits", reading: b }, { name: "Rival", reading: a });
      if (compare(unitOf(metric), a, b).better) assert.equal(swap(one, "Dits", "Rival"), other);
      assert.doesNotMatch(one, /undefined|NaN|Infinity/);
      const life = realLife(metric, a, b, "Rival");
      if (life) assert.doesNotMatch(life, /undefined|NaN|Infinity/);
    }
  }
  assert.equal(sentence("save_change", { name: "Dits", reading: at(1000) }, { name: "Rival", reading: at(3000) }), "Dits took 1 s. Rival took 3 s, 3 times as long.");
  assert.equal(sentence("space_extra", { name: "Dits", reading: at(62e6) }, { name: "Rival", reading: at(2e6) }), "Rival added 2 MB. Dits added 62 MB, 31 times as much.");
  assert.equal(sentence("tidy", { name: "Dits", reading: { state: "unsupported" } }, { name: "Rival", reading: at(1) }), "Dits: has no such command.");
});

test("numbers read the way people say them", () => {
  assert.deepEqual([0, 4_096, 999_600, 60_900_000, 1_234_000_000, -2_500_000].map(formatBytes), ["0 kB", "4.1 kB", "1 MB", "60.9 MB", "1.23 GB", "\u22122.5 MB"]);
  assert.deepEqual([4, 87, 1_234, 95_000, 150_000, 9_000_000].map(formatSeconds), ["0.004 s", "0.087 s", "1.23 s", "95 s", "2 min 30 s", "2.5 hours"]);
  assert.deepEqual([1.12, 2, 3.24, 41.7].map((x) => formatFactor(x, "long")), ["12 percent longer", "2 times as long", "3.2 times as long", "42 times as long"]);
  assert.deepEqual([1.4, 12, 5000, Infinity].map(formatTimes), ["1.4×", "12×", "1,000×+", "1,000×+"]);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 21, 22].map(formatPlace), ["1st", "2nd", "3rd", "4th", "11th", "12th", "21st", "22nd"]);
  assert.equal(formatTrouble({ state: "failed", failed: 2, tried: 5 }), "Failed in 2 of 5 runs");
  assert.deepEqual([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(listOf), ["", "a", "a and b", "a, b and c"]);
});

const emptySweeps = Object.fromEntries(SWEEPS.map((kind) => [kind, null]));

/** Two tests, three tools: a normal one, one that fails the second test, and Dits. */
function made() {
  const results = {
    one: { dits: result(100, 10), plain: result(100, 100), broken: result(100, 100) },
    two: { dits: result(200, 20), plain: result(200, 200), broken: { save_change: { state: "failed", why: "no", failed: 1, tried: 5 } } },
  };
  function result(first, extra) {
    return { space_first: at(first), space_extra: at(extra), space_tidied: at(first + extra / 2), save_change: at(1000) };
  }
  const tests = ["one", "two"].map((id) => ({ id, category: "film", strip: [0.123456] }));
  return slim({ tests, results, growth: [], sweeps: emptySweeps });
}

test("a tool that failed one of the tests has no sum and no estimate", () => {
  const data = made();
  assert.equal(readingOf(data, "two", "broken", "save_change").state, "failed");
  assert.equal(sumOf(data, data.tests, "broken", "save_change"), null);
  assert.equal(sumOf(data, data.tests, "plain", "save_change"), 2000);
  assert.equal(yearOf(data, data.tests, "broken", 1), null);
});

test("the estimate for a year is the first save plus every edit", () => {
  const data = made();
  const year = yearOf(data, data.tests, "plain", 1);
  assert.deepEqual(year, { edits: 52, history: 150 + 150 * 52, tidied: 150 + 75 * 52, waiting: 52_000 });
});

test("every kind of work counts the same in the estimate, however many tests it has", () => {
  const result = (first, extra, both) => ({ plain: { space_first: at(first), space_extra: at(extra), space_tidied: at(both), save_change: at(1000) } });
  const tests = [["a", "film"], ["b", "film"], ["c", "code"]].map(([id, category]) => ({ id, category, strip: [] }));
  const year = (code) => yearOf(slim({ tests, results: { a: result(100, 10, 105), b: result(300, 30, 315), c: code }, growth: [], sweeps: emptySweeps }), tests, "plain", 1);
  assert.deepEqual(year(result(40, 4, 42)), { edits: 52, history: 120 + 12 * 52, tidied: 120 + 6 * 52, waiting: 52_000 });
  // The clean-up made the first version of the code smaller too. Two versions cannot tell what an edit costs then.
  assert.equal(year(result(40, 4, 30)).tidied, null);
  assert.equal(year(result(40, 4, 30)).history, 120 + 12 * 52);
});

test("growth and the series keep their numbers for the page", () => {
  const series = { dits: { history: [123_456, 234_567], tidied: null, everything: [1, 2], seconds: [1, 2] } };
  const lists = Object.fromEntries(["save", "change", "status", "restore", "memory", "extra"].map((name) => [name, [at(5), null]]));
  const data = slim({
    tests: [],
    results: {},
    growth: [{ id: "growth-film", title: "T", story: "S", steps: ["a", "b"], project_bytes: [1, 2], new_bytes: [null, 3], series }],
    sweeps: { ...emptySweeps, spread: { points: [1, 4], series: { dits: lists } } },
  });
  assert.deepEqual(data.growth[0].series.dits, { history: [123_456, 234_567], tidied: null, seconds: [1, 2] });
  assert.deepEqual(data.sweeps.spread.series.dits.change, [5, null]);
  assert.equal(data.sweeps.insert, null);
});

test("the page notices when rules and results do not belong together", () => {
  const run = { harness_sha256: "a", summary_sha256: "a" };
  assert.ok(sameRules({ run, safety: null }));
  assert.ok(sameRules({ run, safety: { harness_sha256: "a" } }));
  assert.ok(!sameRules({ run, safety: { harness_sha256: "b" } }));
  assert.ok(!sameRules({ run: { ...run, summary_sha256: "c" }, safety: null }));
});

test("the short list always holds the best tools, Dits and the chosen rival", () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ tool: { id: `t${i}`, ranked: i !== 0 }, value: i }));
  rows.push({ tool: { id: "dits", ranked: true }, value: 99 }, { tool: { id: "slow", ranked: true }, value: 100 });
  assert.deepEqual(shortList(rows, "slow").map(({ tool }) => tool.id), ["t1", "t2", "t3", "t4", "t5", "dits", "slow"]);
});

test("the safety words are the same for everybody, and silence ranks last", () => {
  const damage = (restore, check, harmful = 20) => ({ tries: 20, harmful, check, restore: { exact: 0, refused: 0, warned: 0, wrong: 0, ...restore } });
  assert.equal(damageWords("X", damage({ refused: 20 }, 20)), "X never handed back damaged or incomplete files without an error in 20 tries. Its own check noticed all 20 cases that harmed a file.");
  assert.equal(damageWords("X", damage({ wrong: 20 }, null)), "X handed back damaged or incomplete files without a word in all 20 tries. It has no command to check the whole history.");
  const ranks = [damage({ refused: 20 }, 20), damage({ refused: 20 }, 15), damage({ refused: 20 }, null), damage({ warned: 1 }, 20), damage({ wrong: 1 }, 20)].map(damageRank);
  assert.deepEqual(ranks, ranks.toSorted((a, b) => a - b));

  const power = (during, after) => {
    const none = { kept: 0, "save-again": 0, repair: 0, stuck: 0, lost: 0 };
    return { tries: { during: 20, after: 10 }, during: { ...none, ...during }, after: { ...none, ...after }, repair_command: null };
  };
  const stuck = { ...power({ stuck: 5, "save-again": 15 }, { stuck: 10 }), repair_command: ["delete the empty files"] };
  assert.equal(powerWords("X", power({ "save-again": 20 }, { kept: 10 })), "X could go on after all 30 power cuts. Of the 10 saves it had just called done, all 10 were really there.");
  const end = "Of the 10 saves it had just called done, none was really there.";
  assert.equal(powerWords("X", stuck), `X could not go on after 15 of 30 power cuts. We found no repair for it, neither in its manual nor in its issue list, and deleting the files left empty did not help. ${end}`);
  assert.equal(powerWords("X", { ...stuck, repair_command: ["x repair", "delete the empty files"] }), `X could not go on after 15 of 30 power cuts. No repair we found for it helped there. ${end}`);
  const order = [power({}, { kept: 10 }), power({}, { "save-again": 10 }), power({}, { repair: 1 }), power({}, { stuck: 1 }), power({}, { lost: 1 })].map(powerRank);
  assert.deepEqual(order, order.toSorted((a, b) => a - b));
});

test("recovery counts must cover every trial, including failures", () => {
  const damage = { tries: 3, harmful: 2, check: 1, restore: { exact: 1, refused: 0, warned: 1, wrong: 1 } };
  const power = {
    tries: { during: 3, after: 2 },
    during: { kept: 1, "save-again": 1, repair: 0, stuck: 0, lost: 1 },
    after: { kept: 0, "save-again": 0, repair: 1, stuck: 1, lost: 0 },
  };
  assert.ok(validSafetyCheck({ damage, power }, 3));
  assert.ok(validSafetyCheck({ damage: { ...damage, check: null }, power }, 3));
  assert.equal(validSafetyCheck({ damage, power }, 4), false);
  for (const missing of [null, "bad", { error: "recovery failed" }, { ...power, after: {} }, { ...power, tries: { during: 3, after: 1 } }]) {
    assert.equal(validSafetyCheck({ damage, power: missing }, 3), false);
  }
  for (const invalid of [
    { ...damage, harmful: 4 }, { ...damage, check: 3 }, { ...damage, restore: { ...damage.restore, refused: -1, exact: 2 } },
    { ...damage, restore: { ...damage.restore, wrong: 0 } }, { ...damage, restore: { ...damage.restore, warned: 0.5, wrong: 1.5 } },
  ]) assert.equal(validSafetyCheck({ damage: invalid, power }, 3), false);
});

test("progress, malformed data and older formats cannot replace a published snapshot", () => {
  const status = { generated_at: "2026-12-29T12:00:00.000Z", status: "complete", done: 42, planned: 42 };
  assert.ok(validStatus(status));
  for (const other of [null, { ...status, done: 12 }, { ...status, status: "running" }, { ...status, generated_at: "n/a" }]) {
    assert.equal(validStatus(other), false);
  }
  assert.equal(publishedSnapshot(null), null);
  assert.equal(publishedSnapshot({ schema: "dits-comparison/1", run: status }), null);
});

test("the setup table accounts for all 50 tools, the failed restore and the retest", async () => {
  const { setupRows } = await import("../src/lib/comparison/setup.ts");
  const proof = JSON.parse(fs.readFileSync(new URL("../public/benchmarks/comparative/adapter-checks.json", import.meta.url), "utf8"));
  const rows = setupRows(proof);
  assert.equal(rows.length, proof.outcome.checked);
  assert.equal(rows.filter((item) => item.passed).length, proof.outcome.passed);
  assert.deepEqual(rows.filter((item) => !item.passed).map((item) => item.id), proof.outcome.failed);
  assert.equal(rows.find((item) => item.id === "dits-release").version, "0.1.7");
  assert.equal(rows.find((item) => item.id === "dits").passed, true);
  assert.deepEqual(rows.filter((item) => item.retested).map((item) => [item.name, item.passed]), [["LayerFS", true]]);
  assert.equal(rows.find((item) => item.id === "hg").name, "Mercurial");
  assert.equal(rows.find((item) => item.id === "git-lfs").name, "Git LFS");
  assert.ok(rows.every((item) => item.version && item.name));
  const incomplete = JSON.parse(JSON.stringify(proof));
  incomplete.batches[0].output = "";
  assert.deepEqual(setupRows(incomplete), []);
  assert.deepEqual(setupRows({ ...proof, outcome: { ...proof.outcome, failed: [] } }), []);
});

test("the published report matches the archive or only setup evidence is available", () => {
  const folder = new URL("../public/benchmarks/comparative/", import.meta.url);
  const preflightUrl = new URL("adapter-checks.json", folder);
  const archivePreflightUrl = new URL("../../../benchmarks/comparative/archive/2026-12-29-adapter-checks.json", import.meta.url);
  assert.ok(fs.existsSync(preflightUrl), "public preflight adapter-checks.json must exist");
  const preflightBytes = fs.readFileSync(preflightUrl);
  assert.deepEqual(preflightBytes, fs.readFileSync(archivePreflightUrl), "public preflight report must match archive byte-for-byte");
  const preflight = JSON.parse(preflightBytes.toString("utf8"));
  assert.equal(preflight.outcome.checked, 50);
  assert.equal(preflight.outcome.passed, 49);
  assert.ok(preflight.outcome.failed.includes("dits-release"));

  const latestUrl = new URL("latest.json", folder);
  const statusUrl = new URL("status.json", folder);
  const checkNegativeCases = (full, status) => {
    assert.ok(publishedSnapshot(full, status));
    assert.equal(publishedSnapshot(full, { ...status, generated_at: "2000-01-01T00:00:00Z" }), null);
    assert.equal(publishedSnapshot({ ...full, safety: null }), null);
    assert.equal(publishedSnapshot({ ...full, safety: { ...full.safety, seed: full.run.seed + 1 } }), null);
    assert.equal(publishedSnapshot({ ...full, tests: [full.tests[0], full.tests[0]] }), null);
    assert.equal(publishedSnapshot({ ...full, run: { ...full.run, started_at: "invalid" } }), null);
    assert.equal(publishedSnapshot({ ...full, generated_at: full.run.started_at }), null);
    assert.equal(publishedSnapshot({ ...full, tools: [null, ...full.tools] }), null);
    assert.equal(publishedSnapshot({ ...full, run: { ...full.run, summary_sha256: "changed" } }), null);
    assert.equal(publishedSnapshot({ ...full, run: { ...full.run, status: "running" } }), null);
    assert.equal(publishedSnapshot({ ...full, run: { ...full.run, done: full.run.planned - 1 } }), null);
    assert.equal(
      publishedSnapshot({
        ...full,
        results: { ...full.results, [full.tests[0].id]: { ...full.results[full.tests[0].id], [full.tools[0].id]: {} } },
      }),
      null,
    );
  };

  if (fs.existsSync(latestUrl)) {
    const full = JSON.parse(fs.readFileSync(latestUrl, "utf8"));
    assert.equal(full.schema, "dits-comparison/1");
    assert.equal(full.run.status, "complete");
    assert.equal(full.run.done, full.run.planned);
    assert.equal(full.run.missing, 0, "no result is missing because our own code failed");
    assert.ok(sameRules(full), "measuring, adding up and the safety test used the same rules and the same code");
    assert.match(full.run.commit, /^[0-9a-f]{40}$/);
    assert.match(full.run.protocol_sha256, /^[0-9a-f]{64}$/);
    assert.ok(full.tests.length >= 10 && full.safety);
    const status = JSON.parse(fs.readFileSync(statusUrl, "utf8"));
    assert.equal(status.generated_at, full.generated_at);
    checkNegativeCases(full, status);
    for (const [id, tools] of Object.entries(full.results)) {
      for (const [tool, metrics] of Object.entries(tools)) {
        for (const [metric, reading] of Object.entries(metrics)) {
          if ("state" in reading) continue;
          assert.ok(reading.min <= reading.value && reading.value <= reading.max, `${id} ${tool} ${metric}`);
        }
      }
    }
  } else {
    assert.equal(fs.existsSync(statusUrl), false, "status.json must not exist before latest.json is published");
    const safeTool = {
      damage: { tries: 1, harmful: 1, check: 1, restore: { exact: 0, refused: 1, warned: 0, wrong: 0 } },
      power: {
        tries: { during: 1, after: 1 },
        during: { kept: 1, "save-again": 0, repair: 0, stuck: 0, lost: 0 },
        after: { kept: 1, "save-again": 0, repair: 0, stuck: 0, lost: 0 },
        repair_command: null,
      },
    };
    const full = {
      schema: "dits-comparison/1",
      generated_at: "2026-12-29T12:00:00.000Z",
      run: {
        status: "complete",
        started_at: "2026-12-29T10:00:00.000Z",
        finished_at: "2026-12-29T11:59:00.000Z",
        commit: "a".repeat(40),
        seed: 42,
        rounds: 3,
        rounds_done: 3,
        protocol_sha256: "b".repeat(64),
        harness_sha256: "c".repeat(64),
        summary_sha256: "c".repeat(64),
        planned: 2,
        done: 2,
        given_up: 0,
        cells: 2,
        kept: 2,
        disturbed_kept: 0,
        busy: 1,
        crashes: 0,
        missing: 0,
        commands: 4,
        restores_checked: 2,
        restores_wrong: 0,
      },
      machine: { cpu: "test", cpus_used: "0-1", memory_limit: null, kernel: "6", os: "Linux", filesystem: "ext4", host: null },
      categories: { film: "Film" },
      tools: [
        { id: "dits", name: "Dits", group: "version-control", reference: false, ranked: true, site: "https://dits.byronwade.com", license: "MIT", version: "0.0.0", facts: { reuse: "r", compression: "c", encryption: "e" } },
        { id: "git", name: "Git", group: "version-control", reference: false, ranked: true, site: "https://git-scm.com", license: "GPL-2.0", version: "2", facts: { reuse: "r", compression: "c", encryption: "e" } },
      ],
      not_tested: { reasons: {}, tools: [] },
      tests: [{ id: "t1", category: "film", title: "T", story: "S", lesson: "L", bytes_before: 100, bytes_after: 100, files_before: 1, files_after: 1, new_bytes: 0, strip: [0] }],
      scores: { all: { dits: { space: 100 }, git: { space: 100 } } },
      places: { all: { space: { dits: { place: 1, of: 2, best: 1, worst: 2 }, git: { place: 1, of: 2, best: 1, worst: 2 } } } },
      results: { t1: { dits: { space_first: at(100) }, git: { space_first: at(100) } } },
      growth: [],
      sweeps: emptySweeps,
      safety: { tries: 1, seed: 42, harness_sha256: "c".repeat(64), tools: { dits: safeTool, git: safeTool } },
    };
    const status = { generated_at: full.generated_at, status: "complete", done: full.run.done, planned: full.run.planned };
    checkNegativeCases(full, status);
  }
});
