/**
 * The measured comparison with other tools.
 *
 * `benchmarks/comparative/harness/summarize.mjs` writes the full file. Here it is
 * packed into a short form for the browser, and read again. The rule for "too
 * close to call" is the one in `benchmarks/comparative/PROTOCOL.md`.
 */

export const METRICS = [
  "space_first",
  "space_extra",
  "space_total",
  "space_tidied",
  "space_everything",
  "space_cache",
  "save_first",
  "save_change",
  "status_clean",
  "status_changed",
  "verify",
  "restore_first",
  "restore_latest",
  "tidy",
  "cpu_first",
  "cpu_change",
  "memory_first",
  "memory_change",
  "written_change",
] as const;
export type Metric = (typeof METRICS)[number];

export type Unit = "ms" | "bytes" | "memory";
export const unitOf = (metric: Metric): Unit =>
  metric.startsWith("memory") ? "memory" : /^(space|written)/.test(metric) ? "bytes" : "ms";

export const AREAS = ["space", "save", "restore", "notice", "load"] as const;
export type Area = (typeof AREAS)[number];
/** The numbers behind each score, as in `AREAS` of `summarize.mjs`. */
export const SCORED: Record<Area, Metric[]> = {
  space: ["space_first", "space_total", "space_tidied"],
  save: ["save_first", "save_change"],
  restore: ["restore_first", "restore_latest"],
  notice: ["status_clean", "status_changed"],
  load: ["cpu_first", "cpu_change", "memory_first", "memory_change"],
};

export interface Measured {
  /** The middle one of all runs. */
  value: number;
  min: number;
  max: number;
  /** The part of a time that passes after the command has come back. */
  flush?: number;
}
export type TroubleState = "unsupported" | "failed" | "wrong" | "too-slow" | "out-of-memory" | "not-reached";
export interface Trouble {
  state: TroubleState;
  why?: string;
  failed?: number;
  tried?: number;
}
export type Reading = Measured | Trouble;
export const isMeasured = (reading: Reading | null | undefined): reading is Measured =>
  reading != null && !("state" in reading);

/** A bare number when all runs agree. Otherwise middle, smallest, largest, and the time until the data is safe. */
export type Packed =
  | null
  | number
  | [value: number, min: number, max: number, flush?: number]
  | [state: TroubleState, why?: string, failed?: number, tried?: number];

export interface Tool {
  id: string;
  name: string;
  /** One word that belongs next to the name everywhere, such as "unreleased". */
  tag?: string;
  group: "version-control" | "backup" | "delta" | "copy";
  reference: boolean;
  ranked: boolean;
  site: string;
  license: string;
  version: string;
  facts: { reuse: string; compression: string; encryption: string; note?: string };
  /** Only for Dits, whose two programs call themselves by the same version number. */
  program_sha256?: string;
}

/** The name for places without room for a second style of text. */
export const fullName = (tool: Tool) => (tool.tag ? `${tool.name}, ${tool.tag}` : tool.name);

export interface Test {
  id: string;
  category: string;
  title: string;
  story: string;
  lesson: string;
  bytes_before: number;
  bytes_after: number;
  files_before: number;
  files_after: number;
  /** Bytes of the edited version that are nowhere in the version before. */
  new_bytes: number;
  /** The edited version cut into equal slices: the share of each that is new. */
  strip: number[];
}

export interface Place {
  place: number;
  of: number;
  best: number;
  worst: number;
}

/** One project saved ten times in a row. */
export interface Growth {
  id: string;
  title: string;
  story: string;
  steps: string[];
  project_bytes: number[];
  /** Sizes after each save, and after the clean-up at the end. */
  series: Record<string, { history: number[]; tidied: number | null; seconds: (number | null)[] }>;
}

export const SWEEP_METRICS = ["save", "change", "status", "restore", "memory", "extra"] as const;
export type SweepMetric = (typeof SWEEP_METRICS)[number];
/** One insertion or many small corrections in bigger and bigger files, and more and more files. */
export const SWEEPS = ["insert", "spread", "files"] as const;
export type SweepKind = (typeof SWEEPS)[number];
export interface Sweep {
  points: number[];
  series: Record<string, Record<SweepMetric, Packed[]>>;
}

