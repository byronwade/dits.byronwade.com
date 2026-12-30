import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, TextLink, ChannelList } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "License - Apache-2.0 OR MIT",
  description:
    "Dits is free and open source, dual-licensed under the Apache License 2.0 or the MIT License. Use it under whichever license suits your project.",
  canonical: "https://dits.byronwade.com/license",
});

const REPO = "https://github.com/byronwade/dits.byronwade.com/blob/main";

const licenses = [
  {
    title: "Apache License 2.0",
    description:
      "Read the terms for use, modification and distribution, including the contributor patent grant and trademark provisions.",
    label: "Read Apache-2.0",
    href: REPO + "/LICENSE",
  },
  {
    title: "MIT License",
    description: "Read the permission grant, copyright notice requirement and warranty disclaimer.",
    label: "Read MIT",
    href: REPO + "/LICENSE-MIT",
  },
];

function LicensePage() {
  return (
    <MarketingPage>
      <PageIntro art="records" label="Open source" title="Choose a license.">
        Dits is dual-licensed. The workspace declares <code>Apache-2.0 OR MIT</code>, so you can choose
        either license. The full texts are in the repository.
      </PageIntro>
      <div className="site-width">
        <ChannelList links={licenses} />
        <section className="mt-16 max-w-3xl">
          <h2 className="step-title">Which version are you using?</h2>
          <p className="reading-copy">
            The links above open the license files on the main branch. For an older build, find its tag or
            commit in the repository and read the texts at that revision. In a local checkout, look for{" "}
            <code>LICENSE</code> and <code>LICENSE-MIT</code> in the project root.
          </p>
          <p className="reading-copy">
            For a dependency or a sample asset, check its own source and accompanying notices. The two files
            above describe the Dits workspace.
          </p>
        </section>
        <div className="flex flex-wrap gap-x-8 gap-y-3 pt-6 pb-20">
          <a href="https://github.com/byronwade/dits.byronwade.com" className="text-link">
            View the repository
          </a>
          <TextLink to="/docs">Read the docs</TextLink>
        </div>
      </div>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/license")({
  head: () => toHead(metadata, "/license"),
  component: LicensePage,
});
