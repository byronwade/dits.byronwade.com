import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkoutTimings, metadataEdit, researchDigest } from "../src/lib/home-evidence.ts";

const data = (name) => JSON.parse(readFileSync(new URL("../" + name, import.meta.url), "utf8"));

test("the MP4 example includes real zeros and fails closed on incomplete or mismatched measurements", () => {
  const run = data("public/benchmarks/latest.json");
  const measured = metadataEdit(run);
  assert.ok(measured);
  assert.equal(measured.commit, run.meta.git_sha);
  const edit = run.results.find((entry) => entry.name === "re-add MP4 metadata edit (16 MiB)");
  assert.equal(measured.fileBytes, edit.bytes_per_iter);
  assert.equal(metadataEdit({ ...run, meta: { ...run.meta, timestamp: "unrelated" } }), null);
  const row = run.results.find((entry) => entry.name === "MP4 metadata edit new media chunks");
  assert.equal(measured.chunks, row.value);
  row.value = 0;
  assert.equal(metadataEdit(run).chunks, 0);
  assert.equal(metadataEdit({ ...run, meta: { ...run.meta, cpu: "" } }), null);
  row.value = 0.1;
  assert.equal(metadataEdit(run), null);
  row.value = 0;
  row.git_sha = "another-run";
  assert.equal(metadataEdit(run), null);
  assert.equal(metadataEdit({ ...run, results: [] }), null);
});

test("duplicate MP4 results are ambiguous regardless of their order", () => {
  const run = data("public/benchmarks/latest.json");
  const measurements = run.results.filter((row) => row.name.includes("MP4 metadata edit"));
  assert.equal(measurements.length, 3);
  for (const row of measurements) {
    const conflict = { ...row, value: row.value + 1 };
    assert.equal(metadataEdit({ ...run, results: [conflict, ...run.results] }), null);
    assert.equal(metadataEdit({ ...run, results: [...run.results, conflict] }), null);
  }
});

test("the checkout comparison keeps three matching measurements in order", () => {
  const run = data("public/benchmarks/latest.json");
  const expected = run.results.filter((row) => row.name.startsWith("checkout 200 files"));
  assert.equal(expected.length, 3);
  const measured = checkoutTimings({ ...run, results: [...expected].reverse() });
  assert.ok(measured);
  assert.equal(measured.commit, run.meta.git_sha);
  assert.deepEqual(
    measured.rows.map(({ ms }) => ms),
    expected.map(({ value }) => value),
  );
  assert.equal(checkoutTimings({ ...run, results: expected.slice(1) }), null);
  assert.equal(checkoutTimings({ ...run, results: [...expected, expected[0]] }), null);
});

test("the checkout chart never mixes runs, input sizes or units", () => {
  const run = data("public/benchmarks/latest.json");
  const item = run.results.find((entry) => entry.name === "checkout 200 files (1-file sparse)");
  const replace = (patch) =>
    checkoutTimings({ ...run, results: run.results.map((row) => (row === item ? { ...row, ...patch } : row)) });
  assert.equal(replace({ value: 0 }).rows[1].ms, 0);
  for (const change of [
    { git_sha: "other" }, { timestamp: "unrelated" }, { suite: "different" },
    { unit: "bytes" }, { iterations: 1 }, { bytes_per_iter: 200 * 65536 },
    { value: -1 }, { value: NaN }, { value: Infinity },
  ]) assert.equal(replace(change), null);
  assert.equal(checkoutTimings({ ...run, meta: { ...run.meta, cpu: "" } }), null);
});

test("homepage keeps negative results, flags disputes and gives proposals no result", () => {
  const entry = {
    version: 2,
    report: {
      id: "study",
      status: "completed",
      condition: "suffix",
      milestones: [{ kind: "contradiction" }],
      result: { verdict: "rejected", mean_delta: "-1/10" },
    },
  };
  const digest = researchDigest([
    entry,
    { version: 1, report: { id: "proposal", status: "proposed", question: "What next?" } },
    { version: 3, report: { id: "old", status: "withdrawn" } },
  ]);
  assert.equal(digest.length, 2);
  assert.equal(digest[0].version, 2);
  assert.equal(digest[0].verdict, "rejected");
  assert.equal(digest[0].disputed, true);
  assert.equal(digest[0].difference, "-1/10");
  assert.equal(digest[1].question, "What next?");
  assert.ok(!("difference" in digest[1]));
});
