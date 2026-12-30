import type { ReactNode } from "react";
import type { EngineReports } from "@/lib/benchmarks";
import type { BenchmarkEntry } from "@/lib/benchmarks-types";
import { ENGINE_TEXT } from "@/lib/comparison/explain";
import { formatBytes, formatCount, formatDate, formatSeconds, formatTimes } from "@/lib/comparison/format";
import { StatusPill } from "@/components/status-pill";
import { cn } from "@/lib/utils";
import { ChartCard, type DataTable } from "./chart-card";

/** Chart labels for the engine tests. The raw download also contains launcher and storage counters. */
const PARTS: [name: string, label: string][] = [
  ["BLAKE3 hash (1 MiB)", "Fingerprint a block with BLAKE3"],
  ["SHA-256 hash (1 MiB)", "Fingerprint a block with SHA-256"],
  ["FastCDC chunk (32 MiB)", "Split a file already in memory"],
  ["FastCDC stream (32 MiB)", "Split a file as it streams in"],
  ["add 32 MiB binary throughput", "Process and store the file on disk"],
];
const STEPS: typeof PARTS = [
  ["add 32 MiB binary (streaming)", "Add a 32 MiB file"],
  ["commit after 32 MiB add", "Record the new version"],
  ["checkout 32 MiB binary", "Restore that file"],
  ["re-add append-ish 33 MiB edit", "Save after appending 1 MiB of repeated data"],
  ["re-add MP4 metadata edit (16 MiB)", "Save a 16 MiB video after a metadata edit"],
];
const SWITCHES: typeof PARTS = [
  ["checkout 200 files (no-op)", "All 200 files unchanged"],
  ["checkout 200 files (1-file sparse)", "One file changed"],
  ["checkout 200 files (200-file full)", "All 200 files changed"],
];
const CHECKS: typeof PARTS = [
  ["status 1000 files (cold)", "First scan of the folder"],
  ["status 1000 files (warm no-op)", "Scan again without changes"],
  ["status 1000 files (warm 1-edit full scan)", "Full scan after one edit"],
  ["status 1000 files (hint 1-edit)", "Check the reported path after an edit"],
  ["status 1000 files (overflow fallback)", "Rescan after the notification queue fills"],
];
const MODES: Record<string, string> = {
  loose_per_chunk_fsync: "One file per piece, synced separately (default)",
  loose_no_fsync: "One file per piece, without syncing",
  ditspack_v1_single_fsync: "One pack, with separate syncs for data and index",
};
const MIB = 1024 * 1024;

interface Row {
  key: string;
  label: string;
  value: number;
  text: string;
  quiet?: boolean;
}

