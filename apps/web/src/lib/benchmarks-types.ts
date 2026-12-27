export interface BenchmarkMeta {
  timestamp: string | null;
  git_sha: string | null;
  node: string | null;
  rustc: string | null;
  platform: string | null;
  arch: string | null;
  cpu: string | null;
}

export type BenchmarkMetric = "throughput" | "latency" | "count";
export type BenchmarkUnit = "mb_per_s" | "ops_per_s" | "ms" | "chunks" | "bytes";

export interface BenchmarkEntry {
  timestamp?: string;
  git_sha?: string | null;
  suite: string;
  name: string;
  metric: BenchmarkMetric;
  unit: BenchmarkUnit;
  value: number;
  iterations?: number;
  bytes_per_iter?: number;
  elapsed_ms_total?: number;
}

export interface BenchmarkRun {
  meta: BenchmarkMeta;
  results: BenchmarkEntry[];
}

export interface BenchmarkHistoryEntry {
  timestamp: string;
  git_sha: string | null;
  suite: string;
  name: string;
  unit: BenchmarkUnit;
  value: number;
  iterations: number | null;
  bytes_per_iter: number | null;
  elapsed_ms_total: number | null;
}

export interface BenchmarkHistory {
  meta: {
    generated_at: string | null;
    max_per_benchmark: number;
  };
  benchmarks: Record<string, BenchmarkHistoryEntry[]>;
}

export interface ComparativeRecord {
  workload: string;
  workload_label: string;
  tier: string;
  tool: string;
  dataset: { bytes: number; codec: string; label: string };
  metrics: {
    stored_bytes: number | null;
    wire_bytes: number | null;
    wall_ms: number | null;
    peak_rss_bytes: number | null;
    restore_ms: number | null;
    dedup_pct: number | null;
  };
  available: boolean;
  machine: string;
  git_sha: string;
  run_timestamp: string;
}

export interface ComparativeRun {
  meta: {
    profile: string;
    generated_at: string;
    git_sha: string;
    machine: string;
    tool_versions: Record<string, string>;
  };
  records: ComparativeRecord[];
}

export interface MediaSupportMatrix {
  schema: number;
  summary: {
    total: number;
    byte_exact: number;
    split_mp4: number;
    opaque_fallback: number;
    malformed_safe: number;
  };
  fixtures: Array<{
    id: string;
    category: string;
    contract: string;
    storage_mode: string;
    parser_outcome: string;
    bytes: number;
    roundtrip_exact: boolean;
    panic_free: boolean;
  }>;
}

export interface FormatConformanceReport {
  schema: number;
  format_version: number;
  verifier: string;
  summary: {
    total: number;
    passed: number;
    envelopes: number;
    commits: number;
    manifests: number;
    format_configs: number;
  };
}

export interface PackfileModeResult {
  mode: string;
  fsync_calls: number;
  wall_ms_median: number;
  mib_per_s: number;
  disk_bytes: number;
}

export interface PackfileWorkloadResult {
  workload: string;
  chunks: number;
  chunk_bytes: number;
  payload_bytes: number;
  iterations: number;
  modes: PackfileModeResult[];
  pack_bytes: number;
  index_bytes: number;
  random_read_64_verified_ms: number;
  index_rebuild_ms: number;
  speedup_vs_loose_fsync: number;
}

export interface PackfileDurabilityReport {
  schema: number;
  maturity: string;
  adr: string;
  meta: {
    timestamp: string;
    git_sha: string;
    node: string;
    rustc: string;
    platform: string;
    release: string;
    arch: string;
    cpu: string;
  };
  notes: string[];
  workloads: PackfileWorkloadResult[];
}
