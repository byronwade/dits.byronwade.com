import { createFileRoute, Link } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro } from "@/components/marketing";
import { Callout } from "@/components/ui/callout";

export const metadata: Metadata = genMeta({
  title: "Privacy - Dits Website and Local Playground",
  description:
    "How the Dits website and browser playground handle data, external links, and standard hosting logs.",
  canonical: "https://dits.byronwade.com/privacy",
});

function PrivacyPage() {
  return (
    <MarketingPage>
      <PageIntro art="privacy" label="Effective July 16, 2026" title="Privacy">
        Dits is an open-source local alpha. This website does not require a Dits account, and it does not
        provide a hosted repository service.
      </PageIntro>
      <article className="site-width story-split pb-24">
        <nav aria-label="Privacy sections" className="reading-nav">
          <h2 className="mb-3 text-lg font-medium tracking-tight">On this page</h2>
          <a href="#playground">Browser playground</a>
          <a href="#requests">Website requests</a>
          <a href="#local">Local storage and search</a>
          <a href="#telemetry">CLI telemetry</a>
          <a href="#external">External services</a>
          <a href="#questions">Questions</a>
        </nav>
        <div className="prose max-w-3xl dark:prose-invert">
          <div id="playground" className="not-prose mb-8">
            <Callout type="note" title="Browser playground">
              Files and text selected in the playground are processed by WebAssembly in your browser. The
              playground code does not upload that content or retain it after the browser session ends.
            </Callout>
          </div>

          <h2 id="requests">Website requests</h2>
          <p>
            The infrastructure serving this site may process ordinary request information—such as an IP
            address, browser details, requested URL, timestamp, and security events—to deliver and protect
            the site. Dits does not currently run product analytics or advertising trackers on these pages.
          </p>

          <h2 id="local">Local storage and search</h2>
          <p>
            The site may store interface preferences in your browser, including theme choice and whether you
            dismissed the alpha warning. Clearing site data removes those preferences.
          </p>

          <p>
            Site search matches the words you type against a list of page titles and links in your browser.
            Opening a result makes an ordinary request for that page.
          </p>

          <h2 id="telemetry">CLI telemetry</h2>
          <p>
            The separately installed Dits CLI has optional telemetry that is disabled by default. It records
            and attempts to send a limited command event only after explicit enablement. The event fields,
            controls, and retained configuration are documented in the{" "}
            <Link to="/docs/architecture/security" hash="cli-telemetry">
              CLI security model
            </Link>
            .
          </p>

          <h2 id="external">External services</h2>
          <p>
            Links to GitHub, npm, and other external services are governed by those services&apos; privacy
            practices. Information included in a public issue, discussion, or pull request may be visible to
            others.
          </p>

          <h2 id="questions">Questions</h2>
          <p>
            For a privacy question or a correction to this notice, use the project&apos;s{" "}
            <Link to="/contact">contact options</Link>.
          </p>
        </div>
      </article>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/privacy")({
  head: () => toHead(metadata, "/privacy"),
  component: PrivacyPage,
});
