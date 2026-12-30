/**
 * "A year of edits like these": an estimate from the averages of the chosen
 * tests. Every kind of work counts the same, as in the scores, so six film
 * tests do not outvote one code test.
 */
import { sumOf, type Comparison, type Metric, type Test } from "./data.ts";

/** Dollars for one GB and month: Amazon S3 Standard, US East, the first 50 TB, read on 29 December 2026. */
export const S3_PRICE = 0.023;

export interface Year {
  edits: number;
  /** Bytes of history as the tool leaves it. */
  history: number;
  /**
   * Bytes of history after the tool's own clean-up, never more than `history`.
   * Null when two versions cannot tell: some clean-ups shrink the first version
   * as well, and then the second one would seem to cost nothing.
   */
  tidied: number | null;
  /** Milliseconds of waiting for all saves together. */
  waiting: number;
}

/** Null when the tool failed one of the tests, because then there is no honest average. */
export function yearOf(data: Comparison, tests: Test[], tool: string, editsAWeek: number): Year | null {
  const kinds = [...new Set(tests.map((test) => test.category))].map((kind) => tests.filter((test) => test.category === kind));
  const perKind = (metric: Metric) =>
    kinds.map((own) => {
      const sum = sumOf(data, own, tool, metric);
      return sum === null ? NaN : sum / own.length;
    });
  const mean = (values: number[]) => values.reduce((sum, x) => sum + x, 0) / values.length;
  const [firsts, extras, saves, boths] = (["space_first", "space_extra", "save_change", "space_tidied"] as const).map(perKind);
  const [first, extra, save, both] = [firsts, extras, saves, boths].map(mean);
  if (![first, extra, save].every(Number.isFinite)) return null;
  const edits = editsAWeek * 52;
  const history = first + Math.max(0, extra) * edits;
  // After a clean-up, an edit costs what both versions together need beyond the first one.
  const known = boths.every((x, i) => x >= firsts[i]);
  return { edits, history, tidied: known ? Math.min(history, first + (both - first) * edits) : null, waiting: save * edits };
}
