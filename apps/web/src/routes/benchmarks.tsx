import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep } from "@/components/marketing";
import { ArrowUpRight, Download } from "lucide-react";
import { StatusPill } from "@/components/status-pill";
import { Callout } from "@/components/ui/callout";
import { EditComparison } from "@/components/benchmarks-highlights";
import { mediaEdits } from "@/lib/home-evidence";
import { loadLatestBenchmarks } from "@/lib/benchmarks";
import type { BenchmarkEntry, ComparativeRun } from "@/lib/benchmarks-types";

export const metadata: Metadata = genMeta({
  title: "Dits Benchmarks - Reproducible Performance Evidence",
  description:
    "Measured Dits component and local repository benchmarks, their environment and limitations, and the evidence still needed.",
  canonical: "https://dits.byronwade.com/benchmarks",
});

const requiredSuite = [
  "A public corpus with generated fixtures and documented real-file characteristics",
  "Controlled append, insertion, metadata, trim, reorder, and opaque re-encode edits",
  "Add, commit, checkout, branch switch, integrity, and recovery operations at media scale",
  "Wall time, CPU, memory, bytes read and written, and object-store growth",
  "Cold and warm cache conditions plus byte-fidelity checks",
  "Equivalent workloads for Git LFS, Xet, and relevant studio systems",
] as const;

const highlightNames = [
  "BLAKE3 hash (1 MiB)",
  "FastCDC stream (32 MiB)",
  "FastCDC chunk (32 MiB)",
  "add+commit+checkout 32 MiB",
  "add 32 MiB binary throughput",
] as const;

function formatValue(entry: BenchmarkEntry): string {
  if (entry.unit === "mb_per_s") {
    return `${entry.value.toLocaleString("en-US", { maximumFractionDigits: 2 })} MiB/s`;
  }
  if (entry.unit === "ops_per_s") {
    return `${entry.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} ops/s`;
  }
  if (entry.unit === "ms") {
    return `${entry.value.toLocaleString("en-US", { maximumFractionDigits: 2 })} ms`;
  }
  if (entry.unit === "chunks") {
    return `${entry.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} chunks`;
  }
  if (entry.unit === "bytes") {
    return `${entry.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} B`;
  }
  return String(entry.value);
}

