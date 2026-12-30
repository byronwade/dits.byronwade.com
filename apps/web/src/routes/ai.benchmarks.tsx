import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "Dits AI Research Benchmarks",
  description:
    "The AI-specific benchmark evidence Dits has and the model, checkpoint, and dataset workloads still required.",
  canonical: "https://dits.byronwade.com/ai/benchmarks",
});

function AiBenchmarksPage() {
  return (
    <MarketingPage>
      <PageIntro art="records" label="AI research · Evidence gaps" title="What needs measuring?">
        Dits has no representative AI benchmark yet. Current engine tests cannot establish checkpoint reuse,
        dataset savings, transfer cost or training reproducibility.
      </PageIntro>
      <section className="site-width story-split">
        <h2 className="section-title">What a useful test would answer.</h2>
        <ol className="lineage">
          <li>
            <h3 className="step-title">Did it store fewer bytes?</h3>
            <p className="reading-copy">
              Compare the additional space needed after each update, including indexes and metadata. Publish
              examples where nothing is reused alongside the successful cases.
            </p>
          </li>
          <li>
            <h3 className="step-title">What did that cost?</h3>
            <p className="reading-copy">
              Track time, peak memory and bytes read during both ingest and recovery. A compact store may
              still have to read the entire model.
            </p>
          </li>
          <li>
            <h3 className="step-title">Did the files come back intact?</h3>
            <p className="reading-copy">
              Compare restored files with independent originals, including after an interrupted operation. A
              shorter run is of little use if it loses data.
            </p>
          </li>
        </ol>
      </section>
      <section className="site-width chapter story-split">
        <h2 className="step-title">Workloads and comparisons</h2>
        <ul className="list-disc space-y-4 pl-5 text-lg leading-7 text-muted-foreground">
          <li>Consecutive checkpoints with diffuse weight updates.</li>
          <li>Base models with adapters, fine-tunes, and quantized variants.</li>
          <li>Append-heavy and mutation-heavy dataset snapshots.</li>
          <li>Interrupted ingest, corruption, checkout, and recovery.</li>
          <li>Storage, wall time, CPU, memory, read amplification, and exact output hashes.</li>
          <li>Equivalent runs with Xet, DVC, Git LFS, and plain object storage.</li>
        </ul>
      </section>
      <NextStep title="Available measurements" to="/benchmarks" action="View core benchmarks">
        Earlier savings projections were hypothetical. Use measured results for the workload you intend to
        run before making a storage decision.
      </NextStep>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/ai/benchmarks")({
  head: () => toHead(metadata, "/ai/benchmarks"),
  component: AiBenchmarksPage,
});
