import { createServerFn } from "@tanstack/react-start";
import type { BenchmarkHistory, BenchmarkRun } from "./benchmarks-types";

/** Committed evidence is bundled into the Worker, never read from its filesystem. */
export const loadLatestBenchmarks = createServerFn({ method: "GET" }).handler(async (): Promise<BenchmarkRun> => {
  return (await import("../../public/benchmarks/latest.json")).default as BenchmarkRun;
});

export const loadBenchmarkHighlights = createServerFn({ method: "GET" }).handler(async (): Promise<{ run: BenchmarkRun; history: BenchmarkHistory }> => {
  const [run, history] = await Promise.all([
    import("../../public/benchmarks/latest.json"),
    import("../../public/benchmarks/history.json"),
  ]);
  return { run: run.default as BenchmarkRun, history: history.default as BenchmarkHistory };
});
