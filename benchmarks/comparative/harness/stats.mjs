// Statistics used for every published number. Pure functions, no I/O, no
// knowledge of which tool is which. PROTOCOL.md explains each choice.

/** Middle value. Even counts average the two middle values. */
export function median(values) {
  const v = clean(values);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** Linear-interpolated quantile, q in [0, 1]. */
export function quantile(values, q) {
  const v = clean(values);
  if (!v.length) return null;
  const at = (v.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return v[lo] + (v[hi] - v[lo]) * (at - lo);
}

/** Median with its spread. Nothing is dropped as an outlier. */
export function summarize(values) {
  const v = clean(values);
  if (!v.length) return null;
  return { n: v.length, median: median(v), min: v[0], max: v[v.length - 1], q1: quantile(v, 0.25), q3: quantile(v, 0.75) };
}

/** The only correct mean for ratios. */
export function geomean(values) {
  const v = clean(values);
  if (!v.length || v.some((x) => x <= 0)) return null;
  return Math.exp(v.reduce((sum, x) => sum + Math.log(x), 0) / v.length);
}

/**
 * How many times worse than the best tool, always >= 1.
 *
 * `floor` is a difference nobody would notice (for example 50 ms). It is added
 * to both sides so that 4 ms against 9 ms does not read as "twice as slow".
 */
export function ratioToBest(value, best, floor = 0) {
  if (!Number.isFinite(value) || !Number.isFinite(best) || value < 0 || best < 0) return null;
  const denominator = best + floor;
  return denominator > 0 ? Math.max(1, (value + floor) / denominator) : value + floor > 0 ? null : 1;
}

function clean(values) {
  return values.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
}

/** Small seeded generator (mulberry32) so the run order can be reproduced. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates. Returns a new array. */
export function shuffled(items, random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