function formatBytes(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(2)} MiB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${value.toLocaleString("en-US")} B`;
}

function formatDetail(entry: BenchmarkEntry): string {
  const parts: string[] = [entry.suite];
  if (entry.bytes_per_iter) {
    const mib = entry.bytes_per_iter / (1024 * 1024);
    parts.push(
      Number.isInteger(mib) ? `${mib} MiB / iteration` : `${mib.toFixed(1)} MiB / iteration`,
    );
  }
  if (entry.iterations) {
    parts.push(`${entry.iterations} iteration${entry.iterations === 1 ? "" : "s"}`);
  }
  return parts.join(" · ");
}

function MediaComparison({ run, path }: { run: ComparativeRun; path: string }) {
  const recorded = mediaEdits(run);
  if (recorded.length === 0) return null;

  return (
    <section className="story-split media-comparison" aria-labelledby="comparison-heading">
      <div>
        <h2 id="comparison-heading" className="section-title">The edit matters.</h2>
        <p className="reading-copy">
          Each bar compares the space added by a second commit with the size of a full copy of the edited file.
          The metadata edit left the frames intact. Two fresh exports cost slightly more than a full copy once
          the repository recorded the new history.
        </p>
        <a className="text-link mt-3" href="#media">See all tools and workloads</a>
      </div>
      <figure className="min-w-0">
        <EditComparison edits={recorded} />
        <figcaption className="mt-6 text-sm leading-6 text-muted-foreground">
          Generic chunking · {run.meta.machine} · {run.meta.generated_at.slice(0, 10)} ·{" "}
          <code>{run.meta.git_sha.slice(0, 12)}</code> ·{" "}
          <a className="underline underline-offset-4" href={path} download>Raw comparison</a>
          <span className="mt-2 block">
            The chart uses the byte counts above to show both savings and overhead.
            The raw report rounds savings to a tenth of a percent and records overhead as 0% saved.
          </span>
        </figcaption>
      </figure>
    </section>
  );
}

function BenchmarkResults() {
  const { run, comparative, showcase, mediaMatrix, formatReport, packReport } = Route.useLoaderData();
  const byName = new Map((run?.results ?? []).map((r) => [r.name, r]));
  const highlights: BenchmarkEntry[] = [];
  for (const name of highlightNames) {
    const entry = byName.get(name);
    if (!entry) continue;
    if (name === "FastCDC chunk (32 MiB)" && byName.has("FastCDC stream (32 MiB)")) {
      continue;
    }
    highlights.push(entry);
    if (highlights.length >= 4) break;
  }

  const when = run?.meta.timestamp
    ? new Date(run.meta.timestamp).toISOString().slice(0, 10)
    : "uncommitted";
  const sha = run?.meta.git_sha ? run.meta.git_sha.slice(0, 12) : "unknown";
  const machine = [run?.meta.cpu, run?.meta.arch, run?.meta.platform]
    .filter(Boolean)
    .join(", ");
  const activeComp = comparative ?? showcase;
  const activeCompPath = comparative
    ? "/benchmarks/comparative/ci-latest.json"
    : "/benchmarks/comparative/latest.json";

  const hasMedia = activeComp?.records.some((row) => row.available);

  return (
    <>
      {activeComp && <MediaComparison run={activeComp} path={activeCompPath} />}
      {run?.results.length ? (
        <section className="story-split">
          <div>
            <h2 className="section-title">Local performance.</h2>
            <p className="reading-copy">
              {machine}. Measured on {when} at commit <code>{sha}</code>.
              MiB/s measures how much data the operation processed in one second.
              Milliseconds measure elapsed time. The full add, commit and checkout test
              includes work beyond hashing, such as writing files to disk.
            </p>
            <a className="text-link mt-4" href="/benchmarks/latest.json" download>
              Download results <Download className="size-4" aria-hidden="true" />
            </a>
          </div>
          <dl className="result-highlights">
            {(highlights.length ? highlights : run.results.slice(0, 4)).map((entry) => (
              <div key={entry.name}>
                <dt>
                  {entry.name}
                  <span className="mt-1 block text-sm text-muted-foreground">{formatDetail(entry)}</span>
                </dt>
                <dd className="step-title tabular-nums">{formatValue(entry)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : (
        <Callout type="note" title="Local measurements are unavailable">
          You can still inspect the{" "}
          <a href="/benchmarks/history.json" className="underline" download>recorded benchmark history</a>.
        </Callout>
      )}

      <nav aria-label="Benchmark sections" className="flex flex-wrap gap-x-7 border-y border-border py-2 text-sm font-medium">
        {!!run?.results.length && <a className="py-3 hover:underline" href="#core">All local results</a>}
        {hasMedia && <a className="py-3 hover:underline" href="#media">Media workloads</a>}
        {!!packReport?.workloads.length && <a className="py-3 hover:underline" href="#packfile">Packfiles</a>}
        <a className="py-3 hover:underline" href="#limits">Limitations</a>
        <a className="py-3 hover:underline" href="#experiments">Experiments</a>
      </nav>
      {!!run?.results.length && (
        <section id="core" className="result-section">
          <h2 className="step-title">All local results</h2>
          <p className="reading-copy">Each iteration repeats the named task on the listed payload.
            Compare rows only when the task, workload and units match.</p>
          <Callout type="note" title="Measurement environment" className="mt-6">
            {machine || "See artifact meta"}, {run?.meta.rustc ?? "rustc unknown"}, commit
            <code> {sha}</code> · recorded {when}. On Windows, <code>atomic::write_out</code> calls
            per-chunk <code>sync_all()</code> (NTFS durability barrier), so loose-chunk ingest latency
            exceeds Linux batched directory flush runs stored in{" "}
            <a className="underline" href="/benchmarks/history.json" download>history.json</a>.{" "}
            <a className="underline" href="/benchmarks/latest.json" download>Download latest.json</a>
          </Callout>

          <div className="result-table" tabIndex={0} role="region" aria-label="Local benchmarks">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">Benchmark</th>
                  <th scope="col" className="px-4 py-3">Suite</th>
                  <th scope="col" className="px-4 py-3 text-right">Measured value</th>
                  <th scope="col" className="px-4 py-3 text-right">Iterations</th>
                  <th scope="col" className="px-4 py-3 text-right">Payload</th>
                  <th scope="col" className="px-4 py-3 text-right">Total ms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(run?.results ?? []).map((entry) => (
                  <tr key={`${entry.suite}:${entry.name}`}>
                    <td className="px-4 py-2.5 font-medium">{entry.name}</td>
                    <td className="px-4 py-2.5 text-muted-foreground"><code>{entry.suite}</code></td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatValue(entry)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{entry.iterations ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatBytes(entry.bytes_per_iter ?? null)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                      {entry.elapsed_ms_total != null ? entry.elapsed_ms_total.toFixed(2) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {hasMedia && activeComp && (
        <section id="media" className="result-section">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="step-title">Measured media workloads</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {activeComp.meta.machine} · commit <code>{activeComp.meta.git_sha.slice(0, 12)}</code> ·{" "}
                {activeComp.meta.generated_at.slice(0, 10)} · includes cases with 0% deduplication.
              </p>
            </div>
            <a className="text-sm underline" href={activeCompPath} download>
              Download comparative JSON
            </a>
          </div>
          <p className="reading-copy" id="methodology">
            For the generic Dits tests we committed the first file, replaced it and committed again.
            Added bytes include new history and any increase in the staging index. We divide that growth
            by the edited file size and subtract the fraction from one to get the share avoided.
            The table preserves the rounded figures from the original report. For example, the metadata
            edit still added data even though the recorded saving rounds to 100%.
          </p>
          <p className="reading-copy">
            The generic method looks for identical chunks. The experimental FACR rows use
            a different representation with explicit frame references. A result on a trim
            cannot predict what will happen when you re-export the whole clip.
          </p>
          <div className="result-table" tabIndex={0} role="region" aria-label="Media comparisons">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">Workload</th>
                  <th scope="col" className="px-4 py-3">Tool</th>
                  <th scope="col" className="px-4 py-3 text-right">Dataset</th>
                  <th scope="col" className="px-4 py-3 text-right">Stored</th>
                  <th scope="col" className="px-4 py-3 text-right">Dedup %</th>
                  <th scope="col" className="px-4 py-3 text-right">Wall ms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {activeComp.records.filter((r) => r.available).map((rec) => (
                  <tr key={`${rec.workload}:${rec.tool}`}>
                    <td className="px-4 py-2.5 font-medium">{rec.workload_label}</td>
                    <td className="px-4 py-2.5 text-muted-foreground"><code>{rec.tool}</code></td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatBytes(rec.dataset.bytes ?? null)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatBytes(rec.metrics.stored_bytes)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {rec.metrics.dedup_pct != null ? `${rec.metrics.dedup_pct.toFixed(1)}%` : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                      {rec.metrics.wall_ms != null ? rec.metrics.wall_ms.toFixed(1) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {packReport && packReport.workloads.length > 0 && (
        <section id="packfile" className="result-section">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="step-title">
                  Windows NTFS durability &amp; Packfile v1 (DITSPACK)
                </h2>
                <StatusPill tone="warning">Experimental</StatusPill>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {packReport.meta.cpu}, {packReport.meta.arch}, {packReport.meta.platform} ·{" "}
                {packReport.meta.rustc} · commit{" "}
                <code>{packReport.meta.git_sha.slice(0, 12)}</code> ·{" "}
                {packReport.meta.timestamp.slice(0, 10)}. Loose objects remain the default store.
              </p>
            </div>
            <a className="text-sm underline" href="/benchmarks/packfile-durability.json" download>
              Download packfile-durability.json
            </a>
          </div>
          <div className="result-table" tabIndex={0} role="region" aria-label="Packfile comparisons">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">Workload</th>
                  <th scope="col" className="px-4 py-3">Storage mode</th>
                  <th scope="col" className="px-4 py-3 text-right">fsyncs</th>
                  <th scope="col" className="px-4 py-3 text-right">Median ms</th>
                  <th scope="col" className="px-4 py-3 text-right">MiB/s</th>
                  <th scope="col" className="px-4 py-3 text-right">Disk bytes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {packReport.workloads.flatMap((wl) =>
                  wl.modes.map((m) => (
                    <tr key={`${wl.workload}:${m.mode}`}>
                      <td className="px-4 py-2.5 font-medium">
                        <code>{wl.workload}</code>{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          ({wl.chunks} × {formatBytes(wl.chunk_bytes)})
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        <code>{m.mode}</code>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                        {m.fsync_calls.toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {m.wall_ms_median.toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {m.mib_per_s.toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                        {formatBytes(m.disk_bytes)}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {packReport.workloads.map((wl) => (
              <li key={`summary:${wl.workload}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-muted-foreground">
                  <span>
                    <code>{wl.workload}</code>:{" "}
                    <strong className="text-foreground">
                      {wl.speedup_vs_loose_fsync.toFixed(1)}× faster
                    </strong>{" "}
                    than per-chunk <code>sync_all()</code>
                  </span>
                  <span>
                    64 random reads: {wl.random_read_64_verified_ms.toFixed(2)} ms ·{" "}
                    <code>.idx</code> rebuild: {wl.index_rebuild_ms.toFixed(2)} ms
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(mediaMatrix || formatReport) && (
        <div className="result-section grid gap-10 md:grid-cols-2">
          {mediaMatrix && (
            <section>
              <h2 className="text-sm font-medium text-muted-foreground">Golden media conformance matrix</h2>
              <p className="step-title mt-3">
                  {mediaMatrix.summary.total} fixtures verified
              </p>
              <div className="mt-3 space-y-3 text-sm leading-6 text-muted-foreground">
                <p>
                  {mediaMatrix.summary.split_mp4} split-MP4 ·{" "}
                  {mediaMatrix.summary.opaque_fallback} opaque fallback ·{" "}
                  {mediaMatrix.summary.malformed_safe} malformed safely rejected ·{" "}
                  {mediaMatrix.summary.byte_exact} byte-exact contracts.
                </p>
                <a className="inline-block py-2 underline" href="/benchmarks/media-support-matrix.json" download>
                  Download media-support-matrix.json
                </a>
              </div>
            </section>
          )}
          {formatReport && (
            <section>
              <h2 className="text-sm font-medium text-muted-foreground">Repository Format v{formatReport.format_version} Level 0 verifier</h2>
              <p className="step-title mt-3">
                  {formatReport.summary.passed}/{formatReport.summary.total} vectors passed
              </p>
              <div className="mt-3 space-y-3 text-sm leading-6 text-muted-foreground">
                <p>
                  {formatReport.summary.envelopes} envelopes ·{" "}
                  {formatReport.summary.commits} commits ·{" "}
                  {formatReport.summary.manifests} manifests ·{" "}
                  {formatReport.summary.format_configs} format configs.
                </p>
                <a className="inline-block py-2 underline" href="/benchmarks/format-v1-report.json" download>
                  Download format-v1-report.json
                </a>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}

function BenchmarksPage() {
  return (
    <MarketingPage>
      <PageIntro label="Benchmarks" title="What the tests show.">
        See how fast Dits hashes, splits and restores files on specific machines.
        Each result belongs to one workload and one build.
      </PageIntro>
      <div className="site-width benchmark-results">
        <BenchmarkResults />
      </div>

      <section id="limits" className="site-width chapter story-split">
        <div>
          <h2 className="section-title">What remains to measure.</h2>
          <p className="reading-copy">
            These timings cover local operations. The experimental receiver has
            results on controlled fixtures. Production network performance remains unmeasured.
          </p>
        </div>
        <div>
          <h3 className="step-title">Requirements for a full comparison</h3>
          <p className="reading-copy">Each result needs a public record of the inputs, method, machine,
            code version, raw artifact and failures.</p>
          <ul className="mt-6 list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
            {requiredSuite.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </section>

      <section id="experiments" className="bg-muted/45">
        <div className="site-width story-split chapter">
          <div>
            <p className="section-label">Experimental</p>
            <h2 className="section-title">Structure-aware media research.</h2>
            <div className="mt-6 flex flex-wrap gap-x-6">
              <a className="text-link" href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Research-record.md">
                Research record <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
              <a className="text-link" href="https://github.com/byronwade/dits.byronwade.com/blob/main/RESEARCH.md">
                Research agenda <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div>
            <p className="leading-7 text-muted-foreground">
              The{" "}
              <a className="underline" href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Dits-evidence-checkpoint.zip">
                December 26, 2026 evidence archive
              </a>{" "}
              records source builds on a shared Linux x86-64 host with an
              Intel Xeon Platinum 8573C. Tests used synthetic or public inputs.
              HTTP counts include both directions and headers on loopback.
            </p>
            <ul className="mt-6 list-disc space-y-4 pl-5 leading-7 text-muted-foreground">
              <li>
                A brightness increase of 17 changed 500,000,000,000 media
                bytes in a 1 TB raw movie. A 98-byte instruction produced
                2,503 bytes of new objects and 3,576 HTTP bytes with the
                source already present. The movie repeated 16 frames to
                make 500,000 frames.
              </li>
              <li>
                With both repositories primed, 256 local changes to the movie
                exchanged 920,234 HTTP bytes. The recipes totaled 29,184 bytes.
              </li>
              <li>
                The required byte checks passed for 475 cases using public
                camera, photo, speech and 3D inputs. Some workflows required
                substantial new payloads.
              </li>
              <li>
                In a separate{" "}
                <a className="underline" href="https://github.com/byronwade/dits.byronwade.com/blob/9b2af4f4ab963b9f7b5f5f469fa2f549d5a323cd/benchmarks/comparative/latest.json">
                  June 3, 2026 comparison on an Apple M2 Pro
                </a>, generic chunking reported 0% deduplication on a
                finished-clip re-export and a whole-clip color grade.
              </li>
            </ul>
          </div>
        </div>
      </section>
      <NextStep title="Reproduce the results." to="/docs/roadmap" action="Read the roadmap">
        Run <code>npm run bench</code> in a disposable checkout to write CLI and Node benchmark summaries.
        The media experiments have separate records above.
      </NextStep>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/benchmarks")({
  loader: () => loadLatestBenchmarks(),
  head: () => toHead(metadata, "/benchmarks"),
  component: BenchmarksPage,
});
