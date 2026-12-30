import { sameRules, slim, type Comparison, type FullComparison, type Safety } from "./data.ts";

export interface SnapshotStatus {
  generated_at: string;
  status: "complete";
  done: number;
  planned: number;
}

export function validStatus(status: unknown): status is SnapshotStatus {
  if (!status || typeof status !== "object") return false;
  const item = status as SnapshotStatus;
  return (
    item.status === "complete" &&
    typeof item.generated_at === "string" &&
    Number.isFinite(Date.parse(item.generated_at)) &&
    Number.isSafeInteger(item.planned) && item.planned > 0 && item.done === item.planned
  );
}

function validCounts<K extends string>(counts: Record<K, number>, outcomes: readonly K[], expected: number) {
  if (!counts || !outcomes.every((key) => Number.isSafeInteger(counts[key]) && counts[key] >= 0)) return false;
  return outcomes.reduce((total, key) => total + counts[key], 0) === expected;
}

/** A trial may fail, but its outcome must still appear in the totals. */
export function validSafetyCheck(item: Safety["tools"][string] | undefined, tries: number): boolean {
  const damage = item?.damage;
  const power = item?.power;
  if (!Number.isSafeInteger(tries) || tries < 1 ||
    !damage || typeof damage !== "object" || "error" in damage ||
    !power || typeof power !== "object" || "error" in power) return false;
  const outcomes = ["kept", "save-again", "repair", "stuck", "lost"] as const;
  const after = Math.ceil(tries / 2);
  return (
    damage.tries === tries && power.tries?.during === tries && power.tries.after === after &&
    Number.isSafeInteger(damage.harmful) && damage.harmful >= 0 && damage.harmful <= tries &&
    (damage.check === null || (Number.isSafeInteger(damage.check) && damage.check >= 0 && damage.check <= damage.harmful)) &&
    validCounts(damage.restore, ["exact", "refused", "warned", "wrong"], tries) &&
    validCounts(power.during, outcomes, tries) && validCounts(power.after, outcomes, after)
  );
}

/** A Worker and its public assets can reach an edge at different times.
 * Only replace a known good snapshot with one matching the announcement. */
export function publishedSnapshot(value: unknown, status?: SnapshotStatus): Comparison | null {
  if (!value || typeof value !== "object") return null;
  const full = value as FullComparison;
  const { run, safety, generated_at } = full;
  if (full.schema !== "dits-comparison/1" || !run || !validStatus({ ...run, generated_at })) return null;
  if (status && (!validStatus(status) || status.generated_at !== generated_at || status.planned !== run.planned)) return null;
  if (
    !run.finished_at || !(Date.parse(run.started_at) <= Date.parse(run.finished_at)) ||
    Date.parse(run.finished_at) > Date.parse(generated_at) ||
    run.missing !== 0 || !/^[0-9a-f]{40}$/.test(run.commit ?? "") ||
    !/^[0-9a-f]{64}$/.test(run.protocol_sha256 ?? "") ||
    !/^[0-9a-f]{64}$/.test(run.harness_sha256 ?? "") ||
    !run.summary_sha256 || !safety?.harness_sha256 || !sameRules(full) ||
    !Array.isArray(full.tests) || !full.tests.length || !Array.isArray(full.tools) ||
    !Number.isSafeInteger(run.seed) || safety.seed !== run.seed ||
    !full.tools.every((tool) => typeof tool?.id === "string" && tool.id) ||
    !full.tests.every((test) => typeof test?.id === "string" && test.id) ||
    new Set(full.tools.map((tool) => tool.id)).size !== full.tools.length ||
    new Set(full.tests.map((test) => test.id)).size !== full.tests.length ||
    !full.tools.some((tool) => tool.id === "dits") || !full.tools.some((tool) => tool.id !== "dits" && tool.ranked) ||
    !full.scores?.all || !full.places?.all || !full.not_tested?.tools || !full.machine ||
    !full.categories || !full.results || !full.sweeps || !Array.isArray(full.growth)
  ) return null;
  for (const tool of full.tools) {
    if (tool.group !== "delta" && !validSafetyCheck(safety.tools?.[tool.id], safety.tries)) return null;
    if (!full.tests.every((test) => {
      const entry = full.results[test.id]?.[tool.id];
      return Boolean(entry && typeof entry === "object" && Object.keys(entry).length > 0);
    })) return null;
  }
  return slim(full);
}
