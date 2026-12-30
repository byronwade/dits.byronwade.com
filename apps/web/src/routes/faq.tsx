import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep } from "@/components/marketing";
import { QuestionList } from "@/components/question-list";
import { CORE_FAQS } from "@/lib/product-story";

export const metadata: Metadata = genMeta({
  title: "Dits FAQ - Current Capabilities and Roadmap",
  description:
    "Straight answers about the Dits local alpha, its audience, comparison with Git LFS and Xet, production readiness, and collaboration roadmap.",
  canonical: "https://dits.byronwade.com/faq",
});

const topics = [
  {
    title: "Choosing Dits",
    guide: { to: "/docs/getting-started", title: "Try a local restore" },
    questions: CORE_FAQS,
  },
  {
    title: "Files and storage",
    guide: { to: "/how-it-works", title: "See how files are stored" },
    questions: [
      {
        question: "Does Dits understand every media format?",
        answer:
          "It can store a file as bytes without understanding the format. Some MP4 files have additional structure Dits can recognize. A successful restore proves that the bytes match. It says nothing about whether Dits can interpret a timeline, codec or edit.",
      },
      {
        question: "Why did a small visual change produce a large new file?",
        answer:
          "An encoder can rewrite a whole stream for a subtle color change. If the resulting chunks have different bytes, Dits must store new data. Keeping editable settings alongside the original can avoid generating a new master for each decision.",
      },
      {
        question: "What does frame-addressable versioning mean?",
        answer:
          "The experimental FACR work records references to individual frames. A trim could refer to a shorter sequence of the same frames. An exported movie alone may contain no record of that original edit. This format is experimental.",
      },
      {
        question: "Can I predict storage savings from a benchmark?",
        answer:
          "Only a test on representative files can tell you how your project behaves. A hashing result measures one step. To evaluate a project, record the original files, make the edits your team actually makes, measure the extra data and verify the restore.",
      },
      {
        question: "Does the playground upload or keep my file?",
        answer:
          "The playground processes the input in this browser. Recorded versions are an in-memory comparison of chunks. They disappear when you reload the page. Use the CLI for a real local history.",
      },
    ],
  },
  {
    title: "Sharing and contributing",
    guide: { to: "/docs/cli/remotes", title: "Read the transfer limits" },
    questions: [
      {
        question: "Can my team push and pull over a network?",
        answer:
          "General team sync is unavailable. In compatible source builds, experimental sync and pull can advance one branch from a trusted local or HTTP(S) source if the histories have not diverged. Push accepts local paths only. Network push, standalone fetch, network clone and P2P transfer are disabled.",
      },
      {
        question: "Can I put dits serve on a public server?",
        answer:
          "No. The server has no authentication. It listens on loopback by default. Keep it there or use an isolated, trusted network for controlled tests.",
      },
      {
        question: "Where can I report a failed restore?",
        answer:
          "Start with Contact. For a public bug, include the version, platform, commands and a small example you can legally share. For a security concern, request private follow-up without disclosing the details in a public issue.",
      },
      {
        question: "How can I help without writing code?",
        answer:
          "Try the getting-started guide in a clean folder. Write down the first instruction that made you pause, how you resolved it and which version you tested. A small, shareable file that demonstrates a problem helps too.",
      },
    ],
  },
];

function FAQPage() {
  return (
    <MarketingPage>
      <PageIntro label="FAQ" title="Frequently asked questions">
        Find out what the alpha can do, where your files live and what to check before adopting Dits.
      </PageIntro>
      <QuestionList topics={topics} />
      <NextStep
        title="Still have a question?"
        to="/contact"
        action="Contact the project"
        other={{ to: "/docs/roadmap", title: "Read the roadmap" }}
      />
    </MarketingPage>
  );
}

export const Route = createFileRoute("/faq")({
  head: () => toHead(metadata, "/faq"),
  component: FAQPage,
});
