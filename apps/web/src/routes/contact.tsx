import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { CodeBlock } from "@/components/ui/code-block";
import { MarketingPage, PageIntro, ChannelList, TextLink } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "Contact the Dits Open-Source Project",
  description:
    "Ask a Dits question, report a reproducible bug, or request private follow-up for a security concern.",
  canonical: "https://dits.byronwade.com/contact",
});

const options = [
  {
    title: "Reproducible bugs",
    description:
      "Open an issue with the Dits version, platform, filesystem, exact commands, expected result, and a disposable fixture when possible.",
    label: "Open an issue",
    href: "https://github.com/byronwade/dits.byronwade.com/issues/new?template=bug-report.yml",
  },
  {
    title: "Questions and focused proposals",
    description:
      "Describe what you’re trying to do, where the current commands fall short and how you would check that a change helped.",
    label: "Choose an issue form",
    href: "https://github.com/byronwade/dits.byronwade.com/issues/new/choose",
  },
  {
    title: "Security reports",
    description:
      "Request a private channel first. The initial issue is public. Leave out vulnerability details, logs, credentials and private files.",
    label: "Request private follow-up",
    href: "https://github.com/byronwade/dits.byronwade.com/issues/new?template=security-contact.yml",
  },
] as const;

function ContactPage() {
  return (
    <MarketingPage>
      <PageIntro art="message" label="Contact" title="Reach the maintainers.">
        Dits is an early open-source project. Maintainers use GitHub for questions and reports. There is no
        guaranteed response time.
      </PageIntro>
      <div className="site-width">
        <ChannelList links={options} />
      </div>
      <section className="site-width chapter story-split">
        <div>
          <p className="section-label">For public bug reports</p>
          <h2 className="section-title">Help someone repeat the problem.</h2>
          <p className="reading-copy">
            Copy this outline for an ordinary bug. Replace real project names and paths with a small,
            disposable example. Check every line for private information before posting.
          </p>
          <TextLink to="/privacy" className="mt-3">
            How the site handles data
          </TextLink>
        </div>
        <div>
          <CodeBlock
            language="plaintext"
            code={`Dits version (dits --version)
Operating system and filesystem
Small example anyone can create
Commands in the order I ran them
What I expected
What happened instead
How I checked the restored files`}
          />
          <p className="reading-copy">
            For a restore problem, include the exact step where the file first differed. Keep the original
            safe. Use a separate copy for any further tests.
          </p>
        </div>
      </section>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/contact")({
  head: () => toHead(metadata, "/contact"),
  component: ContactPage,
});
