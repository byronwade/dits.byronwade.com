import { createServerFn } from "@tanstack/react-start";
import type {
  BenchmarkHistory,
  BenchmarkRun,
  ComparativeRun,
  FormatConformanceReport,
  MediaSupportMatrix,
} from "./benchmarks-types";

/** Committed evidence is bundled into the Worker, never read from its filesystem. */
export const loadLatestBenchmarks = createServerFn({ method: "GET" }).handler(async (): Promise<{
  run: BenchmarkRun;
  comparative: ComparativeRun | null;
  showcase: ComparativeRun | null;
  mediaMatrix: MediaSupportMatrix | null;
  formatReport: FormatConformanceReport | null;
}> => {
  const [run, comparative, showcase, mediaMatrix, formatReport] = await Promise.all([
    import("../../public/benchmarks/latest.json"),
    import("../../public/benchmarks/comparative/ci-latest.json").catch(() => null),
    import("../../public/benchmarks/comparative/latest.json").catch(() => null),
    import("../../public/benchmarks/media-support-matrix.json").catch(() => null),
    import("../../public/benchmarks/format-v1-report.json").catch(() => null),
  ]);
  return {
    run: run.default as BenchmarkRun,
    comparative: (comparative?.default as ComparativeRun | undefined) ?? null,
    showcase: (showcase?.default as ComparativeRun | undefined) ?? null,
    mediaMatrix: (mediaMatrix?.default as MediaSupportMatrix | undefined) ?? null,
    formatReport: (formatReport?.default as FormatConformanceReport | undefined) ?? null,
  };
});

export const loadBenchmarkHighlights = createServerFn({ method: "GET" }).handler(async (): Promise<{ run: BenchmarkRun; history: BenchmarkHistory }> => {
  const [run, history] = await Promise.all([
    import("../../public/benchmarks/latest.json"),
    import("../../public/benchmarks/history.json"),
  ]);
  return { run: run.default as BenchmarkRun, history: history.default as BenchmarkHistory };
});
