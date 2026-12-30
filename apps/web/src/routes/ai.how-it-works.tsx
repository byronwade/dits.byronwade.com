import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep, StoryList } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "How the Dits AI Research Model Works",
  description:
    "Exact content identity, optional similarity indexes, and reproducible derivation for AI artifacts—with current and roadmap boundaries.",
  canonical: "https://dits.byronwade.com/ai/how-it-works",
});

const layers = [
  {
    status: "Generic engine today",
    title: "Exact identity",
    description:
      "Chunk and hash exact artifact bytes. Identical content can share an object. Verify each result against the recorded digest.",
  },
  {
    status: "Research",
    title: "Similarity index",
    description:
      "Use approximate fingerprints to find candidates or near-duplicates. Similarity may aid discovery or delta choices, but never replaces exact identity.",
  },
  {
    status: "Research",
    title: "Derivation graph",
    description:
      "Link outputs to data, code, configuration, seeds, tools, and source artifacts so reproducible results can be rebuilt and invalidated.",
  },
] as const;

function AiHowItWorksPage() {
  return (
    <MarketingPage>
      <PageIntro art="branches" label="AI research · Research model" title="What makes two files the same?">
        Equal bytes, similar content and a shared origin answer three different questions. The local CLI can
        verify byte identity. The other two ideas are proposals.
      </PageIntro>
      <section className="site-width story-split">
        <h2 className="step-title">Three kinds of evidence</h2>
        <StoryList entries={layers} />
      </section>
      <section className="site-width chapter story-split">
        <div>
          <p className="section-label">A thought experiment</p>
          <h2 className="section-title">Rename, convert or retrain?</h2>
        </div>
        <ol className="lineage">
          <li>
            <h3 className="step-title">Rename a checkpoint</h3>
            <p className="reading-copy">
              Only its path changes. A byte comparison against the original can still succeed.
            </p>
          </li>
          <li>
            <h3 className="step-title">Convert it to a new format</h3>
            <p className="reading-copy">
              Even if the numeric values survive, the file layout can change. The converted file gets its
              own identity. Keep the original for an exact restore.
            </p>
          </li>
          <li>
            <h3 className="step-title">Train it again</h3>
            <p className="reading-copy">
              A new run can reach a similar score with different weights. An evaluation can compare
              behavior. Only an exact comparison can establish file identity.
            </p>
          </li>
        </ol>
      </section>
      <NextStep title="The checkpoint problem" to="/ai/benchmarks" action="Review the evidence gaps">
        Small numeric updates can change bytes throughout a checkpoint. New formats would have to
        demonstrate fidelity, bounded decoding cost and measured savings on public histories.
      </NextStep>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/ai/how-it-works")({
  head: () => toHead(metadata, "/ai/how-it-works"),
  component: AiHowItWorksPage,
});
