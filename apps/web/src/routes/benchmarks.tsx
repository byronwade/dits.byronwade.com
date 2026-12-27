import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { ArrowRight, Check, FlaskConical } from "lucide-react";

import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { StatusPill } from "@/components/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { loadLatestBenchmarks } from "@/lib/benchmarks";
import type { BenchmarkEntry } from "@/lib/benchmarks-types";
import { MEASURED_BENCHMARKS } from "@/lib/product-story";
import { generateMetadata as genMeta } from "@/lib/seo";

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
    return `${entry.value.toLocaleString(undefined, { maximumFractionDigits: 2 })} MiB/s`;
  }
  if (entry.unit === "ops_per_s") {
    return `${entry.value.toLocaleString(undefined, { maximumFractionDigits: 0 })} ops/s`;
  }
  if (entry.unit === "ms") {
    return `${entry.value.toLocaleString(undefined, { maximumFractionDigits: 2 })} ms`;
  }
  if (entry.unit === "chunks") {
    return `${entry.value.toLocaleString(undefined, { maximumFractionDigits: 0 })} chunks`;
  }
  if (entry.unit === "bytes") {
    return `${entry.value.toLocaleString(undefined, { maximumFractionDigits: 0 })} B`;
  }
  return String(entry.value);
}

