import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep } from "@/components/marketing";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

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

const PlaygroundClient = lazy(() =>
  import("@/components/playground-client").then((module) => ({ default: module.PlaygroundClient })),
);

const loading = (
  <p role="status" className="min-h-80 rounded-2xl bg-muted/50 p-6">
    Loading the local playground…
  </p>
);

function PlaygroundPage() {
  return (
    <MarketingPage>
      <PageIntro label="Playground · WebAssembly" title="See which bytes change." className="compact-intro">
        Record a version, change one word and watch the chunk map. The same engine as the CLI runs in your
        browser. Your input stays here.
      </PageIntro>
      <section className="site-width playground-body" aria-label="Interactive chunking playground">
        <ClientOnly fallback={loading}>
          <Suspense fallback={loading}>
            <PlaygroundClient />
          </Suspense>
        </ClientOnly>
      </section>
      <section className="site-width chapter story-split">
        <h2 className="section-title">How to read the map.</h2>
        <ol className="lineage">
          <li>
            <h3 className="step-title">Start with the sample</h3>
            <p className="reading-copy">
              Each segment is a chunk. Its width represents its size. Open the detail table to inspect the
              position, length and a short form of its hash. Similar colors alone don’t establish a match.
            </p>
          </li>
          <li>
            <h3 className="step-title">Change one thing</h3>
            <p className="reading-copy">
              After recording the original, insert a word at the beginning. A chunk can move to a different
              position and still contain identical bytes. Larger chunks can make the same edit affect more
              bytes. Keep the profile the same while you compare versions, so you only measure the effect of
              your edit.
            </p>
          </li>
          <li>
            <h3 className="step-title">Compare the totals</h3>
            <p className="reading-copy">
              The playground counts an identical chunk once in the unique byte totals. Recording a version
              keeps its chunk identities in memory. Reloading clears the session. A repository also needs
              file records and indexes, so its size on disk will differ.
            </p>
          </li>
        </ol>
      </section>
      <NextStep
        title="Take it to the terminal."
        action="Install the CLI"
        to="/download"
        other={{ to: "/how-it-works", title: "How it works" }}
      />
    </MarketingPage>
  );
}

export const Route = createFileRoute("/playground")({
  head: () => toHead(metadata, "/playground"),
  component: PlaygroundPage,
});
