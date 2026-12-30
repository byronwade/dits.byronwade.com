import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "About Dits for AI Research",
  description:
    "Why model and dataset workflows are a research application of the Dits asset-history thesis, not a second shipped product.",
  canonical: "https://dits.byronwade.com/ai/about",
});

function AiAboutPage() {
  return (
    <MarketingPage>
      <PageIntro art="model" label="About AI research" title="From film frames to model files.">
        The storage question behind footage and model checkpoints is similar. Which exact files did we start
        with, and what produced the next version? These pages describe a research direction.
      </PageIntro>
      <section className="site-width content-pair">
        <div>
          <h2 className="step-title">What carries over</h2>
          <p className="reading-copy">
            The local engine can store exact bytes in chunked, content-addressed history. Future records
            could connect data, code, configuration, seeds, tools and outputs.
          </p>
        </div>
        <div>
          <h2 className="step-title">Where reuse breaks down</h2>
          <p className="reading-copy">
            A small numeric change across a tensor can rewrite nearly every chunk. Dits has no tensor-aware
            format, model registry, training pipeline or representative AI benchmark corpus.
          </p>
        </div>
      </section>
      <div className="mt-16 bg-muted/45">
        <section className="site-width chapter story-split">
          <h2 className="section-title">A change in one file can look very different on disk.</h2>
          <div>
            <h3 className="step-title">Adding data</h3>
            <p className="reading-copy">
              Keep yesterday’s dataset files intact and add one new file. The old files still have the same
              bytes. A generic store can recognize them.
            </p>
            <h3 className="step-title mt-10">Updating weights</h3>
            <p className="reading-copy">
              Make small changes to values spread throughout a model. Every stored block could now contain a
              changed byte. Even two models that behave similarly might share little exact data. Only
              measurements can establish the difference.
            </p>
          </div>
        </section>
      </div>
      <NextStep title="Explore the research model." to="/ai/how-it-works" action="How it works" />
    </MarketingPage>
  );
}

export const Route = createFileRoute("/ai/about")({
  head: () => toHead(metadata, "/ai/about"),
  component: AiAboutPage,
});
