import { loadBenchmarkHighlights } from "@/lib/benchmarks";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Suspense } from "react";
import {
  ArrowRight,
  Boxes,
  Check,
  GitBranch,
  Network,
  Play,
  Waypoints,
} from "lucide-react";

import { BenchmarksHighlights } from "@/components/benchmarks-highlights";
import { CinemaDeck, CliInstallCapsule } from "@/components/cinema-deck";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { GithubIcon } from "@/components/icons/github-icon";
import { StatusPill } from "@/components/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CURRENT_CAPABILITIES,
  CURRENT_LIMITATIONS,
  MEASURED_BENCHMARKS,
  PRODUCT_LAYERS,
  PRODUCT_MILESTONES,
  PRODUCT_POSITIONING,
} from "@/lib/product-story";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Dits - Cinematic Local-First Version Control for Media & Assets",
  description:
    "Open, local-first version control for cinema, virtual production, game worlds, and large binary pipelines. Exact FastCDC + BLAKE3 history locally today; explainable media graphs next.",
  canonical: "https://dits.byronwade.com",
});

const layerIcons = [GitBranch, Boxes, Waypoints, Network] as const;

const TELEMETRY_STRIP = [
  {
    value: "4,557 MiB/s",
    label: "BLAKE3 content hashing",
    source: "1 MiB · Ryzen 9 5950X",
  },
  {
    value: "572 MiB/s",
    label: "FastCDC stream chunking",
    source: "32 MiB · win32 x64",
  },
  {
    value: "76.3×",
    label: "DITSPACK v1 (Experimental)",
    source: "2,000 × 8 KiB vs loose fsync",
  },
  {
    value: "25 / 25",
    label: "Format v1 Level 0 vectors",
    source: "Standalone JS verifier",
  },
] as const;