function formatBytes(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(2)} MiB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${value.toLocaleString()} B`;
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

function FallbackBenchmarkCards() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {MEASURED_BENCHMARKS.map((benchmark) => (
        <Card key={benchmark.name}>
          <CardHeader>
            <CardDescription>{benchmark.name}</CardDescription>
            <CardTitle className="text-2xl">{benchmark.value}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {benchmark.detail}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function CachedBenchmarkCards() {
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

  if (highlights.length === 0) {
    return <FallbackBenchmarkCards />;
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

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {highlights.map((benchmark) => (
          <Card key={benchmark.name}>
            <CardHeader>
              <CardDescription>{benchmark.name}</CardDescription>
              <CardTitle className="text-2xl">{formatValue(benchmark)}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {formatDetail(benchmark)}
            </CardContent>
          </Card>
        ))}
      </div>
      <Callout type="note" title="Measurement environment" className="mt-6">
        {machine || "See artifact meta"}, {run?.meta.rustc ?? "rustc unknown"}, commit
        <code> {sha}</code> · recorded {when}. On Windows, <code>atomic::write_out</code> calls
        per-chunk <code>sync_all()</code> (NTFS durability barrier), so loose-chunk ingest latency
        exceeds Linux batched directory flush runs stored in{" "}
        <a className="underline" href="/benchmarks/history.json" download>history.json</a>.{" "}
        <a className="underline" href="/benchmarks/latest.json" download>Download latest.json</a>
      </Callout>

      <div className="mt-10 cinema-bezel overflow-x-auto rounded-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Benchmark</th>
              <th className="px-4 py-3">Suite</th>
              <th className="px-4 py-3 text-right">Measured value</th>
              <th className="px-4 py-3 text-right">Iters</th>
              <th className="px-4 py-3 text-right">Payload</th>
              <th className="px-4 py-3 text-right">Total ms</th>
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

      {activeComp && activeComp.records.length > 0 && (
        <div className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Measured media workloads</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {activeComp.meta.machine} · commit <code>{activeComp.meta.git_sha.slice(0, 12)}</code> ·{" "}
                {activeComp.meta.generated_at.slice(0, 10)} · includes honest 0% generic-chunking cases.
              </p>
            </div>
            <a className="text-sm underline" href={activeCompPath} download>
              Download comparative JSON
            </a>
          </div>
          <div className="mt-4 overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Workload</th>
                  <th className="px-4 py-3">Tool</th>
                  <th className="px-4 py-3 text-right">Dataset</th>
                  <th className="px-4 py-3 text-right">Stored</th>
                  <th className="px-4 py-3 text-right">Dedup %</th>
                  <th className="px-4 py-3 text-right">Wall ms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {activeComp.records.filter((r) => r.available).map((rec) => (
                  <tr key={`${rec.workload}:${rec.tool}`}>
                    <td className="px-4 py-2.5 font-medium">{rec.workload_label}</td>
                    <td className="px-4 py-2.5 text-muted-foreground"><code>{rec.tool}</code></td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatBytes(rec.dataset.bytes || null)}</td>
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
        </div>
      )}

      {packReport && packReport.workloads.length > 0 && (
        <div className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold tracking-tight">
                  Windows NTFS durability &amp; Packfile v1 (DITSPACK)
                </h2>
                <StatusPill tone="warning">Experimental</StatusPill>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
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
          <div className="mt-4 overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Workload</th>
                  <th className="px-4 py-3">Storage mode</th>
                  <th className="px-4 py-3 text-right">fsyncs</th>
                  <th className="px-4 py-3 text-right">Median ms</th>
                  <th className="px-4 py-3 text-right">MiB/s</th>
                  <th className="px-4 py-3 text-right">Disk bytes</th>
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
                        {m.fsync_calls.toLocaleString()}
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
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {packReport.workloads.map((wl) => (
              <Card key={`summary:${wl.workload}`}>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-muted-foreground">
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
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {(mediaMatrix || formatReport) && (
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {mediaMatrix && (
            <Card>
              <CardHeader>
                <CardDescription>Golden media conformance matrix</CardDescription>
                <CardTitle className="text-2xl">
                  {mediaMatrix.summary.total} fixtures verified
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  {mediaMatrix.summary.split_mp4} split-MP4 ·{" "}
                  {mediaMatrix.summary.opaque_fallback} opaque fallback ·{" "}
                  {mediaMatrix.summary.malformed_safe} malformed safely rejected ·{" "}
                  {mediaMatrix.summary.byte_exact} byte-exact contracts.
                </p>
                <a className="underline" href="/benchmarks/media-support-matrix.json" download>
                  Download media-support-matrix.json
                </a>
              </CardContent>
            </Card>
          )}
          {formatReport && (
            <Card>
              <CardHeader>
                <CardDescription>Repository Format v{formatReport.format_version} Level 0 verifier</CardDescription>
                <CardTitle className="text-2xl">
                  {formatReport.summary.passed}/{formatReport.summary.total} vectors passed
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  {formatReport.summary.envelopes} envelopes ·{" "}
                  {formatReport.summary.commits} commits ·{" "}
                  {formatReport.summary.manifests} manifests ·{" "}
                  {formatReport.summary.format_configs} format configs.
                </p>
                <a className="underline" href="/benchmarks/format-v1-report.json" download>
                  Download format-v1-report.json
                </a>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </>
  );
}

function BenchmarksPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="pt-16">
        <section className="cinema-stage cinema-grain border-b border-border/70">
          <div className="container relative z-10 py-20 sm:py-28">
            <div className="mx-auto max-w-4xl text-center">
              <StatusPill tone="info">Committed benchmark record</StatusPill>
              <h1 className="mt-5 text-balance text-4xl font-bold tracking-tight sm:text-6xl">
                Performance evidence, with the boundaries attached
              </h1>
              <p className="mx-auto mt-6 max-w-3xl text-pretty text-lg leading-8 text-muted-foreground">
                Results include component throughput and a bounded local
                add/commit/checkout path. They are not a claim about remotes,
                packfiles, VFS latency, or competitive media workflows.
              </p>
            </div>
          </div>
        </section>

        <section className="container py-16 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <Suspense fallback={<FallbackBenchmarkCards />}>
              <CachedBenchmarkCards />
            </Suspense>
          </div>
        </section>

        <section className="border-y border-border bg-muted/30">
          <div className="container py-20 sm:py-24">
            <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <Badge variant="outline">Still needed</Badge>
                <h2 className="mt-4 text-3xl font-bold tracking-tight">
                  What remains to measure
                </h2>
                <p className="mt-5 leading-7 text-muted-foreground">
                  These timings cover local operations. Measure peak memory, cold
                  and warm caches, and fidelity across more real media. The
                  experimental receiver has results on controlled fixtures.
                  Production network performance remains unmeasured.
                </p>
              </div>
              <Card>
                <CardHeader>
                  <FlaskConical className="mb-2 size-6 text-brand" aria-hidden="true" />
                  <CardTitle>Required end-to-end suite</CardTitle>
                  <CardDescription>
                    A result is publishable only when its inputs, method, machine,
                    code version, raw artifact, and failures are visible.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {requiredSuite.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-6">
                        <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="container py-20 sm:py-24">
          <div className="mx-auto max-w-3xl">
            <StatusPill tone="warning">Experimental</StatusPill>
            <h2 className="mt-4 text-3xl font-bold tracking-tight">
              Structure-aware media research
            </h2>
            <p className="mt-5 leading-7 text-muted-foreground">
              The{" "}
              <a className="underline" href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Dits-evidence-checkpoint.zip">
                December 26, 2026 evidence archive
              </a>{" "}
              records source builds on a shared Linux x86-64 host with an
              Intel Xeon Platinum 8573C. Tests used synthetic or public inputs.
              HTTP counts include both directions and headers on loopback.
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground">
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
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button
                variant="outline"
                render={
                  <a href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Research-record.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Read the research record" />
                }
              >
                Research record
                <ArrowRight data-icon="inline-end" />
              </Button>
              <Button
                variant="outline"
                render={
                  <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/RESEARCH.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Read the research agenda" />
                }
              >
                Research agenda
              </Button>
            </div>
          </div>
        </section>

        <section className="container py-16 text-center">
          <h2 className="text-3xl font-bold tracking-tight">Reproduce before you repeat</h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
            For the CLI and Node benchmarks, run{" "}
            <code className="rounded bg-muted px-1.5 py-0.5">npm run bench</code>{" "}
            in a disposable checkout. This writes benchmark summaries.
            The media experiments use the separate records linked above.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              render={
                <a
                  href="https://github.com/byronwade/dits.byronwade.com/blob/main/benchmarks/latest.json"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View raw results"
                />
              }
            >
              View raw results
              <ArrowRight data-icon="inline-end" />
            </Button>
            <Button
              variant="outline"
              render={<Link to="/docs/roadmap" aria-label="See the evidence roadmap" />}
            >
              See the evidence roadmap
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute("/benchmarks")({
  loader: () => loadLatestBenchmarks(),
  head: () => toHead(metadata, "/benchmarks"),
  component: BenchmarksPage,
});
