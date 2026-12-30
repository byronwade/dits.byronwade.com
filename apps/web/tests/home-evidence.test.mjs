import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mediaEdits, metadataEdit, researchDigest } from "../src/lib/home-evidence.ts";

const data = (name) => JSON.parse(readFileSync(new URL("../" + name, import.meta.url), "utf8"));

test("the MP4 example includes real zeros and fails closed on incomplete or mismatched measurements", () => {
  const run = data("public/benchmarks/latest.json");
  const measured = metadataEdit(run);
  assert.ok(measured);
  assert.equal(measured.commit, run.meta.git_sha);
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

test("media comparisons keep the extra bytes behind rounded percentages, including storage overhead", () => {
  const run = data("public/benchmarks/comparative/ci-latest.json");
  const expected = run.records.filter((row) => row.available && row.tool === "dits-generic");
  const edits = mediaEdits(run);
  assert.ok(edits.length > 0);
  assert.deepEqual(
    edits.map(({ added }) => added),
    expected.map((row) => row.metrics.stored_bytes),
  );
  assert.deepEqual(mediaEdits({ ...run, meta: { ...run.meta, machine: "" } }), []);
  const row = expected[0];
  const single = (record) => mediaEdits({ ...run, records: [record] });
  const rounded = { ...row, metrics: { dedup_pct: 100, stored_bytes: 27 } };
  assert.equal(single(rounded)[0].added, 27);
  assert.equal(single({ ...rounded, tool: "dits-facr" }).length, 0);
  assert.equal(single({ ...rounded, available: false }).length, 0);
  assert.equal(single({ ...rounded, git_sha: "different" }).length, 0);
  const overhead = single({ ...row, metrics: { dedup_pct: 0, stored_bytes: row.dataset.bytes + 1 } });
  assert.ok(overhead[0].change > 0);
});

test("the storage chart compares the added bytes with one full copy including overhead", () => {
  const run = data("public/benchmarks/comparative/ci-latest.json");
  const row = run.records.find((r) => r.tool === "dits-generic" && r.available);
  const edit = (size, stored, rounded) =>
    mediaEdits({
      ...run,
      records: [
        {
          ...row,
          dataset: { ...row.dataset, bytes: size },
          metrics: { ...row.metrics, stored_bytes: stored, dedup_pct: rounded },
        },
      ],
    })[0];
  assert.equal(edit(14306502, 4596, 100).changeLabel, "99.97% less");
  assert.equal(edit(35978734, 36260756, 0).changeLabel, "0.78% more");
  assert.equal(edit(15106582, 15229867, 0).changeLabel, "0.82% more");
  assert.equal(edit(500, 500, 0).changeLabel, "Same size");
  assert.equal(edit(500, 0, 100).changeLabel, "100% less");
  assert.equal(edit(1000000, 1, 100).changeLabel, ">99.99% less");
  assert.equal(edit(1000000, 999999, 0).changeLabel, "<0.01% less");
  assert.equal(edit(1000000, 1000001, 0).changeLabel, "<0.01% more");
  assert.equal(edit(0, 1, 0), undefined);
  assert.equal(edit(500, -1, 0), undefined);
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
