import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep } from "@/components/marketing";
import { QuestionList } from "@/components/question-list";

export const metadata: Metadata = genMeta({
  title: "Dits for AI Research FAQ",
  description:
    "Current boundaries and open questions for applying Dits to model, checkpoint, dataset, and research artifacts.",
  canonical: "https://dits.byronwade.com/ai/faq",
});

const current = [
  {
    question: "Is Dits for AI a product I can deploy?",
    answer:
      "No. These pages explore what the existing local engine might offer to people working with models and datasets. There are no AI-specific commands, supported tensor formats, model registry, experiment tracker, remote service, or production support.",
  },
  {
    question: "Can the local engine store a model or dataset file?",
    answer:
      "It can store arbitrary bytes in the generic local history, subject to the same alpha warnings as media assets. That does not make the engine tensor-aware or integrated with an ML workflow.",
  },
  {
    question: "Does content-defined chunking deduplicate checkpoints well?",
    answer:
      "Sometimes, but diffuse numeric updates can change bytes throughout a checkpoint and produce little exact reuse. Dits has not published a representative checkpoint corpus or supported savings claim.",
  },
  {
    question: "How does this compare with Hugging Face Xet or DVC?",
    answer:
      "Xet uses content-defined chunking to reuse data, and DVC tracks data and pipelines. A fair comparison needs the same inputs, edits and restore checks. Dits has no published head-to-head result for this use case.",
  },
] as const;

const proposed = [
  {
    question: "What is similarity-addressing?",
    answer:
      "It is a research idea for using approximate fingerprints to locate related content. Similarity cannot serve as exact object identity and must never make an approximate artifact look byte-identical.",
  },
  {
    question: "What is derivation-addressing?",
    answer:
      "It means recording the inputs, code, configuration, tools, and other conditions that produce an artifact. A result should be called reproducible only after rebuilding it and verifying the declared fidelity criteria.",
  },
  {
    question: "Can Dits sync artifacts between training nodes?",
    answer:
      "Dits has no training-cluster sync service or model-aware transfer policy. In compatible source builds, experimental sync and pull can fast-forward one branch from a trusted local or HTTP(S) source. Network push, standalone fetch and network clone are disabled.",
  },
  {
    question: "What evidence would move this forward?",
    answer:
      "Redistributable model and dataset histories, exact workload generators, failure cases, storage and decode measurements, reproducibility requirements, and fair comparisons with Xet, DVC, Git LFS, registries, and object storage.",
  },
] as const;

function AiFaqPage() {
  return (
    <MarketingPage>
      <PageIntro label="AI research · FAQ" title="Questions about model history">
        Dits can store files locally. Model-aware tools and training workflows remain research questions.
      </PageIntro>
      <QuestionList
        topics={[
          {
            title: "Current capabilities",
            questions: current,
            guide: { title: "Core product docs", to: "/docs" },
          },
          {
            title: "Research questions",
            questions: proposed,
            guide: { title: "Read the notes", to: "/ai/docs" },
          },
        ]}
      />
      <NextStep title="What would count as evidence?" to="/ai/benchmarks" action="See the gaps" />
    </MarketingPage>
  );
}

export const Route = createFileRoute("/ai/faq")({
  head: () => toHead(metadata, "/ai/faq"),
  component: AiFaqPage,
});
