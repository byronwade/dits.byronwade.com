import assert from "node:assert/strict";
import test from "node:test";
import { checkCoverage, checkSafety } from "../harness/audit.mjs";
import { assertSamePlan, distinct, wholeNumber } from "../harness/identity.mjs";
import { cellKey } from "../harness/runner.mjs";
import { TRIES } from "../harness/safety.mjs";
import { joinSafety } from "../harness/summarize.mjs";

test("resume accepts new timestamps but pins the exact machine, corpus, versions, seed and limits", () => {
  const plan = {
    machine: { cpu: "a", memory_limit: "1024" }, scenarios: [{ id: "one", sha256: "old" }],
    tools: [{ id: "a", version: "1", reference: undefined }], seed: 42, rounds: 3,
    tries: 10, commit: "source", harness_sha256: "h", started_at: "then",
  };
  const saved = JSON.parse(JSON.stringify(plan));
  assert.doesNotThrow(() => assertSamePlan(saved, { ...plan, started_at: "now" }));
  for (const field of ["machine", "scenarios", "tools", "seed", "rounds", "tries", "commit", "harness_sha256"]) {
    assert.throws(() => assertSamePlan(saved, { ...plan, [field]: "other" }), new RegExp(field));
  }
});

test("a duplicate, empty selection or invalid count cannot pad a comparison", () => {
  assert.throws(() => distinct(["a", "a"], "tool"), /duplicate/);
  assert.throws(() => distinct([], "test"), /empty/);
  assert.equal(wholeNumber(0, "seed", 0), 0);
  for (const n of [0, -1, Infinity, NaN, 1.2]) assert.throws(() => wholeNumber(n, "tries"), /tries/);
});

test("measurement coverage checks identities, duplicate rows and the underlying measurements", () => {
  const part = (tool) => {
    const item = { round: 1, scenario: "code", tool, attempt: 1 };
    const cell = cellKey(item);
    return [{ ...item, op: "save", state: "failed", cell }, { ...item, op: "cell", cell }];
  };
  const left = part("left");
  const right = part("right");
  const keys = [left[0].cell, right[0].cell];
  assert.doesNotThrow(() => checkCoverage([...left, ...right], keys));
  assert.throws(() => checkCoverage([...left, ...left], keys), /duplicate/);
  assert.throws(() => checkCoverage([...left, right[1]], keys), /missing raw/);
  assert.throws(() => checkCoverage([...left, ...right, part("extra")[0]], keys), /unfinished/);
});

test("safety results cannot hide failed setup, changed versions, repeated tools or missing cases", () => {
  const versions = [{ id: "a", version: "1" }];
  const info = { seed: 1, commit: "x", harness_sha256: "h", tools: [...versions, { id: "b", group: "delta" }] };
  const after = Math.ceil(TRIES / 2);
  const damage = { tries: TRIES, cases: Array(TRIES).fill({}) };
  const power = { tries: { during: TRIES, after }, cases: Array(TRIES + after).fill({}) };
  const part = { ...info, versions, tries: TRIES, tools: { a: { damage, power } } };
  assert.doesNotThrow(() => checkSafety(part, info));
  assert.throws(() => joinSafety([part, part]), /duplicate/);
  assert.throws(() => checkSafety({ ...part, seed: 2 }, info), /mismatched/);
  assert.throws(() => checkSafety({ ...part, versions: [{ id: "a", version: "2" }] }, info), /mismatched/);
  assert.throws(() => checkSafety({ ...part, tools: {} }, info), /missing/);
  assert.throws(() => checkSafety({ ...part, tools: { a: { damage: { error: "failure" }, power } } }, info), /damage/);
  assert.throws(() => checkSafety({ ...part, tools: { a: { damage, power: { ...power, cases: [] } } } }, info), /power/);
});
