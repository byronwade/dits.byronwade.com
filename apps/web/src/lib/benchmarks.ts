import { createServerFn } from "@tanstack/react-start";
import type {
  AdapterChecksReport,
  BenchmarkHistory,
  BenchmarkRun,
  FormatConformanceReport,
  MediaSupportMatrix,
  PackfileDurabilityReport,
} from "./benchmarks-types";

/** What Dits measures about itself. The comparison with other tools is in `comparison/load.ts`. */
export interface EngineReports {
  run: BenchmarkRun;
  mediaMatrix: MediaSupportMatrix | null;
  formatReport: FormatConformanceReport | null;
  packReport: PackfileDurabilityReport | null;
  adapterChecks: AdapterChecksReport | null;
}

/** Committed evidence is bundled into the Worker, never read from its filesystem. */
export const loadLatestBenchmarks = createServerFn({ method: "GET" }).handler(async (): Promise<EngineReports> => {
  const [run, mediaMatrix, formatReport, packReport, adapterChecks] = await Promise.all([
    import("../../public/benchmarks/latest.json"),
    import("../../public/benchmarks/media-support-matrix.json").catch(() => null),
    import("../../public/benchmarks/format-v1-report.json").catch(() => null),
    import("../../public/benchmarks/packfile-durability.json").catch(() => null),
    import("../../public/benchmarks/comparative/adapter-checks.json").catch(() => null),
  ]);
  return {
    run: run.default as BenchmarkRun,
    mediaMatrix: (mediaMatrix?.default as MediaSupportMatrix | undefined) ?? null,
    formatReport: (formatReport?.default as FormatConformanceReport | undefined) ?? null,
    packReport: (packReport?.default as PackfileDurabilityReport | undefined) ?? null,
    adapterChecks: (adapterChecks?.default as AdapterChecksReport | undefined) ?? null,
  };
});

export const loadBenchmarkHighlights = createServerFn({ method: "GET" }).handler(async (): Promise<{ run: BenchmarkRun; history: BenchmarkHistory }> => {
  const [run, history] = await Promise.all([
    import("../../public/benchmarks/latest.json"),
    import("../../public/benchmarks/history.json"),
  ]);
  return { run: run.default as BenchmarkRun, history: history.default as BenchmarkHistory };
});