function HomePage() {
  const { run, history } = Route.useLoaderData();
  const [layer0, layer1, layer2, layer3] = PRODUCT_LAYERS;
  const Icon0 = layerIcons[0];
  const Icon1 = layerIcons[1];
  const Icon2 = layerIcons[2];
  const Icon3 = layerIcons[3];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="pt-16">
        {/* 1. Asymmetric Widescreen Darkroom Hero */}
        <section className="cinema-stage cinema-grain relative overflow-hidden border-b border-border/70">
          {/* Atmospheric virtual-production stage backdrop */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src="/cinema/stage-volume.jpg"
              alt=""
              className="h-full w-full object-cover object-center opacity-[0.22] dark:opacity-[0.28]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-background via-background/88 to-background/60" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/70" />
          </div>

          <div className="container relative z-10 py-14 sm:py-16 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <div className="cinema-enter flex flex-wrap items-center gap-2">
                  <StatusPill tone="warning">{PRODUCT_POSITIONING.version}</StatusPill>
                  <Badge variant="outline" className="timecode text-[10px]">
                    LOCAL-FIRST
                  </Badge>
                </div>

                <h1 className="cinema-enter cinema-enter-delay-1 mt-5 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl xl:text-[3.65rem] xl:leading-[1.06]">
                  Version the source.{" "}
                  <span className="text-brand">Explain every result.</span>
                </h1>

                <p className="cinema-enter cinema-enter-delay-2 mt-5 max-w-[46ch] text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
                  {PRODUCT_POSITIONING.category} Exact FastCDC and BLAKE3 history runs locally
                  today; explainable media graphs follow.
                </p>

                <div className="cinema-enter cinema-enter-delay-3 mt-7 flex flex-wrap items-center gap-3">
                  <Button
                    size="lg"
                    className="cinema-press bg-brand text-brand-foreground hover:bg-brand/90"
                    render={<Link to="/docs/getting-started" aria-label="Try the local alpha" preload={false} />}
                  >
                    Try the local alpha
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="cinema-press bg-background/60 backdrop-blur-sm"
                    render={<Link to="/playground" aria-label="Launch WASM engine" preload={false} />}
                  >
                    <Play data-icon="inline-start" />
                    Launch WASM engine
                  </Button>
                </div>

                <div className="cinema-enter cinema-enter-delay-3 mt-6">
                  <CliInstallCapsule />
                  <p className="mt-2.5 text-xs text-muted-foreground">
                    Evaluate on disposable or backed-up files.{" "}
                    <Link to="/docs/installation" className="underline underline-offset-4 hover:text-foreground">
                      Platform matrix &amp; source build
                    </Link>
                  </p>
                </div>
              </div>

              <div className="cinema-enter cinema-enter-delay-2 lg:col-span-7">
                <CinemaDeck />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Full-bleed Darkroom Telemetry Strip */}
        <section
          aria-label="Measured local benchmark highlights"
          className="border-b border-border/70 bg-card/60 backdrop-blur-sm"
        >
          <div className="container py-8">
            <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-[repeat(4,1fr)_auto] lg:items-center">
              {TELEMETRY_STRIP.map((metric) => (
                <div key={metric.label} className="space-y-1">
                  <div className="timecode text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {metric.value}
                  </div>
                  <div className="text-xs font-medium text-foreground/90">{metric.label}</div>
                  <div className="timecode text-[10px] text-muted-foreground">{metric.source}</div>
                </div>
              ))}
              <div className="col-span-2 lg:col-span-1 lg:text-right">
                <Link
                  to="/benchmarks"
                  preload={false}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline underline-offset-4 whitespace-nowrap"
                >
                  Inspect raw JSON
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Asymmetric 4-Layer Architecture Bento */}
        <section className="container py-20 sm:py-24">
          <div className="max-w-2xl">
            <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-5xl">
              From exact bytes to explainable outputs
            </h2>
            <p className="mt-4 text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
              Trustworthy local storage ships first. Media structure, verified byte recipes, and
              transport-independent collaboration build strictly in that order.
            </p>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-12">
            {/* Lead widescreen visual tile: Exact source history */}
            <div className="cinema-bezel relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-8 lg:col-span-7">
              <img
                src="/cinema/stage-volume.jpg"
                alt="Curved micro-LED virtual production stage symbolizing exact source capture"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/35"
              />
              <div className="relative z-10 flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-brand/40 bg-brand/15 text-brand">
                  <Icon0 className="size-5" aria-hidden="true" />
                </span>
                <StatusPill tone="success">{layer0.status}</StatusPill>
              </div>
              <div className="relative z-10 mt-16 max-w-xl">
                <div className="timecode text-[11px] text-brand">LAYER 01</div>
                <h3 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {layer0.title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                  {layer0.description}
                </p>
                <div className="mt-5 flex flex-wrap gap-2 timecode text-[10px]">
                  <span className="rounded border border-border/80 bg-background/80 px-2.5 py-1 text-foreground">
                    dits init
                  </span>
                  <span className="rounded border border-border/80 bg-background/80 px-2.5 py-1 text-foreground">
                    dits add
                  </span>
                  <span className="rounded border border-border/80 bg-background/80 px-2.5 py-1 text-foreground">
                    dits commit
                  </span>
                  <span className="rounded border border-border/80 bg-background/80 px-2.5 py-1 text-foreground">
                    dits fsck
                  </span>
                </div>
              </div>
            </div>

            {/* Right column: Layer 02 & stacked Design layers */}
            <div className="grid gap-4 lg:col-span-5">
              <div className="cinema-bezel flex flex-col justify-between rounded-2xl p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                    <Icon1 className="size-5" aria-hidden="true" />
                  </span>
                  <Badge variant="secondary">{layer1.status}</Badge>
                </div>
                <div className="mt-6">
                  <div className="timecode text-[10px] text-muted-foreground">LAYER 02</div>
                  <h3 className="mt-1 text-xl font-semibold text-foreground">{layer1.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{layer1.description}</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {[
                  { layer: layer2, Icon: Icon2, num: "LAYER 03" },
                  { layer: layer3, Icon: Icon3, num: "LAYER 04" },
                ].map(({ layer, Icon, num }) => (
                  <div
                    key={layer.title}
                    className="rounded-2xl border border-dashed border-border bg-card/50 p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                        {layer.title}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {layer.status}
                      </Badge>
                    </div>
                    <div className="mt-1 timecode text-[10px] text-muted-foreground">{num}</div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {layer.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Optical Instrument Ledger: Available vs Boundaries */}
        <section className="border-y border-border/70 bg-muted/25">
          <div className="container py-20 sm:py-24">
            <div className="grid gap-12 lg:grid-cols-2">
              <div>
                <StatusPill tone="success" className="w-fit">Available locally</StatusPill>
                <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                  What runs on your workstation today
                </h2>
                <ul className="mt-6 divide-y divide-border/70 border-y border-border/70">
                  {CURRENT_CAPABILITIES.map((item) => (
                    <li key={item} className="flex items-start gap-3 py-3.5 text-sm leading-6">
                      <Check className="mt-1 size-4 shrink-0 text-brand" aria-hidden="true" />
                      <span className="text-foreground/95">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <StatusPill tone="warning" className="w-fit">Know before trying</StatusPill>
                <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                  Where the alpha frame stops
                </h2>
                <ul className="mt-6 divide-y divide-border/70 border-y border-border/70">
                  {CURRENT_LIMITATIONS.map((item) => (
                    <li key={item} className="flex items-start gap-3 py-3.5 text-sm leading-6">
                      <span
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-warning"
                        aria-hidden="true"
                      />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Reproducible Workstation Telemetry */}
        <section className="container py-20 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                A small evidence base we can reproduce
              </h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Every headline figure comes from a committed JSON artifact bundled directly into the
                Worker. Component throughput never masquerades as network or whole-studio speed.
              </p>
              <Button
                variant="outline"
                className="cinema-press mt-6"
                render={<Link to="/benchmarks" aria-label="See method and limitations" preload={false} />}
              >
                See method and limitations
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
            <Suspense
              fallback={
                <div className="grid gap-4 sm:grid-cols-3">
                  {MEASURED_BENCHMARKS.map((benchmark) => (
                    <Card key={benchmark.name} className="cinema-bezel rounded-xl">
                      <CardHeader>
                        <CardDescription>{benchmark.name}</CardDescription>
                        <CardTitle className="timecode text-xl">{benchmark.value}</CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground">
                        {benchmark.detail}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              }
            >
              <BenchmarksHighlights run={run} history={history} />
            </Suspense>
          </div>
        </section>

        {/* 6. Experimental Media Research Darkroom Feature */}
        <section className="cinema-stage cinema-grain border-y border-border/70 bg-card/40">
          <div className="container relative z-10 py-20 sm:py-24">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <StatusPill tone="warning">Experimental</StatusPill>
                <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
                  Structure-aware media versions
                </h2>
                <p className="mt-4 text-base leading-7 text-muted-foreground">
                  Measured on an experimental source build over synthetic and public inputs. Savings
                  depend strictly on the edit class and objects already held by the receiver.
                </p>
              </div>
              <Link
                to="/research"
                preload={false}
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand hover:underline underline-offset-4 whitespace-nowrap"
              >
                Explore Dits research
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <div className="cinema-bezel rounded-2xl p-6">
                <div className="timecode text-[11px] text-muted-foreground">
                  1 TB RAW MOVIE · +17 BRIGHTNESS
                </div>
                <div className="mt-3 timecode text-3xl font-semibold text-brand">98 bytes</div>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  A 16-frame loop formed 500,000 frames. Changing 500 GB of media bytes emitted
                  2,503 bytes of new objects and 3,576 loopback HTTP bytes when primed.
                </p>
              </div>
              <div className="cinema-bezel rounded-2xl p-6">
                <div className="timecode text-[11px] text-muted-foreground">
                  256 SEQUENTIAL LOCAL EDITS
                </div>
                <div className="mt-3 timecode text-3xl font-semibold text-foreground">
                  920,234 B
                </div>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Total loopback HTTP exchange across 256 updates after both repositories were
                  primed. Recipes totaled 29,184 bytes (median edit 0.426 s, sync 0.726 s).
                </p>
              </div>
              <div className="cinema-bezel rounded-2xl p-6">
                <div className="timecode text-[11px] text-muted-foreground">
                  RECORDED-MEDIA COHORT
                </div>
                <div className="mt-3 timecode text-3xl font-semibold text-foreground">
                  475 passed
                </div>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Byte checks passed across public camera, photo, speech, and 3D workflows. Generic
                  re-encodes still reported 0% chunk reuse and remain visible in{" "}
                  <Link to="/how-it-works" className="underline underline-offset-4 hover:text-foreground">
                    the limits
                  </Link>
                  .
                </p>
              </div>
            </div>

            <p className="mt-6 max-w-4xl text-xs leading-6 text-muted-foreground">
              Raw artifact:{" "}
              <a
                className="underline underline-offset-4 hover:text-foreground"
                href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Dits-evidence-checkpoint.zip"
              >
                December 26, 2026 evidence archive
              </a>{" "}
              (shared Linux Intel Xeon Platinum 8573C host).{" "}
              <a
                className="underline underline-offset-4 hover:text-foreground"
                href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Research-record.md"
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the media research record
              </a>
              .
            </p>
          </div>
        </section>

        {/* 7. 4-Gate Filmstrip Roadmap */}
        <section className="container py-20 sm:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Safety before scale. Semantics before sync.
            </h2>
            <Button
              variant="outline"
              className="cinema-press shrink-0"
              render={<Link to="/docs/roadmap" aria-label="Explore the roadmap" preload={false} />}
            >
              Explore the roadmap
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>

          <div className="mt-10 grid gap-0 overflow-hidden rounded-2xl border border-border/80 md:grid-cols-4 md:divide-x divide-y md:divide-y-0 divide-border/80">
            {PRODUCT_MILESTONES.map((milestone, index) => (
              <div key={milestone.name} className="bg-card/60 p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="timecode text-xs text-brand">
                    GATE {String(index + 1).padStart(2, "0")}
                  </span>
                  <Badge variant={index === 0 ? "default" : "outline"} className="text-[10px]">
                    {milestone.state}
                  </Badge>
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{milestone.name}</h3>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">{milestone.summary}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 8. Widescreen Closing Stage */}
        <section className="container pb-24 pt-6 sm:pb-28">
          <div className="cinema-bezel cinema-reticle relative overflow-hidden rounded-3xl p-8 text-center sm:p-14">
            <img
              src="/cinema/grade-plate.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/95 via-background/80 to-background/85"
            />
            <div className="relative z-10 mx-auto max-w-2xl">
              <div className="timecode text-[11px] text-brand">
                OPEN SOURCE · APACHE-2.0 OR MIT
              </div>
              <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
                Help make large-asset history trustworthy
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-pretty text-sm leading-7 text-muted-foreground sm:text-base">
                The highest-value alpha contributions are real media fixtures, failure cases, format
                reviews, and reproducible workstation measurements.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Button
                  size="lg"
                  className="cinema-press bg-brand text-brand-foreground hover:bg-brand/90"
                  render={<Link to="/docs/getting-started" aria-label="Start locally" preload={false} />}
                >
                  Start locally
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="cinema-press bg-background/70"
                  render={
                    <a
                      href="https://github.com/byronwade/dits.byronwade.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Star Dits on GitHub"
                    />
                  }
                >
                  <GithubIcon data-icon="inline-start" />
                  Star Dits on GitHub
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute("/")({
  loader: () => loadBenchmarkHighlights(),
  head: () => toHead(metadata, "/"),
  component: HomePage,
});
