import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Cpu } from "lucide-react";
import { GithubIcon } from "@/components/icons/github-icon";
import { generateMetadata as genMeta } from "@/lib/seo";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const PlaygroundClient = lazy(() => import("@/components/playground-client").then((module) => ({ default: module.PlaygroundClient })));

export const metadata: Metadata = genMeta({
  title: "Playground - Run the Dits Engine in Your Browser",
  description:
    "Use the Dits WebAssembly engine locally in your browser to inspect content-defined chunk identities and exact reuse across controlled edits.",
  canonical: "https://dits.byronwade.com/playground",
  keywords: [
    "dits playground",
    "content-defined chunking demo",
    "BLAKE3 demo",
    "deduplication demo",
    "webassembly version control",
  ],
  openGraph: {
    type: "website",
    images: [{ url: "/dits-social-preview.png", width: 1280, height: 640, alt: "Dits Playground" }],
  },
  twitter: { card: "summary_large_image" },
});

/**
 * Playground — runs the real Dits engine (dits-core) compiled to WebAssembly.
 * The interactive surface is a client component; the route supplies
 * metadata, the global chrome, and the static hero.
 *
 * AGENTS.md: main has skip-link target id; decorative icons aria-hidden.
 */
function PlaygroundPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main-content" className="cinema-stage cinema-grain flex-1 pt-[104px]" tabIndex={-1}>
        {/* Hero */}
        <section className="container relative z-10 pt-12 pb-8 md:pt-16" aria-labelledby="playground-heading">
          <div className="mx-auto max-w-4xl text-center">
            <Badge variant="outline" className="mb-4 gap-1.5">
              <Cpu className="size-3.5" aria-hidden="true" />
              Real engine · WebAssembly · runs locally
            </Badge>
            <h1 id="playground-heading" className="text-4xl font-bold tracking-tight md:text-6xl">
              Run the Dits engine{" "}
              <span className="text-brand">in your browser</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
              Drop a file or edit the text below. The actual Dits chunking and BLAKE3 hashing, the
              same code the CLI runs, executes on your data, in your browser, with nothing
              uploaded. Record a version, edit it, and inspect which exact chunk identities change.
            </p>
          </div>
        </section>

        {/* Interactive playground */}
        <section className="container relative z-10 pb-16 md:pb-24" aria-label="Interactive chunking playground">
          <div className="cinema-bezel mx-auto max-w-5xl overflow-hidden rounded-2xl p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3 text-[11px] timecode text-muted-foreground">
              <span className="inline-flex items-center gap-2 text-foreground">
                <span className="inline-block size-2 rounded-full bg-brand" aria-hidden="true" />
                LOCAL WASM ENGINE · DITS-CORE
              </span>
              <span>ZERO NETWORK UPLOAD</span>
            </div>
            <ClientOnly fallback={<p role="status">Loading the local playground…</p>}>
              <Suspense fallback={<p role="status">Loading the local playground…</p>}>
                <PlaygroundClient />
              </Suspense>
            </ClientOnly>
          </div>
        </section>

        {/* Footer CTA */}
        <section className="border-t bg-muted/50" aria-labelledby="play-cta-heading">
          <div className="container py-12 md:py-16">
            <div className="mx-auto max-w-3xl text-center">
              <h2 id="play-cta-heading" className="text-2xl md:text-3xl font-bold mb-3">
                Like what you see?
              </h2>
              <p className="text-muted-foreground mb-6">
                Read how it works, or install the CLI and run it on your real projects.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button render={<Link to="/how-it-works" aria-label="How it works"  preload={false} />}>How it works</Button>
                <Button variant="outline" render={<Link to="/download" aria-label="Install the CLI"  preload={false} />}>Install the CLI</Button>
                <Button
                  variant="outline"
                  render={
                    <a href="https://github.com/byronwade/dits.byronwade.com" target="_blank" rel="noopener noreferrer" aria-label="GitHub"   />
                  }
                >
                  <GithubIcon data-icon="inline-start" />
                  GitHub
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

export const Route = createFileRoute("/playground")({
  head: () => toHead(metadata, "/playground"),
  component: PlaygroundPage,
});
