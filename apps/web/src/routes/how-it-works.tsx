import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  FileCheck2,
  Fingerprint,
  GitCommitHorizontal,
  Network,
  Waypoints,
} from "lucide-react";

import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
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
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "How Dits Works - Objects, History, and Media Graphs",
  description:
    "How the Dits local alpha slices large media with FastCDC, seals BLAKE3 manifests and commits, and builds toward explainable media derivation and verified sync.",
  canonical: "https://dits.byronwade.com/how-it-works",
});

const localFlow = [
  {
    icon: Boxes,
    title: "Chunk large content",
    description:
      "FastCDC chooses variable-size boundaries from the content, so a local insertion usually disturbs nearby chunks rather than every later offset.",
  },
  {
    icon: Fingerprint,
    title: "Address exact bytes",
    description:
      "BLAKE3 identifiers name stored content. Reads can verify that an object still matches the identity recorded by its manifest.",
  },
  {
    icon: GitCommitHorizontal,
    title: "Commit a project state",
    description:
      "Manifests and history connect paths to exact content while Git-shaped commands expose commits, branches, tags, diffs, merges, and checkout.",
  },
  {
    icon: FileCheck2,
    title: "Reconstruct and verify",
    description:
      "Checkout reassembles ordered chunks into exact local files. Verification and recovery behavior are being hardened before the format is frozen.",
  },
] as const;

