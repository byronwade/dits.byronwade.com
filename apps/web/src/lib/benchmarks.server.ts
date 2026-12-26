import "server-only";

import comparative from "../../public/benchmarks/comparative/latest.json";
import history from "../../public/benchmarks/history.json";
import latest from "../../public/benchmarks/latest.json";
import type { BenchmarkHistory, BenchmarkRun } from "@/lib/benchmarks-types";
import type { ComparativeDoc } from "@/lib/comparative-types";

// These datasets are checked into Git. Bundle the same snapshots served by
// the public download URLs so a Worker never has to read the author's disk.
export async function loadComparative(): Promise<ComparativeDoc | null> {
  return comparative as ComparativeDoc;
}

export async function loadLatestBenchmarks(): Promise<BenchmarkRun | null> {
  return latest as BenchmarkRun;
}

export async function loadBenchmarkHistory(): Promise<BenchmarkHistory | null> {
  return history as BenchmarkHistory;
}
