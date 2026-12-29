// A folder belongs to one measurement plan, even when a run spans several days.
import { isDeepStrictEqual } from "node:util";

export function assertSamePlan(saved, proposed) {
  // JSON drops optional undefined fields. Compare the same representation on both sides.
  const identity = (value) => {
    const plan = JSON.parse(JSON.stringify(value));
    delete plan.started_at;
    delete plan.finished_at;
    return plan;
  };
  const left = identity(saved);
  const right = identity(proposed);
  const changed = [...new Set([...Object.keys(left), ...Object.keys(right)])]
    .filter((key) => !isDeepStrictEqual(left[key], right[key]));
  if (changed.length) throw new Error(`changed since this run started (${changed.join(", ")}). Use a new output folder`);
}

export function wholeNumber(value, name, minimum = 1) {
  if (!Number.isSafeInteger(value) || value < minimum) throw new Error(`invalid ${name}`);
  return value;
}

export function distinct(items, name) {
  if (!items.length || new Set(items).size !== items.length) throw new Error(`empty or duplicate ${name}`);
  return items;
}