export type DamageOutcome = "exact" | "refused" | "warned" | "wrong";
export type PowerOutcome = "kept" | "save-again" | "repair" | "stuck" | "lost";
export interface Damage {
  tries: number;
  harmful: number;
  check: number | null;
  restore: Record<DamageOutcome, number>;
}
export interface Power {
  tries: { during: number; after: number };
  during: Record<PowerOutcome, number>;
  during_already_done?: number;
  after: Record<PowerOutcome, number>;
  repair_command: string[] | null;
}
export interface Safety {
  tries: number;
  seed: number;
  harness_sha256?: string;
  tools: Record<string, { damage: Damage | { error: string } | null; power: Power | { error: string } | null }>;
}

export interface Run {
  status: "running" | "complete";
  started_at: string;
  finished_at: string | null;
  commit: string | null;
  seed: number;
  /** How often each edit is done, and how often every tool has done them all so far. */
  rounds: number;
  rounds_done: number;
  protocol_sha256: string | null;
  /** The rules and the code when it was measured, and when the results were added up. */
  harness_sha256: string;
  summary_sha256: string;
  /** Measurements in the plan, and how many of them are done. */
  planned: number;
  done: number;
  /** Not asked again, because the tool had hit the time limit twice in that test. */
  given_up: number;
  /** With the ones that were repeated because the computer was busy. */
  cells: number;
  kept: number;
  disturbed_kept: number;
  /** How long a fixed little job usually took, compared with its fastest moment. 1 is an idle computer. */
  busy: number | null;
  crashes: number;
  /** Results that are not there because our own code failed. */
  missing: number;
  commands: number;
  restores_checked: number;
  restores_wrong: number;
}
export interface Machine {
  cpu: string;
  cpus_used: string;
  memory_limit: string | null;
  kernel: string;
  os: string;
  filesystem: string;
  host: { cpu?: string; memory?: string; disk?: string; os?: string } | null;
}

interface Common {
  schema: "dits-comparison/1";
  generated_at: string;
  run: Run;
  machine: Machine;
  categories: Record<string, string>;
  tools: Tool[];
  not_tested: { reasons: Record<string, string>; tools: { name: string; reason: string; url: string; note?: string }[] };
  tests: Test[];
  /** Group ("all" or a kind of work), tool, area. 100 is the best tool in every test. */
  scores: Record<string, Record<string, Partial<Record<Area, number | null>>>>;
  places: Record<string, Partial<Record<Area, Record<string, Place>>>>;
  growth: Growth[];
  safety: Safety | null;
}
interface FullSweep {
  points: number[];
  series: Record<string, Record<SweepMetric, (Reading | null)[]>>;
}
/** The published file, with every single run. */
export interface FullComparison extends Common {
  results: Record<string, Record<string, Partial<Record<Metric, Reading & { runs?: number[] }>>>>;
  sweeps: Record<SweepKind, FullSweep | null>;
}
/** What the page works with. Results are listed in the order of `METRICS`. */
export interface Comparison extends Common {
  results: Record<string, Record<string, Packed[]>>;
  sweeps: Record<SweepKind, Sweep | null>;
}

/** Round for display only. Estimates and verdicts must use the measured values. */
export function pack(reading: Reading | null | undefined): Packed {
  if (!reading) return null;
  if (!isMeasured(reading)) {
    const { state, why, failed, tried } = reading;
    return state === "unsupported" ? [state] : [state, why, failed, tried];
  }
  const { value, min, max, flush } = reading;
  if (flush != null) return [value, min, max, flush];
  return min === value && max === value ? value : [value, min, max];
}

export function unpack(packed: Packed | undefined): Reading | null {
  if (packed == null) return null;
  if (typeof packed === "number") return { value: packed, min: packed, max: packed };
  if (typeof packed[0] === "string") {
    const [state, why, failed, tried] = packed as [TroubleState, string?, number?, number?];
    return { state, why, failed, tried };
  }
  const [value, min, max, flush] = packed as [number, number, number, number?];
  return { value, min, max, flush };
}

