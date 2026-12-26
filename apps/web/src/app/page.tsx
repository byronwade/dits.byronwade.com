import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Boxes,
  Check,
  GitBranch,
  HardDrive,
  Network,
  Scissors,
  Waypoints,
} from "lucide-react";

import { BenchmarksHighlights } from "@/components/benchmarks-highlights";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { GithubIcon } from "@/components/icons/github-icon";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusPill } from "@/components/status-pill";
import {
  CURRENT_CAPABILITIES,
  CURRENT_LIMITATIONS,
  MEASURED_BENCHMARKS,
  PRODUCT_COMPARISON,
  PRODUCT_LAYERS,
  PRODUCT_MILESTONES,
  PRODUCT_POSITIONING,
  WHAT_DITS_MAKES_POSSIBLE,
} from "@/lib/product-story";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Dits - Local-First Version Control for Media & Assets",
  description:
    "Dits is open, local-first version control for large media and asset pipelines. FastCDC chunks and BLAKE3 identities let you version multi-gigabyte files without duplicating whole copies. Evaluate the local alpha.",
  canonical: "https://dits.byronwade.com",
});

const layerIcons = [GitBranch, Boxes, Waypoints, Network];
const possibleIcons = [HardDrive, Scissors, GitBranch, Waypoints];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="pt-16">
        <section className="border-b border-border">
          <div className="container py-20 sm:py-28 lg:py-32">
            <div className="mx-auto max-w-4xl text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <StatusPill tone="warning">{PRODUCT_POSITIONING.version}</StatusPill>
                <Badge variant="secondary">Open source</Badge>
                <Badge variant="secondary">Local engine available</Badge>
                <Badge variant="outline">Remote collaboration: roadmap</Badge>
              </div>
              <h1 className="mt-7 text-balance text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
                {PRODUCT_POSITIONING.tagline}
              </h1>
              <p className="mx-auto mt-6 max-w-3xl text-pretty text-lg leading-8 text-muted-foreground sm:text-xl">
                {PRODUCT_POSITIONING.category} {PRODUCT_POSITIONING.description}
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button
                  size="lg"
                  render={<Link href="/docs/getting-started" aria-label="Try the local alpha" prefetch={false} />}
                >
                  Try the local alpha
                  <ArrowRight data-icon="inline-end" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  render={
                    <Link
                      href="https://github.com/byronwade/dits.byronwade.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Star Dits on GitHub"
                      prefetch={false}
                    />
                  }
                >
                  <GithubIcon data-icon="inline-start" />
                  Star Dits on GitHub
                </Button>
              </div>
              <div className="mx-auto mt-10 max-w-2xl rounded-2xl border border-border bg-card p-4 text-left shadow-card">
                <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="size-2 rounded-full bg-destructive" />
                  <span className="size-2 rounded-full bg-warning" />
                  <span className="size-2 rounded-full bg-success" />
                  <span className="ml-2">npm 0.1.7 · macOS, Linux, Windows</span>
                </div>
                <pre className="overflow-x-auto text-sm leading-7 text-foreground"><code>{`npm install -g @byronwade/dits
mkdir dits-evaluation && cd dits-evaluation
dits init
dits add .
dits commit -m "First exact snapshot"
dits log`}</code></pre>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Alpha software. The CLI reports v0.1.5. Install with{" "}
                <code>npm install -g @byronwade/dits</code>. Current npm release
                0.1.7 is prebuilt for macOS (Apple Silicon and Intel), Linux
                (x64 and arm64, glibc and musl), and Windows (x64 and arm64).
                Use a disposable or independently backed-up project.
              </p>
              <Link
                href="/docs/why-dits"
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
                prefetch={false}
              >
                Why this is not Git, LFS, Perforce, or a DAM
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="container py-20 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="outline">What this makes possible</Badge>
            <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
              Version huge binaries the way you already version code
            </h2>
            <p className="mt-5 text-pretty text-lg text-muted-foreground">
              Game assets, footage, caches, and other opaque files do not have
              to live beside Git, in LFS pointers, or as another whole copy per
              save. Dits keeps exact bytes, content-defined chunks, and a local
              commit graph in one repository.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {WHAT_DITS_MAKES_POSSIBLE.map((item, index) => {
              const Icon = possibleIcons[index];
              return (
                <Card key={item.title}>
                  <CardHeader>
                    <span className="mb-3 flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <CardTitle>{item.title}</CardTitle>
                    <CardDescription className="text-base leading-7">
                      {item.detail}
                    </CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border bg-muted/30">
          <div className="container py-20 sm:py-24">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="outline">Why Dits is different</Badge>
              <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
                Git copies the blob. LFS copies the object. Dits names the chunks.
              </h2>
              <p className="mt-5 text-pretty text-lg leading-8 text-muted-foreground">
                This is architecture, not a bake-off. There is no public
                end-to-end comparison against Git LFS, Xet, or Perforce yet.
                Xet already combines Git, CDC, CAS, and deduplication; those
                primitives are not Dits&apos;s unique claim. The bet is connecting
                exact history to explicit media structure.
              </p>
            </div>
            <div className="mx-auto mt-12 max-w-5xl overflow-x-auto rounded-2xl border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>System</TableHead>
                    <TableHead>How large files are stored</TableHead>
                    <TableHead>Collaboration today</TableHead>
                    <TableHead>What Dits does instead</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PRODUCT_COMPARISON.map((row) => (
                    <TableRow key={row.option}>
                      <TableCell className="font-medium">{row.option}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.stores}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.collaboration}
                      </TableCell>
                      <TableCell className="text-sm">{row.dits}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mx-auto mt-6 max-w-3xl text-center text-sm leading-6 text-muted-foreground">
              Measured component rates: BLAKE3 at 6,713.14 MiB/s on 1 MiB
              blocks, streaming FastCDC at 1,102.98 MiB/s on a 32 MiB input,
              and add+commit+checkout of that 32 MiB binary in 238.78 ms on a
              Linux Xeon (2026-08-04). Those are microbenchmarks, not media-scale
              or network claims. Throughput divides bytes by 1024 × 1024.
            </p>
          </div>
        </section>

        <section className="container py-20 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="outline">The model</Badge>
            <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
              From exact bytes to explainable outputs
            </h2>
            <p className="mt-5 text-pretty text-lg text-muted-foreground">
              Dits starts with trustworthy local history. Media structure, edit
              intent, derivation, and collaboration are added in that order.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {PRODUCT_LAYERS.map((layer, index) => {
              const Icon = layerIcons[index];
              return (
                <Card key={layer.title}>
                  <CardHeader>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <Badge variant="secondary">{layer.status}</Badge>
                    </div>
                    <CardTitle>{layer.title}</CardTitle>
                    <CardDescription>{layer.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border bg-muted/30">
          <div className="container py-20 sm:py-24">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-success/30">
                <CardHeader>
                  <StatusPill tone="success" className="w-fit">Available locally</StatusPill>
                  <CardTitle className="mt-2 text-2xl">What you can evaluate now</CardTitle>
                  <CardDescription>
                    The current claim is a local alpha, not a complete team platform.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {CURRENT_CAPABILITIES.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-6">
                        <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card className="border-warning/30">
                <CardHeader>
                  <StatusPill tone="warning" className="w-fit">Know before trying</StatusPill>
                  <CardTitle className="mt-2 text-2xl">The boundaries are part of the product</CardTitle>
                  <CardDescription>
                    A placeholder command or design page does not make a capability shipped.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {CURRENT_LIMITATIONS.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-6">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-warning" />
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
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <Badge variant="outline">Measured, not imagined</Badge>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                A small evidence base we can reproduce
              </h2>
              <p className="mt-5 leading-7 text-muted-foreground">
                Committed artifact numbers, loaded through Next.js Cache
                Components. Throughput is labeled MiB/s because the bench
                collector divides by 1024 × 1024. They do not establish
                media-scale, peak-memory, or network performance.
              </p>
              <Button
                variant="outline"
                className="mt-6"
                render={<Link href="/benchmarks" aria-label="See method and limitations" prefetch={false} />}
              >
                See method and limitations
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
            <Suspense
              fallback={
                <div className="grid gap-4 sm:grid-cols-3">
                  {MEASURED_BENCHMARKS.map((benchmark) => (
                    <Card key={benchmark.name}>
                      <CardHeader>
                        <CardDescription>{benchmark.name}</CardDescription>
                        <CardTitle className="text-xl">{benchmark.value}</CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground">
                        {benchmark.detail}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              }
            >
              <BenchmarksHighlights />
            </Suspense>
          </div>
        </section>

        <section className="border-y border-border bg-muted/30">
          <div className="container py-20 sm:py-24">
            <div className="mx-auto max-w-3xl text-center">
              <StatusPill tone="warning">Experimental</StatusPill>
              <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
                Structure-aware media versions
              </h2>
              <p className="mt-5 text-pretty text-lg leading-8 text-muted-foreground">
                Source-build evidence on synthetic or public fixtures. Not a
                released feature, and not a claim of priority over prior work.
              </p>
            </div>
            <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardDescription>1 TB raw movie, +17 brightness</CardDescription>
                  <CardTitle className="text-2xl">98-byte instruction</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  500,000,000,000 changed media bytes, 2,503 new objects, 3,576
                  HTTP bytes. The movie has 500,000 frames drawn from a loop of
                  16 source frames.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>256 sequential local changes</CardDescription>
                  <CardTitle className="text-2xl">920,234 HTTP bytes</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  Total for the 256 updates after both repositories were primed.
                  The 256 recipes totaled 29,184 bytes. Median edit 0.426 s,
                  median sync 0.726 s.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Recorded-media cohort</CardDescription>
                  <CardTitle className="text-2xl">475 cases passed</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  Public camera, photo, speech, and 3D inputs. Some cases
                  required substantial new payload. Generic chunking still
                  stored 0% reuse on a re-export and a whole-clip color grade.
                </CardContent>
              </Card>
            </div>
            <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 text-muted-foreground">
              A standard video decoder can carry out a global brightness edit
              from a shared instruction inside a prepared MP4. Preparation takes
              time and space, needs compatible decoders and seekable MP4 readers,
              and the current path covers the video track alone. Time-based seeks
              failed in early raw/Y4M tests. Arbitrary independent encodes can
              have almost no reusable bytes. A first transfer still needs the
              source. Recorded 26 December 2026 on a shared Linux x86-64 host
              (Intel Xeon Platinum 8573C). No user media was uploaded.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button
                variant="outline"
                render={
                  <Link
                    href="https://github.com/byronwade/dits.byronwade.com/blob/main/benchmarks/media/evidence/Research-record.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Read the research record"
                    prefetch={false}
                  />
                }
              >
                Research record
                <ArrowRight data-icon="inline-end" />
              </Button>
              <Button
                variant="outline"
                render={
                  <Link
                    href="https://github.com/byronwade/dits.byronwade.com/blob/main/RESEARCH.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Read the research agenda"
                    prefetch={false}
                  />
                }
              >
                Research agenda
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="container py-20 sm:py-24">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="outline">Dependency-ordered roadmap</Badge>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
                Safety before scale. Semantics before sync.
              </h2>
            </div>
            <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-2">
              {PRODUCT_MILESTONES.map((milestone, index) => (
                <Card key={milestone.name} size="sm">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-4">
                      <CardTitle>{index + 1}. {milestone.name}</CardTitle>
                      <Badge variant="secondary">{milestone.state}</Badge>
                    </div>
                    <CardDescription>{milestone.summary}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
            <div className="mt-8 text-center">
              <Button variant="outline" render={<Link href="/docs/roadmap" aria-label="Explore the roadmap" prefetch={false} />}>
                Explore the roadmap
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </section>

        <section className="container py-20 sm:py-28">
          <div className="mx-auto max-w-4xl rounded-3xl border border-border bg-card p-8 text-center shadow-card sm:p-12">
            <StatusPill tone="info">Open source · Apache-2.0 OR MIT</StatusPill>
            <h2 className="mt-5 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
              Help make large-asset history trustworthy
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-pretty text-muted-foreground">
              The most valuable alpha contributions are real fixtures, failure
              cases, format reviews, and reproducible workflow evidence.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" render={<Link href="/docs/getting-started" aria-label="Start locally" prefetch={false} />}>
                Start locally
              </Button>
              <Button
                size="lg"
                variant="outline"
                render={
                  <Link
                    href="https://github.com/byronwade/dits.byronwade.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Star Dits on GitHub"
                    prefetch={false}
                  />
                }
              >
                <GithubIcon data-icon="inline-start" />
                Star Dits on GitHub
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
