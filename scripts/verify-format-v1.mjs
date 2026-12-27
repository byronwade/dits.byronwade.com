#!/usr/bin/env node
/**
 * Standalone Level 0 Format v1 verifier for Dits (Issue #35 / ADR 0017).
 *
 * Zero dependencies, never invokes the `dits` binary or Cargo. Implements:
 * - BLAKE3 (standard specification, arbitrary input length)
 * - DITSOBJ1 binary envelope framing, required-flag and per-kind size bounds
 * - Commit v2 framed identity ("dits-commit-v2\0") and legacy commit bridge
 * - Canonical manifest JSON duplicate-key, path-traversal, and key==path checks
 * - Repository `[format]` config version & required-feature validation
 *
 * Usage:
 *   node scripts/verify-format-v1.mjs
 *   node scripts/verify-format-v1.mjs --write-report
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VECTORS_PATH = path.join(ROOT, "tests/conformance/v1/vectors.json");

// ---- Pure-JS BLAKE3 (unkeyed hash mode, exact spec constants) ----
const IV = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);
const MSG_PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
const CHUNK_START = 1, CHUNK_END = 2, PARENT = 4, ROOT_FLAG = 8;

const rotR = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

function g(s, a, b, c, d, mx, my) {
  s[a] = (s[a] + s[b] + mx) >>> 0;
  s[d] = rotR(s[d] ^ s[a], 16);
  s[c] = (s[c] + s[d]) >>> 0;
  s[b] = rotR(s[b] ^ s[c], 12);
  s[a] = (s[a] + s[b] + my) >>> 0;
  s[d] = rotR(s[d] ^ s[a], 8);
  s[c] = (s[c] + s[d]) >>> 0;
  s[b] = rotR(s[b] ^ s[c], 7);
}

function round(s, m) {
  g(s, 0, 4, 8, 12, m[0], m[1]);
  g(s, 1, 5, 9, 13, m[2], m[3]);
  g(s, 2, 6, 10, 14, m[4], m[5]);
  g(s, 3, 7, 11, 15, m[6], m[7]);
  g(s, 0, 5, 10, 15, m[8], m[9]);
  g(s, 1, 6, 11, 12, m[10], m[11]);
  g(s, 2, 7, 8, 13, m[12], m[13]);
  g(s, 3, 4, 9, 14, m[14], m[15]);
}

function compress(cv, block, counter, blockLen, flags) {
  const m = new Uint32Array(16);
  const view = new DataView(block.buffer, block.byteOffset, 64);
  for (let i = 0; i < 16; i++) m[i] = view.getUint32(i * 4, true);
  const s = new Uint32Array(16);
  for (let i = 0; i < 8; i++) s[i] = cv[i];
  s[8] = IV[0]; s[9] = IV[1]; s[10] = IV[2]; s[11] = IV[3];
  s[12] = counter & 0xffffffff;
  s[13] = Math.floor(counter / 0x100000000) & 0xffffffff;
  s[14] = blockLen >>> 0;
  s[15] = flags >>> 0;
  for (let r = 0; r < 7; r++) {
    round(s, m);
    if (r < 6) {
      const next = new Uint32Array(16);
      for (let i = 0; i < 16; i++) next[i] = m[MSG_PERM[i]];
      m.set(next);
    }
  }
  for (let i = 0; i < 8; i++) {
    s[i] ^= s[i + 8];
    s[i + 8] ^= cv[i];
  }
  return s;
}

function chainingValue(out) {
  return new Uint32Array([out[0], out[1], out[2], out[3], out[4], out[5], out[6], out[7]]);
}

function wordsToBytes(words) {
  const out = new Uint8Array(32);
  const view = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) view.setUint32(i * 4, words[i], true);
  return out;
}

function parentBlock(left, right) {
  const block = new Uint8Array(64);
  const view = new DataView(block.buffer);
  for (let i = 0; i < 8; i++) {
    view.setUint32(i * 4, left[i], true);
    view.setUint32((i + 8) * 4, right[i], true);
  }
  return block;
}

export function blake3Hex(inputBytes) {
  const bytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
  const cvStack = [];
  let chunkIndex = 0;
  let offset = 0;
  let lastOutput = null;

  const totalChunks = Math.max(1, Math.ceil(bytes.length / 1024));
  while (chunkIndex < totalChunks) {
    const chunkEnd = Math.min(bytes.length, offset + 1024);
    let cv = IV.slice();
    let blocksCompressed = 0;
    if (chunkEnd === offset) {
      const block = new Uint8Array(64);
      lastOutput = { cv, block, counter: chunkIndex, blockLen: 0, flags: CHUNK_START | CHUNK_END };
      offset = chunkEnd;
    } else {
      while (offset < chunkEnd) {
        const take = Math.min(64, chunkEnd - offset);
        const block = new Uint8Array(64);
        block.set(bytes.subarray(offset, offset + take));
        let flags = 0;
        if (blocksCompressed === 0) flags |= CHUNK_START;
        if (offset + take === chunkEnd) flags |= CHUNK_END;
        if (offset + take < chunkEnd) {
          cv = chainingValue(compress(cv, block, chunkIndex, take, flags));
        } else {
          lastOutput = { cv, block, counter: chunkIndex, blockLen: take, flags };
        }
        offset += take;
        blocksCompressed++;
      }
    }
    chunkIndex++;
    if (chunkIndex < totalChunks) {
      let newCv = chainingValue(
        compress(lastOutput.cv, lastOutput.block, lastOutput.counter, lastOutput.blockLen, lastOutput.flags),
      );
      let t = chunkIndex;
      while ((t & 1) === 0) {
        newCv = chainingValue(compress(IV, parentBlock(cvStack.pop(), newCv), 0, 64, PARENT));
        t >>= 1;
      }
      cvStack.push(newCv);
    }
  }

  let out = lastOutput;
  while (cvStack.length > 0) {
    const right = chainingValue(compress(out.cv, out.block, out.counter, out.blockLen, out.flags));
    const left = cvStack.pop();
    out = { cv: IV, block: parentBlock(left, right), counter: 0, blockLen: 64, flags: PARENT };
  }
  const finalWords = compress(out.cv, out.block, out.counter, out.blockLen, out.flags | ROOT_FLAG);
  return Buffer.from(wordsToBytes(finalWords)).toString("hex");
}

// ---- DITSOBJ1 Envelope parser & validator ----
const MAGIC = Buffer.from("DITSOBJ1", "ascii");
const DOMAIN = Buffer.from("dits-object-v1\0", "ascii");
const KIND_LIMITS = {
  1: 16 * 1024 * 1024,
  2: 64 * 1024 * 1024,
  3: 256 * 1024 * 1024,
  4: 4 * 1024 * 1024,
  5: 256 * 1024 * 1024,
  6: 64 * 1024 * 1024,
};
const VALID_ENCODINGS = new Set([0, 1, 2]);

function verifyEnvelope(bytes, expectedId) {
  if (bytes.length < 20) return { ok: false, error: "truncated" };
  if (!bytes.subarray(0, 8).equals(MAGIC)) return { ok: false, error: "bad_magic" };
  const kind = bytes[8];
  const encoding = bytes[9];
  const flags = bytes.readUInt16BE(10);
  const payloadLen = bytes.readBigUInt64BE(12);
  if (!(kind in KIND_LIMITS)) return { ok: false, error: "unknown_kind" };
  if (!VALID_ENCODINGS.has(encoding)) return { ok: false, error: "unknown_encoding" };
  if ((flags & 0xff00) !== 0) return { ok: false, error: "unsupported_required_flags" };
  if (payloadLen > BigInt(KIND_LIMITS[kind])) return { ok: false, error: "payload_too_large" };
  const expectedTotal = 20n + payloadLen;
  if (BigInt(bytes.length) < expectedTotal) return { ok: false, error: "truncated" };
  if (BigInt(bytes.length) > expectedTotal) return { ok: false, error: "trailing_bytes" };
  const idInput = Buffer.concat([DOMAIN, bytes.subarray(8)]);
  const id = blake3Hex(idInput);
  if (expectedId && id !== expectedId) return { ok: false, error: "digest_mismatch" };
  return { ok: true, id, kind, encoding, flags, payload: bytes.subarray(20) };
}

// ---- Commit v2 framed identity & legacy bridge ----
function framed(parts, str) {
  const b = Buffer.from(str, "utf8");
  const len = Buffer.alloc(8);
  len.writeBigUInt64BE(BigInt(b.length));
  parts.push(len, b);
}

function computeCommitV2(c) {
  const parts = [Buffer.from("dits-commit-v2\0", "ascii")];
  if (c.parent) {
    parts.push(Buffer.from([1]), Buffer.from(c.parent, "hex"));
  } else {
    parts.push(Buffer.from([0]));
  }
  const count = Buffer.alloc(8);
  count.writeBigUInt64BE(BigInt(c.parents.length));
  parts.push(count);
  for (const p of c.parents) parts.push(Buffer.from(p, "hex"));
  parts.push(Buffer.from(c.manifest, "hex"));
  framed(parts, c.message);
  framed(parts, c.author.name);
  framed(parts, c.author.email);
  framed(parts, c.committer.name);
  framed(parts, c.committer.email);
  framed(parts, c.timestamp);
  return blake3Hex(Buffer.concat(parts));
}

function computeCommitLegacy(c) {
  const parts = [];
  if (c.parent) parts.push(Buffer.from(c.parent, "hex"));
  for (const p of c.parents) parts.push(Buffer.from(p, "hex"));
  parts.push(Buffer.from(c.manifest, "hex"));
  parts.push(Buffer.from(c.message, "utf8"));
  parts.push(Buffer.from(c.author.name, "utf8"));
  parts.push(Buffer.from(c.author.email, "utf8"));
  parts.push(Buffer.from(c.timestamp, "utf8"));
  return blake3Hex(Buffer.concat(parts));
}

function verifyCommit(c) {
  if (computeCommitV2(c) === c.hash) return { ok: true, scheme: "v2" };
  const samePerson =
    c.author.name === c.committer.name && c.author.email === c.committer.email;
  if (samePerson && computeCommitLegacy(c) === c.hash) {
    return { ok: true, scheme: "legacy-bridge" };
  }
  return { ok: false, error: "commit_hash_mismatch" };
}

// ---- Strict duplicate-key JSON checker & manifest path confinement ----
function checkNoDuplicateKeys(json) {
  let i = 0;
  const ws = () => { while (i < json.length && /\s/.test(json[i])) i++; };
  const parseStr = () => {
    assert.equal(json[i], '"');
    const start = i++;
    while (i < json.length) {
      if (json[i] === "\\") { i += 2; continue; }
      if (json[i] === '"') { i++; return JSON.parse(json.slice(start, i)); }
      i++;
    }
    throw new Error("unterminated_string");
  };
  const parseVal = () => {
    ws();
    if (json[i] === "{") {
      i++;
      const seen = new Set();
      ws();
      if (json[i] === "}") { i++; return; }
      while (true) {
        ws();
        const key = parseStr();
        if (seen.has(key)) throw new Error("duplicate_key");
        seen.add(key);
        ws();
        assert.equal(json[i], ":"); i++;
        parseVal();
        ws();
        if (json[i] === "}") { i++; return; }
        assert.equal(json[i], ","); i++;
      }
    } else if (json[i] === "[") {
      i++;
      ws();
      if (json[i] === "]") { i++; return; }
      while (true) {
        parseVal();
        ws();
        if (json[i] === "]") { i++; return; }
        assert.equal(json[i], ","); i++;
      }
    } else if (json[i] === '"') {
      parseStr();
    } else {
      while (i < json.length && !",}] \t\r\n".includes(json[i])) i++;
    }
  };
  parseVal();
  JSON.parse(json);
}

function validateRepoPath(p) {
  if (!p || p.startsWith("/") || p.includes("\\") || p.includes("\0")) return false;
  if (/^[a-zA-Z]:/.test(p)) return false;
  const segs = p.split("/");
  return segs.every((s) => s.length > 0 && s !== "." && s !== ".." && s !== ".dits");
}

function verifyManifestJson(text) {
  try {
    checkNoDuplicateKeys(text);
  } catch (e) {
    if (e.message === "duplicate_key") return { ok: false, error: "duplicate_key" };
    return { ok: false, error: "invalid_json" };
  }
  const obj = JSON.parse(text);
  if (!obj || typeof obj.entries !== "object" || Array.isArray(obj.entries)) {
    return { ok: false, error: "invalid_manifest" };
  }
  for (const [k, v] of Object.entries(obj.entries)) {
    if (!validateRepoPath(k)) return { ok: false, error: "invalid_path" };
    if (v?.path !== k) return { ok: false, error: "key_path_mismatch" };
  }
  return { ok: true, id: blake3Hex(Buffer.from(text, "utf8")) };
}

function verifyFormatConfig(cfg) {
  if (cfg.version !== 1) return { ok: false, error: "unsupported_format_version" };
  for (const f of cfg.required_features ?? []) {
    return { ok: false, error: "unsupported_required_feature" };
  }
  return { ok: true };
}

// ---- Execute all conformance vectors ----
const vectors = JSON.parse(readFileSync(VECTORS_PATH, "utf8"));
const results = [];

// Self-check BLAKE3 against known empty & multi-chunk test values.
assert.equal(
  blake3Hex(new Uint8Array(0)),
  "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
);
assert.equal(
  blake3Hex(Buffer.from("abc")),
  "6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85",
);
assert.equal(
  blake3Hex(new Uint8Array(2049).map((_, i) => i % 251)),
  vectors.blake3_multichunk_2049,
);

for (const v of vectors.envelopes) {
  const bytes = Buffer.from(v.hex, "hex");
  const actual = verifyEnvelope(bytes, v.expect_valid ? v.expected_id : v.expected_id);
  if (v.expect_valid) {
    assert.equal(actual.ok, true, `${v.id}: expected valid, got ${actual.error}`);
    assert.equal(actual.id, v.expected_id, `${v.id}: id mismatch`);
  } else {
    assert.equal(actual.ok, false, `${v.id}: expected rejection ${v.expected_error}`);
    assert.equal(actual.error, v.expected_error, `${v.id}: wrong error class`);
  }
  results.push({ id: v.id, group: "envelope", passed: true, expected: v.expect_valid ? "accept" : v.expected_error });
}

for (const v of vectors.commits) {
  const actual = verifyCommit(v.commit);
  if (v.expect_valid) {
    assert.equal(actual.ok, true, `${v.id}: expected valid commit`);
    assert.equal(actual.scheme, v.expected_scheme, `${v.id}: scheme mismatch`);
  } else {
    assert.equal(actual.ok, false, `${v.id}: expected rejected commit`);
    assert.equal(actual.error, v.expected_error, `${v.id}: wrong error class`);
  }
  results.push({ id: v.id, group: "commit", passed: true, expected: v.expect_valid ? v.expected_scheme : v.expected_error });
}

for (const v of vectors.manifests) {
  const actual = verifyManifestJson(v.json);
  if (v.expect_valid) {
    assert.equal(actual.ok, true, `${v.id}: expected valid manifest, got ${actual.error}`);
    if (v.expected_id) assert.equal(actual.id, v.expected_id, `${v.id}: digest mismatch`);
  } else {
    assert.equal(actual.ok, false, `${v.id}: expected rejection ${v.expected_error}`);
    assert.equal(actual.error, v.expected_error, `${v.id}: wrong error class`);
  }
  results.push({ id: v.id, group: "manifest", passed: true, expected: v.expect_valid ? "accept" : v.expected_error });
}

for (const v of vectors.format_configs) {
  const actual = verifyFormatConfig(v.config);
  if (v.expect_valid) {
    assert.equal(actual.ok, true, `${v.id}: expected valid format config`);
  } else {
    assert.equal(actual.ok, false, `${v.id}: expected rejection ${v.expected_error}`);
    assert.equal(actual.error, v.expected_error, `${v.id}: wrong error class`);
  }
  results.push({ id: v.id, group: "format_config", passed: true, expected: v.expect_valid ? "accept" : v.expected_error });
}

const report = {
  schema: 1,
  format_version: 1,
  verifier: "scripts/verify-format-v1.mjs (independent zero-dependency Level 0 verifier)",
  summary: {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    envelopes: vectors.envelopes.length,
    commits: vectors.commits.length,
    manifests: vectors.manifests.length,
    format_configs: vectors.format_configs.length,
  },
  results,
};

if (process.argv.includes("--write-report")) {
  for (const rel of [
    "benchmarks/conformance/format-v1-report.json",
    "apps/web/public/benchmarks/format-v1-report.json",
  ]) {
    const out = path.join(ROOT, rel);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  }
}

console.log(
  `PASS: Level 0 Format v1 verifier checked ${report.summary.passed}/${report.summary.total} vectors (${report.summary.envelopes} envelopes, ${report.summary.commits} commits, ${report.summary.manifests} manifests, ${report.summary.format_configs} format configs).`,
);