/** A label, a number and a bar underneath. All of them are Dits, so all have its color. */
function PlainBars({ rows }: { rows: Row[] }) {
  const top = Math.max(1e-9, ...rows.map((row) => row.value));
  return (
    <ul className="space-y-3.5">
      {rows.map(({ key, label, value, text, quiet }) => (
        <li key={key}>
          <p className="flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0">{label}</span>
            <span className="shrink-0 font-medium tabular-nums">{text}</span>
          </p>
          <span aria-hidden="true" className="mt-1.5 block h-2 rounded-r-[4px] bg-muted">
            <span className={cn("block h-full min-w-0.5 rounded-r-[4px]", quiet ? "bg-muted-foreground/45" : "bg-brand")} style={{ width: `${(value / top) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

const raw = ({ unit, value }: BenchmarkEntry) => {
  const digits = unit === "ms" || unit === "mb_per_s" ? 2 : 0;
  const name = { mb_per_s: "MiB/s", ops_per_s: "calls/s", ms: "ms", chunks: "pieces", bytes: "bytes" }[unit];
  return `${value.toLocaleString("en-US", { maximumFractionDigits: digits })} ${name}`;
};

/** What Dits measures about itself. Kept apart, because no rival takes part in it. */
export function Engine({ reports }: { reports: EngineReports }) {
  const { run, packReport, mediaMatrix, formatReport } = reports;
  const find = (name: string) => run.results.find((entry) => entry.name === name);
  const rows = (names: typeof PARTS, unit: BenchmarkEntry["unit"], say: (value: number) => string): Row[] =>
    names.flatMap(([name, label]) => {
      const entry = find(name);
      return entry?.unit === unit ? [{ key: name, label, value: entry.value, text: say(entry.value) }] : [];
    });
  const speeds = rows(PARTS, "mb_per_s", (value) => `${formatBytes(value * MIB)} a second`);
  const [cut, whole] = ["FastCDC stream (32 MiB)", "add 32 MiB binary throughput"].map((name) => find(name)?.value);
  const [header, longer] = ["MP4 metadata edit object store growth", "append-ish edit object store growth"].map((name) => find(name)?.value);
  const times = (names: typeof PARTS) => names.map(([name]) => find(name)?.value);
  const [unchanged, one, every] = times(SWITCHES);
  const [, , scan, notified] = times(CHECKS);
  const total = find("add+commit+checkout 32 MiB")?.value;
  const table = (inputs: typeof PARTS): DataTable => ({
    head: ["Test", "Result", "Repeats", "Input per run", "Total time"],
    rows: run.results.filter((entry) => inputs.some(([name]) => name === entry.name)).map((entry) => ({
      key: `${entry.suite} ${entry.name}`,
      cells: [
        entry.name,
        raw(entry),
        entry.iterations ? formatCount(entry.iterations) : "",
        entry.bytes_per_iter ? formatBytes(entry.bytes_per_iter) : "",
        entry.elapsed_ms_total == null ? "" : formatSeconds(entry.elapsed_ms_total),
      ],
    })),
  });

  return (
    <>
      <div id="media" className="grid scroll-mt-36 gap-6 lg:grid-cols-2">
        <ChartCard
          title="How fast can Dits process data?"
          text={ENGINE_TEXT.parts}
          takeaway={
            cut && whole
              ? `Dits split a stream at ${formatBytes(cut * MIB)}/s in memory. Adding a file to disk averaged ${formatBytes(whole * MIB)}/s. Longer bars are faster.`
              : undefined
          }
          table={() => table(PARTS)}
        >
          <PlainBars rows={speeds} />
        </ChartCard>
        <ChartCard
          title="What takes time when saving a file?"
          text={ENGINE_TEXT.steps}
          takeaway={
            header !== undefined && longer !== undefined
              ? `The metadata edit added ${formatBytes(header)} to storage. Appending a repeated 1 MiB added ${formatBytes(longer)}. Shorter bars are faster.`
              : undefined
          }
          table={() => table(STEPS)}
          note={total == null ? undefined : `Adding, recording and restoring the 32 MiB file took ${formatSeconds(total)} in total, averaged over three runs.`}
        >
          <PlainBars rows={rows(STEPS, "ms", formatSeconds)} />
        </ChartCard>
        <ChartCard
          title="What if just one file changed?"
          text={ENGINE_TEXT.switches}
          takeaway={
            one != null && every != null && unchanged != null
              ? `Switching versions took ${formatSeconds(one)} with one changed file and ${formatSeconds(every)} with all 200 changed. With no changes it took ${formatSeconds(unchanged)}.`
              : undefined
          }
          table={() => table(SWITCHES)}
          note="Shorter bars mean less time waiting for files to appear."
        >
          <PlainBars rows={rows(SWITCHES, "ms", formatSeconds)} />
        </ChartCard>
        <ChartCard
          title="How quickly can Dits find an edit?"
          text={ENGINE_TEXT.checks}
          takeaway={
            scan != null && notified != null
              ? `With one edit among 1,000 files, checking the reported path took ${formatSeconds(notified)}. Scanning the whole folder took ${formatSeconds(scan)}. Each case ran once.`
              : undefined
          }
          table={() => table(CHECKS)}
        >
          <PlainBars rows={rows(CHECKS, "ms", formatSeconds)} />
        </ChartCard>
      </div>
      <Source meta={run.meta} files={[[`All ${run.results.length} measurements`, "/benchmarks/latest.json"], ["Earlier runs on several computers", "/benchmarks/history.json"]]} />

      {packReport && (
        <>
          <ChartCard
            title="What if all pieces went into one file?"
            text={ENGINE_TEXT.packs}
            takeaway={packReport.workloads.map((load) => `For ${formatCount(load.chunks)} pieces, the pack writer was ${formatTimes(load.speedup_vs_loose_fsync)} as fast as syncing each file separately.`).join(" ")}
            controls={<StatusPill tone="neutral">Experimental writer</StatusPill>}
            table={() => ({
              head: ["Way to store", "Pieces", "Time", "Speed", "On the disk", "Forced to the disk"],
              rows: packReport.workloads.flatMap((load) =>
                load.modes.map((mode) => ({
                  key: `${load.workload} ${mode.mode}`,
                  cells: [
                    MODES[mode.mode] ?? mode.mode,
                    `${formatCount(load.chunks)} of ${formatBytes(load.chunk_bytes)}`,
                    formatSeconds(mode.wall_ms_median),
                    `${formatBytes(mode.mib_per_s * MIB)} a second`,
                    formatBytes(mode.disk_bytes),
                    `${formatCount(mode.fsync_calls)} times`,
                  ],
                })),
              ),
            })}
            note={`Reading 64 pieces back at random places took ${list(packReport.workloads.map((load) => formatSeconds(load.random_read_64_verified_ms)))}, and building the table of contents again ${list(packReport.workloads.map((load) => formatSeconds(load.index_rebuild_ms)))}.`}
          >
            <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
              {packReport.workloads.map((load) => (
                <div key={load.workload}>
                  <h4 className="mb-3 text-sm font-medium">
                    {formatCount(load.chunks)} pieces of {formatBytes(load.chunk_bytes)}
                  </h4>
                  <PlainBars rows={load.modes.map((mode) => ({ key: mode.mode, label: MODES[mode.mode] ?? mode.mode, value: mode.wall_ms_median, text: formatSeconds(mode.wall_ms_median), quiet: !mode.mode.startsWith("ditspack") }))} />
                </div>
              ))}
            </div>
          </ChartCard>
          <Source meta={{ ...packReport.meta }} files={[["Results of this experiment", "/benchmarks/packfile-durability.json"]]} />
        </>
      )}

      {(mediaMatrix || formatReport) && (
        <div className="grid gap-x-12 gap-y-8 pt-4 md:grid-cols-2">
          {mediaMatrix && (
            <Proof
              title={`${mediaMatrix.fixtures.filter((file) => file.roundtrip_exact).length} of ${mediaMatrix.summary.total} sample videos come back byte for byte`}
              good={mediaMatrix.fixtures.filter((file) => file.roundtrip_exact).length}
              of={mediaMatrix.summary.total}
              file="/benchmarks/media-support-matrix.json"
            >
              The samples include {mediaMatrix.summary.malformed_safe} deliberately malformed files. Dits parsed the structure of {mediaMatrix.summary.split_mp4} videos and stored {mediaMatrix.summary.opaque_fallback} like any
              other file.
            </Proof>
          )}
          {formatReport && (
            <Proof
              title={`${formatReport.summary.passed} of ${formatReport.summary.total} format examples are read correctly`}
              good={formatReport.summary.passed}
              of={formatReport.summary.total}
              file="/benchmarks/format-v1-report.json"
            >
              A separate reader checks these examples against the documented file format. This test covers the listed examples only.
            </Proof>
          )}
        </div>
      )}
    </>
  );
}

const list = (parts: string[]) => parts.join(" and ");

function Source({ meta, files }: { meta: { cpu: string | null; platform: string | null; timestamp: string | null; git_sha: string | null; rustc: string | null }; files: [label: string, href: string][] }) {
  const system = meta.platform === "win32" ? "Windows" : meta.platform === "darwin" ? "macOS" : meta.platform === "linux" ? "Linux" : meta.platform;
  return (
    <p className="px-1 text-xs leading-5 text-muted-foreground">
      Measured {meta.timestamp && `on ${formatDate(meta.timestamp)} `}with {meta.cpu?.trim() ?? "an unknown processor"} and {system}, {meta.rustc?.split(" (")[0] ?? "rustc unknown"}, revision {meta.git_sha?.slice(0, 8) ?? "unknown"}. Other work was running on this computer. Download{" "}
      {files.map(([label, href], i) => (
        <span key={href}>
          {i > 0 && ", "}
          <a href={href} download className="underline underline-offset-4 hover:text-foreground">
            {label.toLowerCase()}
          </a>
        </span>
      ))}
      .
    </p>
  );
}

/** One square for each check. */
function Proof({ title, good, of, file, children }: { title: string; good: number; of: number; file: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-medium tracking-tight text-balance">{title}</h3>
      <div aria-hidden="true" className="mt-3 flex flex-wrap gap-1">
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className={cn("size-3 rounded-[2.5px]", i < good ? "bg-foreground/70" : "bg-destructive")} />
        ))}
      </div>
      <p className="mt-3 max-w-[64ch] text-sm leading-6 text-pretty text-muted-foreground">
        {children}{" "}
        <a href={file} download className="underline underline-offset-4 hover:text-foreground">
          Download the list
        </a>
      </p>
    </div>
  );
}

/** Scientific findings are maintained by the approved research catalog. */
export function Research() {
  return (
    <aside className="rounded-2xl border border-border px-5 py-6 sm:px-7">
      <h3 className="text-lg font-semibold tracking-tight">Looking for the research?</h3>
      <p className="mt-2 max-w-[64ch] text-sm leading-6 text-pretty text-muted-foreground">
        The studies use different inputs and methods. They have no weight in these comparisons.{" "}
        <a className="underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground" href="/research">
          Explore the research archive
        </a>
      </p>
    </aside>
  );
}
