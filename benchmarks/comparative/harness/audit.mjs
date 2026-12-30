// Only a complete, reproducible capture can replace the public results.
// Validate identities as well as totals: repeating the same test is not coverage.
import { isDeepStrictEqual } from "node:util";
import { ALL } from "../corpus/scenarios.mjs";
import { fingerprint, sha256 } from "./files.mjs";
import { cellKey, planRun, ROUNDS } from "./runner.mjs";
import { TRIES } from "./safety.mjs";
import { TOOLS } from "./tools/index.mjs";
import path from "node:path";

const ids = (items) => items.map((item) => item.id);
const check = (ok, reason) => {
  if (!ok) throw new Error(`cannot publish comparison: ${reason}`);
};
const sameSet = (got, expected) => isDeepStrictEqual([...got].sort(), [...expected].sort());

export function checkCoverage(rows, keys) {
  const done = rows.filter((row) => ["cell", "given-up"].includes(row.op) && row.attempt === 1);
  check(done.every((row) => row.cell === cellKey(row)) && sameSet(done.map(cellKey), keys), "unexpected, duplicate or missing measurement");
  const complete = new Set(rows.filter((row) => row.op === "cell").map((row) => row.cell));
  const saved = new Set(rows.filter((row) => row.op === "save" || row.op === "crash").map((row) => row.cell));
  check([...complete].every((id) => saved.has(id)), "missing raw measurements");
  check(!rows.some((row) => !["given-up", "repeats"].includes(row.op) && !complete.has(row.cell)), "unfinished raw measurement");
}

export function checkSafety(safety, info) {
  const active = info.tools.filter((t) => t.group !== "delta");
  check(safety?.tries === TRIES && safety.seed === info.seed && safety.commit === info.commit &&
    safety.harness_sha256 === info.harness_sha256 && isDeepStrictEqual(safety.versions, active), "mismatched safety run");
  check(sameSet(Object.keys(safety.tools), ids(active)), "unexpected or missing safety tests");
  for (const [id, { damage, power }] of Object.entries(safety.tools)) {
    check(!damage?.error && damage?.tries === TRIES && damage.cases?.length === TRIES, "incomplete damage test for " + id);
    check(!power?.error && power?.tries?.during === TRIES && power.tries.after === Math.ceil(TRIES / 2) &&
      power.cases?.length === TRIES + Math.ceil(TRIES / 2), "incomplete power test for " + id);
  }
}

export function audit({ info, rows, safety, summary }) {
  const { run } = summary;
  check(run.status === "complete" && run.done === run.planned && run.missing === 0, "incomplete timed run");
  check(/^[0-9a-f]{40}$/.test(info.commit) && info.commit === run.commit, "missing source revision");
  check(info.harness_sha256 === fingerprint() && run.summary_sha256 === info.harness_sha256 &&
    info.protocol_sha256 === sha256(path.resolve(import.meta.dirname, "../PROTOCOL.md")), "measurement rules or code changed");
  const scenarios = ALL.filter((s) => s.id !== "safety").map(({ id, growth, sweep }) =>
    (growth || sweep) ? { id, rounds: 1, skip: ["delta"] } : { id });
  check(isDeepStrictEqual(ids(info.tools), ids(TOOLS)) && isDeepStrictEqual(ids(info.scenarios), ids(scenarios)) &&
    info.rounds === ROUNDS, "trial configuration or missing tools");
  const keys = planRun({ tools: TOOLS, scenarios, rounds: ROUNDS, seed: info.seed }).flat().map(cellKey);
  check(keys.length === run.planned, "wrong number of measurements");
  checkCoverage(rows, keys);
  checkSafety(safety, info);
}
