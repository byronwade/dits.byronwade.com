// How much of the new version is really new?
//
// This answers the question without using any of the compared tools: it looks
// for every stretch of 64 or more bytes of the new version anywhere in the old
// version. What cannot be found is new. The result is the fairest yardstick we
// have for "how much should this save have cost", and it also draws the strip
// that shows where a file changed.
import fs from "node:fs";

const BLOCK = 64;
const BASE = 0x01000193;

/** BASE ** BLOCK, used to take the oldest byte out of the rolling hash. */
const LEAVE = (() => {
  let p = 1;
  for (let i = 0; i < BLOCK; i++) p = Math.imul(p, BASE);
  return p;
})();

const hashAt = (data, at) => {
  let h = 0;
  for (let i = 0; i < BLOCK; i++) h = (Math.imul(h, BASE) + data[at + i] + 1) | 0;
  return h;
};
/** Spread the bits, because the table is indexed with the low ones. */
const spread = (h) => {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 15)) >>> 0;
};

/**
 * @param {Uint8Array} before everything in the old version, one file after another
 * @param {Uint8Array} after  everything in the new version, same idea
 * @param {number} columns    how many slices to cut the strip into
 * @returns {{ bytes: number, new_bytes: number, strip: number[] }}
 */
export function changedParts(before, after, columns = 160) {
  const slots = 1 << Math.max(10, Math.ceil(Math.log2(Math.max(1, before.length / BLOCK) * 2.5)));
  const table = new Int32Array(slots).fill(-1);
  const mask = slots - 1;
  for (let at = 0; at + BLOCK <= before.length; at += BLOCK) {
    let slot = spread(hashAt(before, at)) & mask;
    // A few probes are plenty; endless runs of zeros must not fill the table.
    for (let k = 0; k < 8 && table[slot] !== -1; k++) slot = (slot + 1) & mask;
    if (table[slot] === -1) table[slot] = at;
  }

  const fresh = new Float64Array(columns);
  const width = after.length / columns || 1;
  let total = 0;
  const markNew = (from, to) => {
    total += to - from;
    while (from < to) {
      const column = Math.min(columns - 1, Math.floor(from / width));
      const end = Math.min(to, column === columns - 1 ? to : Math.ceil((column + 1) * width));
      fresh[column] += end - from;
      from = end;
    }
  };

  let done = 0; // everything before this offset is accounted for
  let at = 0;
  let hash = after.length >= BLOCK ? hashAt(after, 0) : 0;
  while (at + BLOCK <= after.length) {
    let bestStart = -1;
    let bestEnd = -1;
    let slot = spread(hash) & mask;
    for (let k = 0; k <= 8 && table[slot] !== -1; k++, slot = (slot + 1) & mask) {
      const old = table[slot];
      let n = 0;
      while (n < BLOCK && before[old + n] === after[at + n]) n++;
      if (n < BLOCK) continue;
      let end = at + BLOCK;
      let o = old + BLOCK;
      while (end < after.length && o < before.length && after[end] === before[o]) end++, o++;
      if (end > bestEnd) {
        let start = at;
        o = old;
        while (start > done && o > 0 && after[start - 1] === before[o - 1]) start--, o--;
        bestEnd = end;
        bestStart = start;
      }
    }
    if (bestEnd > 0) {
      markNew(done, bestStart);
      done = at = bestEnd;
      if (at + BLOCK <= after.length) hash = hashAt(after, at);
      continue;
    }
    if (at + BLOCK < after.length) {
      hash = (Math.imul(hash, BASE) + after[at + BLOCK] + 1 - Math.imul(after[at] + 1, LEAVE)) | 0;
    }
    at++;
  }
  markNew(done, after.length);
  return {
    bytes: after.length,
    new_bytes: total,
    strip: Array.from(fresh, (n, i) => {
      const size = Math.min(after.length, Math.ceil((i + 1) * width)) - Math.floor(i * width);
      return size > 0 ? Math.round(Math.min(1, n / size) * 100) / 100 : 0;
    }),
  };
}

/** Every file of a version in one block of memory, in name order. */
export function readVersion(root, manifest) {
  const all = Buffer.allocUnsafe(manifest.files.reduce((sum, f) => sum + f.bytes, 0));
  let at = 0;
  for (const file of manifest.files) at += fs.readFileSync(`${root}/${file.path}`).copy(all, at);
  return all;
}
