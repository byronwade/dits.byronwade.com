import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep, TextLink, StoryList } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "Dits for AI Research - Models, Datasets & Derivation",
  description:
    "A Dits research track exploring exact history and reproducible derivation for model, dataset, and scientific artifacts. Not a separate shipped product.",
  canonical: "https://dits.byronwade.com/ai",
});

const questions = [
  {
    title: "Where does exact reuse help?",
    description:
      "Measure chunk reuse across dataset snapshots, shared shards, adapters, variants, and real checkpoint histories instead of assuming savings.",
  },
  {
    title: "What is reproducible?",
    description:
      "Record data, code, configuration, seeds, tools, and source artifacts so a derived object can be rebuilt or invalidated honestly.",
  },
  {
    title: "Where can similarity assist?",
    description:
      "Use perceptual or semantic indexes for candidate search and discovery, never as a substitute for exact object identity.",
  },
] as const;

function AiResearchPage() {
  return (
    <MarketingPage>
      <PageIntro
        art="model"
        label="AI research · Proposed workflows"
        title="Can a model have a reproducible history?"
      >
        A checkpoint is only one part of a training run. This research asks what else a team would need to
        preserve to reproduce it. Dits has no AI-specific commands, hosted registry or training integration.
      </PageIntro>
      <section className="site-width story-split pb-20">
        <div>
          <p className="section-label">A proposed example</p>
          <h2 className="section-title">What went into this checkpoint?</h2>
          <p className="reading-copy">
            Suppose a run improves after you change the training data. Saving its weights lets you reopen
            the file. Explaining the improvement takes a record of the run itself.
          </p>
        </div>
        <ol className="lineage">
          <li>
            <h3 className="step-title">The inputs</h3>
            <p className="reading-copy">
              Identify the starting weights, exact dataset snapshot and preprocessing code. A filename like{" "}
              <code>latest</code> can refer to different data tomorrow.
            </p>
          </li>
          <li>
            <h3 className="step-title">The run</h3>
            <p className="reading-copy">
              Record the code revision, settings, random seeds, libraries and hardware. The same seed alone
              cannot guarantee identical output.
            </p>
          </li>
          <li>
            <h3 className="step-title">The result</h3>
            <p className="reading-copy">
              Keep the resulting checkpoint and evaluation inputs. State up front whether you need the
              original bytes or a repeatable evaluation within an agreed tolerance.
            </p>
          </li>
        </ol>
      </section>
      <section className="site-width story-split border-t border-border py-20">
        <div>
          <h2 className="step-title">Open questions</h2>
          <TextLink to="/ai/docs" className="mt-3">
            Read the research notes
          </TextLink>
        </div>
        <StoryList entries={questions} />
      </section>
      <div className="bg-muted/45">
        <section className="site-width chapter content-pair">
          <div>
            <h2 className="step-title">What the CLI can do</h2>
            <p className="reading-copy">
              Keep local history for the bytes in a model or dataset file. Exact chunks can be reused when
              versions contain identical bytes.
            </p>
            <TextLink to="/docs/roadmap" className="mt-3">
              Core product roadmap
            </TextLink>
          </div>
          <div>
            <h2 className="step-title">What still needs research</h2>
            <p className="reading-copy">
              Tensor-aware formats, dataset schemas, model registries, experiment lineage, similarity search
              and distributed transfer all need designs and tests.
            </p>
            <TextLink to="/ai/benchmarks" className="mt-3">
              Review the evidence gaps
            </TextLink>
          </div>
        </section>
      </div>
      <NextStep title="Share a test case." to="/community" action="How to contribute">
        Useful examples include redistributable datasets, controlled checkpoint histories and comparisons
        with Xet, DVC, registries or object storage.
      </NextStep>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/ai/")({
  head: () => toHead(metadata, "/ai"),
  component: AiResearchPage,
});
