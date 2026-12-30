import type { BenchmarkEntry, BenchmarkRun } from "./benchmarks-types";
import type { Edition } from "./research/catalog";

// Keep the MP4 results together. A zero chunk count is a valid measurement.
export function metadataEdit({ meta, results }: BenchmarkRun) {
  const find = (name: string, unit: BenchmarkEntry["unit"]) => {
    const matches = results.filter((row) => row.name === name);
    if (matches.length !== 1) return;
    const row = matches[0];
    if (
      row.unit === unit &&
      row.suite === "rust.dits-repo" &&
      row.timestamp === meta.timestamp &&
      row.iterations === 1 &&
      Number.isFinite(row.value) &&
      row.value >= 0 &&
      row.git_sha === meta.git_sha
    ) return row;
  };

  const edit = find("re-add MP4 metadata edit (16 MiB)", "ms");
  const time = edit?.value;
  const fileBytes = edit?.bytes_per_iter;
  const bytes = find("MP4 metadata edit object store growth", "bytes")?.value;
  const chunks = find("MP4 metadata edit new media chunks", "chunks")?.value;
  if (
    time == null ||
    fileBytes == null ||
    !Number.isSafeInteger(fileBytes) ||
    fileBytes <= 0 ||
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
    fileBytes,
    bytes,
    chunks,
    cpu: meta.cpu,
    platform: meta.platform,
    arch: meta.arch,
    date: meta.timestamp.slice(0, 10),
    commit: meta.git_sha,
  };
}

// Compare only the three matched cases from bench_repo_checkout_noop_sparse_full.
const checkouts = [
  ["checkout 200 files (no-op)", "No files changed", 200 * 65536],
  ["checkout 200 files (1-file sparse)", "One file changed", 65536],
  ["checkout 200 files (200-file full)", "All 200 files changed", 200 * 65536],
] as const;

export function checkoutTimings({ meta, results }: BenchmarkRun) {
  if (!meta.git_sha || !meta.timestamp || !meta.cpu?.trim() || !meta.platform || !meta.arch) return null;
  const rows = [];
  for (const [name, label, bytes] of checkouts) {
    const matches = results.filter((entry) => entry.name === name);
    const row = matches[0];
    if (
      matches.length !== 1 ||
      row.suite !== "rust.dits-repo" ||
      row.git_sha !== meta.git_sha ||
      row.timestamp !== meta.timestamp ||
      row.unit !== "ms" ||
      row.metric !== "latency" ||
      row.iterations !== 3 ||
      row.bytes_per_iter !== bytes ||
      !Number.isFinite(row.value) ||
      row.value < 0
    ) return null;
    rows.push({ label, ms: row.value });
  }
  return {
    rows,
    machine: [meta.platform, meta.arch, meta.cpu.trim()].join(" "),
    commit: meta.git_sha,
    date: meta.timestamp.slice(0, 10),
  };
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

export type ResearchDigest = ReturnType<typeof researchDigest>;