function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="pt-16">
        <section className="cinema-stage cinema-grain border-b border-border/70">
          <div className="container relative z-10 py-20 sm:py-28">
            <div className="mx-auto max-w-4xl text-center">
              <StatusPill tone="warning">Local alpha</StatusPill>
              <h1 className="mt-5 text-balance text-4xl font-bold tracking-tight sm:text-6xl">
                Exact history first. Explainable media next.
              </h1>
              <p className="mx-auto mt-6 max-w-3xl text-pretty text-lg leading-8 text-muted-foreground">
                Dits separates the storage foundation that works locally from the
                semantic and collaboration layers that still need proof.
              </p>
            </div>
          </div>
        </section>

        <section className="container py-20 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="secondary">Current local path</Badge>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
              From a working file to a verifiable snapshot
            </h2>
          </div>
          <ol className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-2 xl:grid-cols-4">
            {localFlow.map((step, index) => (
              <li key={step.title} className="list-none">
                <Card className="cinema-bezel h-full rounded-2xl">
                  <CardHeader>
                    <div className="mb-3 flex items-center justify-between">
                      <step.icon className="size-6 text-brand" aria-hidden="true" />
                      <Badge variant="outline" className="timecode text-[10px]">
                        STAGE 0{index + 1}
                      </Badge>
                    </div>
                    <CardTitle>{step.title}</CardTitle>
                    <CardDescription>{step.description}</CardDescription>
                  </CardHeader>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-border bg-muted/30">
          <div className="container py-20 sm:py-24">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <Waypoints className="mb-3 size-7 text-brand" aria-hidden="true" />
                  <StatusPill tone="warning" className="w-fit">Experimental</StatusPill>
                  <CardTitle className="mt-2 text-2xl">Represent the pipeline, not only its exports</CardTitle>
                  <CardDescription className="text-base leading-7">
                    FACR, photo edit logs, dependency records, project structure,
                    and renditions explore a graph that links immutable sources to
                    explicit decisions and derived outputs.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-6 text-muted-foreground">
                    This model must preserve the difference between an exact source,
                    a deterministic rendition, and an approximate or perceptual
                    representation. It is not yet a stable cross-tool format.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <Network className="mb-3 size-7 text-brand" aria-hidden="true" />
                  <StatusPill tone="neutral" className="w-fit">Roadmap</StatusPill>
                  <CardTitle className="mt-2 text-2xl">Exchange verified objects safely</CardTitle>
                  <CardDescription className="text-base leading-7">
                    A future remote protocol will negotiate missing objects,
                    verify every import, resume interruption, update refs
                    atomically, and enforce identity and authorization.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Compatible source builds can receive one branch by
                    fast-forward from a trusted local or HTTP(S) source.
                    This is experimental. Network push, standalone fetch,
                    network clone and P2P transfer are disabled. A general
                    protocol still needs conformance, authentication and
                    recovery tests.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="container py-20 sm:py-24">
          <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_0.8fr] lg:items-center">
            <div>
              <Badge variant="outline">Important boundary</Badge>
              <h2 className="mt-4 text-3xl font-bold tracking-tight">
                Chunk reuse is not the same as understanding an edit
              </h2>
              <p className="mt-5 leading-7 text-muted-foreground">
                A full media re-encode can alter nearly every byte even when the
                visible change is small. Generic chunking cannot reconstruct
                artistic intent. Dits must capture explicit edit decisions or
                imported timeline data where possible and retain final bytes when
                exact archival recovery requires them.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <p className="text-sm font-medium">The durable rule</p>
              <p className="mt-3 text-xl font-semibold leading-8">
                Never confuse a proxy, decoded frame, or perceptual match with the
                exact archival source.
              </p>
            </div>
          </div>
        </section>

        <section className="border-y border-border">
          <div className="container py-20 sm:py-24">
            <div className="mx-auto max-w-3xl text-center">
              <StatusPill tone="warning">Experimental</StatusPill>
              <h2 className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
                Rebuilding a media version from a shared source
              </h2>
              <p className="mt-5 text-pretty text-lg leading-8 text-muted-foreground">
                A verified byte recipe describes an exact result relative to an
                immutable source. Readers check size limits and the full file
                digest. These results come from an experimental source build.
              </p>
            </div>
            <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>1 TB raw movie, +17 brightness</CardTitle>
                  <CardDescription>
                    500,000 frames drawn from a loop of 16 source frames.
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  The change affected 500,000,000,000 media bytes. It used a
                  98-byte instruction, 2,503 bytes of new objects and 3,576 bytes
                  over loopback HTTP. On the same movie, seven lighting keys used
                  a 275-byte instruction for 489,183,694,421 changed bytes.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>256 updates on local peers</CardTitle>
                  <CardDescription>
                    Both repositories already held the source.
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  The 256 changes exchanged 920,234 HTTP bytes in total. The
                  recipes totaled 29,184 bytes. The median edit took 0.426 s
                  and the median sync took 0.726 s.
                </CardContent>
              </Card>
            </div>
            <div className="mx-auto mt-8 max-w-3xl space-y-4 text-sm leading-6 text-muted-foreground">
              <p>
                A standard video decoder can carry out a global brightness edit
                from a shared instruction inside a prepared MP4. Preparation takes
                time and space, requires compatible decoders and seekable MP4
                readers, and the current preparation path covers the video track
                alone.
              </p>
              <p>
                Early raw and Y4M trials failed time-based seeks. In a separate
                test, 475 workflows on public camera, photo, speech and 3D inputs
                passed the required byte checks. Some needed substantial new
                payloads. Decoding, verifying or exporting can require a full pass.
                The first transfer still needs the source.
              </p>
              <p>
                The{" "}
                <a className="underline" href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Dits-evidence-checkpoint.zip">
                  December 26, 2026 evidence archive
                </a>{" "}
                covers CPU tests on a shared Linux x86-64 host with an Intel
                Xeon Platinum 8573C. HTTP counts include both directions and
                headers on loopback. In a separate{" "}
                <a className="underline" href="https://github.com/byronwade/dits.byronwade.com/blob/9b2af4f4ab963b9f7b5f5f469fa2f549d5a323cd/benchmarks/comparative/latest.json">
                  June 3, 2026 comparison on an Apple M2 Pro
                </a>, generic chunking reported 0% deduplication for both a
                finished-clip re-export and a whole-clip color grade.
              </p>
            </div>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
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
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-card">
          <div className="container py-16 text-center">
            <h2 className="text-3xl font-bold tracking-tight">Inspect the design and its open questions</h2>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button render={<Link to="/docs/architecture" aria-label="Architecture guide"  preload={false} />}>
                Architecture guide
                <ArrowRight data-icon="inline-end" />
              </Button>
              <Button variant="outline" render={<Link to="/docs/roadmap" aria-label="Roadmap and gates"  preload={false} />}>
                Roadmap and gates
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute("/how-it-works")({
  head: () => toHead(metadata, "/how-it-works"),
  component: HowItWorksPage,
});
