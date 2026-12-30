// Offline acceptance for a finished comparison. Do not trust a dashboard
// merely because its summary says that the run is complete.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { audit } from "../harness/audit.mjs";
import { joinSafety, summarizeRun } from "../harness/summarize.mjs";

const root = path.resolve(import.meta.dirname, "..");
const web = path.resolve(root, "../../apps/web/public/benchmarks/comparative");
const archives = path.join(root, "results");
const read = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
const unpack = (dir, name) =>
  gunzipSync(fs.readFileSync(path.join(dir, name)), { maxOutputLength: 512 * 2 ** 20 }).toString("utf8");

const published = read(root, "latest.json");
const { run, generated_at } = published;
const matches = [];
for (const entry of fs.readdirSync(archives, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const dir = path.join(archives, entry.name);
  const info = JSON.parse(unpack(dir, "run.json.gz"));
  if (info.commit === run.commit && info.started_at === run.started_at) matches.push({ dir, info });
}
assert.equal(matches.length, 1, "expected one raw archive for this source and start time");
const [{ dir, info }] = matches;
const rows = unpack(dir, "samples.jsonl.gz").split("\n").filter(Boolean).map((line) => JSON.parse(line));
const safety = joinSafety(fs.readdirSync(dir).filter((file) => /^safety-\d+\.json\.gz$/.test(file)).sort()
  .map((name) => JSON.parse(unpack(dir, name))));
assert.deepEqual(read(web, "latest.json"), published, "website report differs from the archived comparison");
assert.deepEqual(read(web, "status.json"), { generated_at, status: run.status, done: run.done, planned: run.planned });
audit({ info, rows, safety, summary: published });
assert.ok(info.finished_at && Date.parse(info.finished_at) <= Date.parse(generated_at), "missing or inconsistent capture time");
const reproduced = summarizeRun({ info, rows, safety, now: new Date(generated_at) });
assert.deepEqual(JSON.parse(JSON.stringify(reproduced)), published, "the recorded commands do not reproduce the report");
console.log("Verified", run.done, "planned measurements and", Object.keys(safety.tools).length, "safety reports from", path.relative(root, dir));
