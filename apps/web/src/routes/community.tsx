import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import {
  MarketingPage,
  PageIntro,
  NextStep,
  TextLink,
  StoryList,
  ChannelList,
} from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "Help Shape Dits - Early Open-Source Project",
  description:
    "Evaluate the Dits alpha, report reproducible issues, improve documentation, and contribute tests or code on GitHub.",
  canonical: "https://dits.byronwade.com/community",
  keywords: ["Dits open source", "Dits contributors", "Dits GitHub", "media version control alpha"],
  openGraph: {
    type: "website",
    images: [{ url: "/dits-social-preview.png", width: 1280, height: 640, alt: "Help shape Dits" }],
  },
  twitter: { card: "summary_large_image" },
});

const channels = [
  {
    title: "Report a problem",
    description:
      "Include the CLI version, platform, commands and expected result. A small fixture you have permission to share helps others reproduce the problem.",
    href: "https://github.com/byronwade/dits.byronwade.com/issues/new/choose",
    label: "Choose an issue form",
  },
  {
    title: "Explore the source",
    description:
      "Follow a change from its issue to its test. The Rust CLI, shared chunking engine and browser playground are all in the same repository.",
    href: "https://github.com/byronwade/dits.byronwade.com",
    label: "View source",
  },
];

function CommunityPage() {
  return (
    <MarketingPage>
      <PageIntro art="branches" label="Community" title="Help shape Dits.">
        Test a restore, share a reproducible failure or improve a guide. The most useful contributions start
        with a real project and a safe copy.
      </PageIntro>
      <div className="site-width">
        <ChannelList links={channels} />
      </div>
      <section className="site-width chapter story-split">
        <div>
          <p className="section-label">Ways to contribute</p>
          <h2 className="section-title">Start with the work you know.</h2>
          <TextLink to="/docs" className="mt-5">
            Read the docs
          </TextLink>
        </div>
        <StoryList
          entries={[
            {
              title: "If you edit footage",
              description:
                "Pick a shot you can share and keep an independent copy. Try a metadata edit and a separate re-export. Record which tool made each version. Compare the restored files with those versions byte for byte.",
            },
            {
              title: "If you write documentation",
              description:
                "Follow a guide from a clean directory. Where did you first have to guess? Suggest the missing command, the result to look for and a way to recover if it fails.",
            },
            {
              title: "If you work on the code",
              description:
                "Start with a small test that reproduces a problem. Show how it fails before the fix and include the command that passes afterward. Recovery, interrupted writes and unusual file layouts are useful places to look.",
            },
          ]}
        />
      </section>
      <div className="bg-muted/45">
        <NextStep
          title="Before a pull request"
          action="Contribution guide"
          to="/docs/contributing"
          other={{ to: "/contact", title: "Contact the project" }}
        >
          Keep the change focused and include your test results. Leave private media and credentials out of
          public issues.
        </NextStep>
      </div>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/community")({
  head: () => toHead(metadata, "/community"),
  component: CommunityPage,
});
