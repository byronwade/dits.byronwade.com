// Offline, independent audit of the recorded study. No Python imports or provider calls.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url));
const sha = data => createHash("sha256").update(data).digest("hex");
const photo = read("../benchmarks/comparative/media/photo.png");
const protocol = JSON.parse(read("protocol.json"));
assert.deepEqual(protocol.seeds, [0x12345678,1,2,3,4,5,6,7]);
const golden = [...read("../packages/dits-core/tests/golden.rs").toString()
  .matchAll(/(\d+),\s+(\d+),\s+"([a-f0-9]{64})"/g)]
  .map(([, off, size, hash]) => [Number(off), Number(size), hash]);
assert.equal(golden.length, 4);

function generated(seed) {
  const bytes = Buffer.alloc(300000);
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  return bytes;
}

function compareRatio(record, numerator, denominator) {
  assert.match(record, /^-?\d+(\/[1-9]\d*)?$/);
  const [a, b = "1"] = record.split("/");
  assert.equal(BigInt(a)*BigInt(denominator), BigInt(b)*BigInt(numerator));
}

function reused(original, edit, oldCuts, newCuts) {
  function split(data, cuts) {
    let position = 0;
    const bytes = cuts.map(([pos, size]) => {
      assert.equal(pos, position);
      assert.ok(Number.isSafeInteger(size) && size > 0 && size <= 262144);
      position += size;
      return data.subarray(pos, position);
    });
    assert.equal(position, data.length);
    return bytes;
  }
  const before = split(original, oldCuts);
  return split(edit, newCuts).reduce((n, part) =>
    before.some(old => old.equals(part)) ? n + part.length : n, 0);
}

function fixed(data) {
  const cuts = [];
  for (let i = 0; i < data.length; i += 65536) {
    cuts.push([i, Math.min(data.length-i, 65536)]);
  }
  return cuts;
}

function verify(file, location) {
  const {manifest, sha256} = JSON.parse(read("evidence/"+file+".json"));
  // The committed ASCII artifact has recursively sorted keys.
  assert.equal(sha(JSON.stringify(manifest)), sha256);
  assert.equal(manifest.plan.location, location);
  assert.deepEqual(manifest.plan.protocol, protocol);
  assert.equal(manifest.checkpoints.length, 11);
  const differences = [];
  const observations = [];
  for (const [i, point] of manifest.checkpoints.slice(1,10).entries()) {
    const source = i === 8 ? photo : generated(protocol.seeds[i]);
    const where = {prefix: 0, middle: source.length >>> 1, suffix: source.length}[location];
    const edit = Buffer.concat([source.subarray(0,where),Buffer.of(255),source.subarray(where)]);
    const {raw, metrics} = point;
    assert.equal(raw.index, i);
    assert.deepEqual(raw.sha256, [sha(source), sha(edit)]);
    if (i === 0) assert.deepEqual(raw.original.memory, golden);
    for (const trace of [raw.original, raw.edited]) assert.deepEqual(trace.memory, trace.stream);
    const cdc = reused(source, edit, raw.original.memory, raw.edited.memory);
    const control = reused(source, edit, fixed(source), fixed(edit));
    assert.equal(metrics.cdc_bytes, cdc);
    assert.equal(metrics.fixed_bytes, control);
    assert.equal(metrics.edited_bytes, edit.length);
    compareRatio(metrics.delta, cdc-control, edit.length);
    if (location === "suffix") {
      // For these particular traces only, the last original chunk is the sole loss.
      assert.equal(control, Math.trunc(source.length / 65536)*65536);
      assert.equal(cdc, source.length - raw.original.memory.at(-1)[1]);
    }
    differences.push(cdc-control);
    observations.push([raw.sha256,raw.original,raw.edited,metrics]);
  }
  const result = manifest.checkpoints.at(-1).finding;
  compareRatio(result.photo_delta, differences.pop(), photo.length+1);
  const total = differences.reduce((a,b)=>a+b,0);
  compareRatio(result.mean_delta, total, 8*300001);
  const reduced = differences.map(d=>total-d);
  compareRatio(result.leave_one_out_range[0], Math.min(...reduced), 7*300001);
  compareRatio(result.leave_one_out_range[1], Math.max(...reduced), 7*300001);
  const verdict = reduced.every(x=>x>0) ? "accepted" :
    reduced.every(x=>x<=0) ? "rejected" : "inconclusive";
  assert.equal(result.verdict, verdict);
  console.log(file, location, verdict);
  return observations;
}

const original = verify("insertion-1", "prefix");
verify("insertion-2", "middle");
verify("insertion-3", "suffix");
assert.deepEqual(verify("replay-1", "prefix"), original);
console.log("Panel, fixture, suffix identity and replay verified.");
