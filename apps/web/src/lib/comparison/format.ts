/** Numbers the way people say them. Decimal units, as printed on a drive: 1 MB is a million bytes. */
import { compare, isMeasured, unitOf, type Measured, type Metric, type Reading, type Trouble, type Unit } from "./data.ts";

/** Three meaningful digits: 1.23, 12.3, 123. */
function short(value: number): string {
  const size = Math.abs(value);
  const digits = size >= 99.95 ? 0 : size >= 9.995 ? 1 : 2;
  return value.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export function formatBytes(bytes: number): string {
  if (Math.abs(bytes) < 1) return "0 kB";
  const size = Math.abs(bytes);
  const [divisor, unit] =
    size >= 999.5e9 ? [1e12, "TB"] : size >= 999.5e6 ? [1e9, "GB"] : size >= 999.5e3 ? [1e6, "MB"] : [1e3, "kB"];
  return `${bytes < 0 ? "\u2212" : ""}${short(size / (divisor as number))} ${unit}`;
}

export function formatSeconds(ms: number): string {
  const seconds = ms / 1000;
  if (seconds >= 7200) return `${short(seconds / 3600)} hours`;
  if (seconds >= 119.5) {
    const whole = Math.round(seconds);
    const rest = whole % 60;
    return `${Math.floor(whole / 60)} min${rest ? ` ${rest} s` : ""}`;
  }
  // Below a tenth of a second one more digit is needed to tell two tools apart.
  if (seconds < 0.0995) return `${seconds.toLocaleString("en-US", { maximumFractionDigits: 3 })} s`;
  return `${short(seconds)} s`;
}

export const formatUnit = (unit: Unit, value: number): string => (unit === "ms" ? formatSeconds(value) : formatBytes(value));
export const formatMetric = (metric: Metric, value: number): string => formatUnit(unitOf(metric), value);

/** "3.2 times as long", or "12 percent longer" when "1.1 times" would be hard to picture. */
export function formatFactor(factor: number, kind: "long" | "much"): string {
  if (factor < 1.5) return `${Math.round((factor - 1) * 100)} percent ${kind === "long" ? "longer" : "more"}`;
  const times = factor < 9.95 ? factor.toFixed(1).replace(/\.0$/, "") : Math.round(factor).toLocaleString("en-US");
  return `${times} times as ${kind}`;
}
/** The same, short enough for the end of a bar. */
export const formatTimes = (factor: number): string =>
  !Number.isFinite(factor) || factor >= 999.5 ? "1,000×+" : `${factor < 9.95 ? factor.toFixed(1) : Math.round(factor)}×`;

export const formatPlace = (place: number): string => {
  const tens = place % 100;
  const suffix = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][place % 10] ?? "th");
  return `${place}${suffix}`;
};

export const formatCount = (value: number): string => value.toLocaleString("en-US");

export const formatOften = (times: number): string => ["never", "once", "twice"][times] ?? `${times} times`;

/** "a", "a and b", "a, b and c". */
export const listOf = (parts: string[]): string => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? ""));

export const formatMoney = (dollars: number): string =>
  dollars < 0.01
    ? "less than a cent"
    : dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: dollars >= 99.5 ? 0 : 2 });

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "Failed in 2 of 5 runs". The reason of the first failure is shown next to it. */
export function formatTrouble(trouble: Trouble): string {
  const often = trouble.tried ? ` in ${trouble.failed} of ${trouble.tried} runs` : "";
  switch (trouble.state) {
    case "unsupported":
      return "Has no such command";
    case "wrong":
      return `Gave a wrong result${often}`;
    case "too-slow":
      return `Took too long${often}`;
    case "out-of-memory":
      return `Ran out of memory${often}`;
    case "not-reached":
      return "Not reached, because an earlier step failed";
    default:
      return `Failed${often}`;
  }
}

const VERBS: Record<Metric, { did: string; kind: "long" | "much" }> = {
  space_first: { did: "needed", kind: "much" },
  space_extra: { did: "added", kind: "much" },
  space_total: { did: "needed", kind: "much" },
  space_tidied: { did: "needed", kind: "much" },
  space_everything: { did: "needed", kind: "much" },
  space_cache: { did: "needed", kind: "much" },
  save_first: { did: "took", kind: "long" },
  save_change: { did: "took", kind: "long" },
  status_clean: { did: "took", kind: "long" },
  status_changed: { did: "took", kind: "long" },
  verify: { did: "took", kind: "long" },
  restore_first: { did: "took", kind: "long" },
  restore_latest: { did: "took", kind: "long" },
  tidy: { did: "took", kind: "long" },
  cpu_first: { did: "used", kind: "much" },
  cpu_change: { did: "used", kind: "much" },
  memory_first: { did: "used", kind: "much" },
  memory_change: { did: "used", kind: "much" },
  written_change: { did: "wrote", kind: "much" },
};

/**
 * One sentence on two tools. The smaller result always comes first and the words
 * are the same whoever wins, so Dits never gets a kinder sentence than a rival.
 */
export function sentence(
  metric: Metric,
  first: { name: string; reading: Reading | null },
  second: { name: string; reading: Reading | null },
): string {
  const { did, kind } = VERBS[metric];
  for (const { name, reading } of [first, second]) {
    if (!reading) return `${name} was not part of this test.`;
    if (!isMeasured(reading)) return `${name}: ${formatTrouble(reading).toLowerCase()}.`;
  }
  const a = first.reading as Measured;
  const b = second.reading as Measured;
  const say = (value: number) => (value <= 0 && metric === "space_extra" ? "nothing" : formatMetric(metric, value));
  const { better, factor } = compare(unitOf(metric), a, b);
  if (!better) return `Too close to call: ${first.name} ${did} ${say(a.value)}, ${second.name} ${say(b.value)}.`;
  const [small, large] = better === "first" ? [first, second] : [second, first];
  const [low, high] = better === "first" ? [a, b] : [b, a];
  const more = Number.isFinite(factor) ? `, ${formatFactor(factor, kind)}` : "";
  return `${small.name} ${did} ${say(low.value)}. ${large.name} ${did} ${say(high.value)}${more}.`;
}
