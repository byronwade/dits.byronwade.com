import { createServerFn } from "@tanstack/react-start";
import { mediaEdits, metadataEdit, researchDigest } from "./home-evidence";
import type {
  BenchmarkRun,
  ComparativeRun,
  FormatConformanceReport,
  MediaSupportMatrix,
  PackfileDurabilityReport,
} from "./benchmarks-types";

/** Committed evidence is bundled into the Worker, never read from its filesystem. */
export const loadLatestBenchmarks = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    run: BenchmarkRun;
    comparative: ComparativeRun | null;
    showcase: ComparativeRun | null;
    mediaMatrix: MediaSupportMatrix | null;
    formatReport: FormatConformanceReport | null;
    packReport: PackfileDurabilityReport | null;
  }> => {
    const [run, comparative, showcase, mediaMatrix, formatReport, packReport] = await Promise.all([
      import("../../public/benchmarks/latest.json"),
      import("../../public/benchmarks/comparative/ci-latest.json").catch(() => null),
      import("../../public/benchmarks/comparative/latest.json").catch(() => null),
      import("../../public/benchmarks/media-support-matrix.json").catch(() => null),
      import("../../public/benchmarks/format-v1-report.json").catch(() => null),
      import("../../public/benchmarks/packfile-durability.json").catch(() => null),
    ]);
    return {
      run: run.default as BenchmarkRun,
      comparative: (comparative?.default as ComparativeRun | undefined) ?? null,
      showcase: (showcase?.default as ComparativeRun | undefined) ?? null,
      mediaMatrix: (mediaMatrix?.default as MediaSupportMatrix | undefined) ?? null,
      formatReport: (formatReport?.default as FormatConformanceReport | undefined) ?? null,
      packReport: (packReport?.default as PackfileDurabilityReport | undefined) ?? null,
    };
  },
);

// Send only the measurements and current public editions the homepage renders.
export const loadHomeEvidence = createServerFn({ method: "GET" }).handler(async () => {
  const [{ default: local }, { default: comparison }, { all }] = await Promise.all([
    import("../../public/benchmarks/latest.json"),
    import("../../public/benchmarks/comparative/ci-latest.json"),
    import("./research/catalog.server"),
  ]);
  const run = comparison as ComparativeRun;
  return {
    example: metadataEdit(local as BenchmarkRun),
    edits: mediaEdits(run),
    environment: {
      machine: run.meta.machine,
      commit: run.meta.git_sha,
      date: run.meta.generated_at.slice(0, 10),
    },
    research: researchDigest(all),
  };
});