export function slim(full: FullComparison): Comparison {
  const each = <A, B>(record: Record<string, A>, change: (value: A) => B) =>
    Object.fromEntries(Object.entries(record).map(([key, value]) => [key, change(value)]));
  const sweep = (from: FullSweep | null): Sweep | null =>
    from && {
      points: from.points,
      series: each(from.series, (metrics) => each(metrics, (list) => list.map(pack)) as Record<SweepMetric, Packed[]>),
    };
  return {
    ...full,
    tests: full.tests.map((test) => ({ ...test, strip: test.strip.map((share) => Math.round(share * 100) / 100) })),
    results: each(full.results, (tools) => each(tools, (metrics) => METRICS.map((name) => pack(metrics[name])))),
    growth: full.growth.map(({ id, title, story, steps, project_bytes, series }) => ({
      id,
      title,
      story,
      steps,
      project_bytes,
      series: each(series, ({ history, tidied, seconds }) => ({ history, tidied, seconds })),
    })),
    sweeps: { insert: sweep(full.sweeps.insert), spread: sweep(full.sweeps.spread), files: sweep(full.sweeps.files) },
  };
}

export const readingOf = (data: Comparison, test: string, tool: string, metric: Metric): Reading | null =>
  unpack(data.results[test]?.[tool]?.[METRICS.indexOf(metric)]);

/** All tests together, or null when one of them is missing or went wrong. */
export function sumOf(data: Comparison, tests: Test[], tool: string, metric: Metric): number | null {
  let sum = 0;
  for (const test of tests) {
    const reading = readingOf(data, test.id, tool, metric);
    if (!isMeasured(reading)) return null;
    sum += reading.value;
  }
  return tests.length ? sum : null;
}

/** Checked and cleaned up only in the first round (PROTOCOL.md). */
export const MEASURED_ONCE: Metric[] = ["space_tidied", "verify", "tidy"];

/** Nobody notices less than this (PROTOCOL.md): 50 milliseconds, 100 kB on the disk, 10 MB of memory. */
export const NOTICEABLE: Record<Unit, number> = { ms: 50, bytes: 100_000, memory: 10_000_000 };

export interface Verdict {
  /** Null means too close to call. */
  better: "first" | "second" | null;
  /** How many times the smaller value the larger one is. Infinity when the smaller one is zero. */
  factor: number;
}
/** Smaller is better in every test. */
export function compare(unit: Unit, first: Measured, second: Measured): Verdict {
  const [small, large] = first.value <= second.value ? [first, second] : [second, first];
  const close =
    small.max >= large.min || large.value - small.value < NOTICEABLE[unit] || large.value < 1.05 * small.value;
  return {
    better: close ? null : small === first ? "first" : "second",
    factor: small.value > 0 ? large.value / small.value : Infinity,
  };
}

/** False when the rules or the code changed between measuring, adding up and the safety test. */
export const sameRules = ({ run, safety }: Pick<Comparison, "run" | "safety">): boolean =>
  new Set([run.harness_sha256, run.summary_sha256, safety?.harness_sha256].filter(Boolean)).size <= 1;

/** The best-known tools by GitHub stars on 29 December 2026, and Git. */
const WELL_KNOWN = ["git", "git-lfs", "restic", "jj", "dvc", "duplicati", "kopia", "borg"];
export const DITS = "dits";
export const DITS_RELEASE = "dits-release";

/** Without "show all": the five best here, the best-known tools, both versions of Dits and the chosen rival. */
export function shortList<T extends { tool: Tool; value: number | null }>(rows: T[], rival: string): T[] {
  const best = rows
    .filter((row) => row.tool.ranked && row.value !== null)
    .sort((a, b) => (a.value as number) - (b.value as number))
    .slice(0, 5)
    .map((row) => row.tool.id);
  const keep = new Set([...best, ...WELL_KNOWN, DITS, DITS_RELEASE, rival]);
  return rows.filter((row) => keep.has(row.tool.id));
}
