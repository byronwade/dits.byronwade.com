import { test } from "node:test";
import assert from "node:assert/strict";
import { METRIC_KEYS } from "../schema.mjs";
import { sh } from "../runners/contract.mjs";
import { repositoryGrowth } from "../runners/ditsGeneric.mjs";

const fake = {
  tool: "dits-facr", tier: "dits", available: () => true,
  async run() {
    return { stored_bytes: 5, wire_bytes: null, wall_ms: 1, peak_rss_bytes: 10, restore_ms: null, dedup_pct: 98.3 };
  },
};

test("runner output has every metric key", async () => {
  const out = await fake.run();
  for (const k of METRIC_KEYS) assert.ok(k in out, `missing ${k}`);
});

test("command helper rejects a failed benchmark command", () => {
  assert.throws(
    () => sh(process.execPath, ["-e", "process.exit(7)"]),
    /-> 7/,
  );
});

test("shrinking the Dits index cannot erase committed bytes", () => {
  const before = { repository_bytes: 14555890, index_bytes: 111809 };
  const after = { repository_bytes: 14450242, index_bytes: 1614 };
  const measured = repositoryGrowth(before, after);
  assert.deepEqual(measured.store_sizes, { before, after });
  assert.equal(after.repository_bytes - before.repository_bytes, -105648);
  assert.equal(measured.stored_bytes, 4547);
});

test("index growth is charged and unrelated storage loss fails closed", () => {
  const original = { repository_bytes: 1000, index_bytes: 100 };
  assert.equal(repositoryGrowth(original, { repository_bytes: 1350, index_bytes: 150 }).stored_bytes, 350);
  assert.equal(repositoryGrowth(original, { repository_bytes: 1000, index_bytes: 100 }).stored_bytes, 0);
  for (const invalid of [
    { repository_bytes: 950, index_bytes: 100 },
    { repository_bytes: 1050, index_bytes: 200 },
    { repository_bytes: 1300, index_bytes: -1 },
    { repository_bytes: 1300, index_bytes: 1301 },
    { repository_bytes: 1300 },
  ]) {
    assert.throws(() => repositoryGrowth(original, invalid));
  }
});
