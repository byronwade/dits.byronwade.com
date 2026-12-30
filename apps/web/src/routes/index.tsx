import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, GitBranch, Layers2, ScanLine, Terminal } from "lucide-react";

import { BenchmarksHighlights } from "@/components/benchmarks-highlights";
import { RecipeExperiment, ResearchHighlights } from "@/components/research-highlights";
import { SnapshotStory } from "@/components/snapshot-story";
import { CinemaDeck } from "@/components/cinema-deck";
import { CliInstallCapsule } from "@/components/cli-install";
import { MarketingPage, TextLink } from "@/components/marketing";
import { Button } from "@/components/ui/button";
import { loadHomeEvidence } from "@/lib/benchmarks";
import { toHead, type PageMetadata } from "@/lib/metadata";
import { PRODUCT_POSITIONING } from "@/lib/product-story";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: PageMetadata = genMeta({
  title: "Dits - Cinematic Local-First Version Control for Media & Assets",
  description:
    "Open, local-first version control for cinema, virtual production, game worlds, and large binary pipelines. Exact FastCDC + BLAKE3 history locally today; explainable media graphs next.",
  canonical: "https://dits.byronwade.com",
});

function HomePage() {
  const evidence = Route.useLoaderData();
  return (
    <MarketingPage>
      <section className="stage" aria-labelledby="stage-title">
        <img
          src="/cinema/stage-volume.jpg"
          alt="A cinema camera facing a virtual production stage with a rocky coastline"
          width={1344}
          height={756}
          fetchPriority="high"
          className="stage-image"
        />
        <div className="site-width stage-content">
          <Link to="/docs/roadmap" preload={false} className="stage-version">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
            Dits {PRODUCT_POSITIONING.version}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
          <h1 id="stage-title">
            Version control
            <br /> for large media.
          </h1>
          <p className="stage-lede">
            Keep a trailer and a director’s cut in one local history. Dits tracks footage, edits and code
            together and reuses the pieces they share.
          </p>
          <div className="stage-actions flex flex-wrap items-center gap-3">
            <Button
              className="action-button stage-primary"
              render={<Link to="/docs/getting-started" preload={false} />}
            >
              Get started <ArrowRight data-icon="inline-end" />
            </Button>
            <Button
              variant="outline"
              className="action-button stage-secondary"
              render={<Link to="/playground" preload={false} />}
            >
              <Terminal data-icon="inline-start" /> Try in browser
            </Button>
          </div>
          <p className="stage-warning">Alpha software. Test on a copy and verify restored files.</p>
        </div>
      </section>

      <section
        id="features"
        className="site-width feature-row"
        aria-label="What you can do with the Dits alpha"
      >
        <div>
          <GitBranch aria-hidden="true" />
          <h2>Branch the whole project.</h2>
          <p>
            Try a shorter cut. One commit can keep the footage, color settings and render script together,
            even offline.
          </p>
          <a className="text-link" href="#versions">
            Explore a cut <ArrowRight aria-hidden="true" />
          </a>
        </div>
        <div>
          <Layers2 aria-hidden="true" />
          <h2>Reuse matching pieces.</h2>
          <p>
            {evidence.example ? (
              <>
                A metadata edit to a 16 MiB MP4 test file added{" "}
                <strong>{evidence.example.bytes.toLocaleString("en-US")} bytes</strong> to the object store.
                The media stayed the same.
              </>
            ) : (
              "Dits can separate a supported MP4’s metadata from its media. A metadata change can leave the underlying footage intact."
            )}
          </p>
          <a className="text-link" href="#benchmarks">
            See measured storage <ArrowRight aria-hidden="true" />
          </a>
        </div>
        <div>
          <ScanLine aria-hidden="true" />
          <h2>Check the original bytes.</h2>
          <p>
            Two exports can look identical and contain different data. Dits checks the fingerprint of each
            object it reads.
          </p>
          <TextLink to="/docs/getting-started">Verify a restore</TextLink>
        </div>
      </section>

      <section className="site-width chapter edit-story" aria-labelledby="edit-title">
        <div>
          <p className="section-label">How Dits works</p>
          <h2 id="edit-title" className="section-title">
            How much of a file really changed?
          </h2>
          <p className="page-lede">
            Dits splits large files into pieces called chunks. The cuts follow the contents, so even if the
            bytes move, Dits can recognize a chunk it already has. Try an insert, a metadata edit and a
            fresh export.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5">
            <TextLink to="/how-it-works">Follow a file through Dits</TextLink>
            <a className="text-link" href="#research">
              Read the studies <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
        <CinemaDeck />
      </section>

      <BenchmarksHighlights evidence={evidence} />
      <SnapshotStory />
      <RecipeExperiment />
      <ResearchHighlights entries={evidence.research} />

      <section className="site-width chapter grid items-center gap-8 border-t border-border lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="section-label">Open source · Apache-2.0 or MIT</p>
          <h2 className="section-title">Start with a copy.</h2>
          <p className="page-lede">
            Try the CLI on a disposable or independently backed-up project. Your history stays on your
            machine. No account required.
          </p>
        </div>
        <div>
          <CliInstallCapsule />
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The npm package supports Apple silicon Macs and Windows x64.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <TextLink to="/download">Installation options</TextLink>
            <TextLink to="/community">Contribute to Dits</TextLink>
          </div>
        </div>
      </section>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/")({
  loader: () => loadHomeEvidence(),
  head: () => toHead(metadata, "/"),
  component: HomePage,
});
