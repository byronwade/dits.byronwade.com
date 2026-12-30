import assert from "node:assert/strict";
import test from "node:test";
import { changedParts } from "../corpus/changed.mjs";
import { geomean, median, quantile, ratioToBest, seededRandom, shuffled, summarize } from "../harness/stats.mjs";

test("median and quantile ignore missing values, never real ones", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([null, 5, undefined, NaN]), 5);
  assert.equal(median([]), null);
  assert.equal(quantile([0, 10], 0.1), 1);
  assert.deepEqual(summarize([5, 1, 100]), { n: 3, median: 5, min: 1, max: 100, q1: 3, q3: 52.5 });
});

test("ratios average the same way in both directions", () => {
  assert.ok(Math.abs(geomean([2, 0.5]) - 1) < 1e-12);
  assert.equal(geomean([1, 0]), null);
});

test("differences nobody can feel do not make a loser", () => {
  assert.ok(ratioToBest(9, 4, 50) < 1.1);
  assert.equal(ratioToBest(4, 4, 50), 1);
  assert.equal(ratioToBest(200, 100), 2);
  assert.equal(ratioToBest(-1, 1), null);
});

test("the run order can be repeated from its seed", () => {
  const order = (seed) => shuffled([1, 2, 3, 4, 5, 6, 7, 8], seededRandom(seed));
  assert.deepEqual(order(5), order(5));
  assert.notDeepEqual(order(5), order(6));
  assert.deepEqual(order(5).toSorted(), [1, 2, 3, 4, 5, 6, 7, 8]);
});

const noise = (bytes, seed) => {
  const random = seededRandom(seed);
  return Buffer.from(Array.from({ length: bytes }, () => Math.floor(random() * 256)));
};

test("inserted bytes are the only new bytes", () => {
  const before = noise(200_000, 1);
  const added = noise(5_000, 2);
  const after = Buffer.concat([before.subarray(0, 70_001), added, before.subarray(70_001)]);
  const { new_bytes, strip, bytes } = changedParts(before, after, 100);
  assert.equal(bytes, 205_000);
  assert.ok(new_bytes >= 4_990 && new_bytes <= 5_130, String(new_bytes));
  assert.equal(strip.length, 100);
  // Each of the 100 columns stands for 2,050 bytes, so the new part starts inside column 34 and fills 35.
  assert.ok(strip[34] > 0.8 && strip[35] > 0.95 && strip[10] === 0 && strip[90] === 0, String(strip.slice(33, 38)));
});

test("moved, removed and unrelated content", () => {
  const before = noise(100_000, 3);
  const swapped = Buffer.concat([before.subarray(50_000), before.subarray(0, 50_000)]);
  assert.ok(changedParts(before, swapped).new_bytes < 200);
  assert.equal(changedParts(before, before.subarray(30_000)).new_bytes, 0);
  assert.equal(changedParts(before, noise(100_000, 4)).new_bytes, 100_000);
  assert.equal(changedParts(Buffer.alloc(0), noise(1_000, 5)).new_bytes, 1_000);
  assert.equal(changedParts(before, Buffer.alloc(0)).new_bytes, 0);
});
