import type { BenchmarkEntry, BenchmarkRun, ComparativeRun } from "./benchmarks-types";
import type { Edition } from "./research/catalog";

// Keep the MP4 results together. A zero chunk count is a valid measurement.
export function metadataEdit({ meta, results }: BenchmarkRun) {
  const find = (name: string, unit: BenchmarkEntry["unit"]) =>
    results.find(
      (row) =>
        row.name === name &&
        row.unit === unit &&
        Number.isFinite(row.value) &&
        row.value >= 0 &&
        row.git_sha === meta.git_sha,
    )?.value;

  const time = find("re-add MP4 metadata edit (16 MiB)", "ms");
  const bytes = find("MP4 metadata edit object store growth", "bytes");
  const chunks = find("MP4 metadata edit new media chunks", "chunks");
  if (
    time == null ||
    bytes == null ||
    chunks == null ||
    !Number.isSafeInteger(bytes) ||
    !Number.isSafeInteger(chunks) ||
    !meta.git_sha ||
    !meta.cpu?.trim() ||
    !meta.platform ||
    !meta.arch ||
    !meta.timestamp
  )
    return null;
  return {
    time,
    bytes,
    chunks,
    cpu: meta.cpu,
    platform: meta.platform,
    arch: meta.arch,
    date: meta.timestamp.slice(0, 10),
    commit: meta.git_sha,
  };
}

// Compare repository growth with a full second copy. The artifact's dedup_pct
// rounds to a tenth and floors at zero, which hides small overheads.
function changeLabel(change: number, added: number) {
  if (change === 0) return "Same size";
  const rounded = Math.abs(change).toFixed(2);
  if (change < 0 && rounded === "100.00") return added ? ">99.99% less" : "100% less";
  const magnitude = rounded === "0.00" ? "<0.01" : rounded;
  return magnitude + (change < 0 ? "% less" : "% more");
}

// Only compare like methods. In particular, experimental frame references
// and unavailable runners must never be counted as generic chunk reuse.
export function mediaEdits(run: ComparativeRun) {
  if (!run.meta.git_sha || !run.meta.machine?.trim() || !run.meta.generated_at) return [];
  return run.records.flatMap((row) => {
    const { dedup_pct: percent, stored_bytes: added } = row.metrics;
    if (
      row.tool !== "dits-generic" ||
      !row.available ||
      row.git_sha !== run.meta.git_sha ||
      row.machine !== run.meta.machine ||
      percent == null ||
      !Number.isFinite(percent) ||
      percent < 0 ||
      percent > 100 ||
      added == null ||
      !Number.isSafeInteger(added) ||
      added < 0 ||
      !Number.isSafeInteger(row.dataset.bytes) ||
      row.dataset.bytes <= 0
    )
      return [];
    const change = ((added - row.dataset.bytes) / row.dataset.bytes) * 100;
    return [
      {
        id: row.workload,
        title: row.workload_label,
        size: row.dataset.bytes,
        added,
        change,
        changeLabel: changeLabel(change, added),
      },
    ];
  });
}

// Receive only the current, public entries selected by the verified server
// catalog. Avoid delivering evidence digests, historic reports or raw pairs here.
export function researchDigest(entries: Edition[]) {
  return entries
    .filter(({ report }) => report.status !== "withdrawn")
    .map(({ report, version }) => {
      const base = { id: report.id, version };
      if (report.status === "completed") {
        return {
          ...base,
          status: report.status,
          condition: report.condition,
          difference: report.result.mean_delta,
          verdict: report.result.verdict,
          disputed: !!report.milestones?.some((item) => item.kind === "contradiction"),
        };
      }
      return { ...base, status: report.status, question: "question" in report ? report.question : "" };
    });
}

export type MediaEdits = ReturnType<typeof mediaEdits>;
export type ResearchDigest = ReturnType<typeof researchDigest>;
