import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep, TextLink, StoryList } from "@/components/marketing";
import { CliInstallCapsule } from "@/components/cli-install";
import { CodeBlock } from "@/components/ui/code-block";
import { Callout } from "@/components/ui/callout";

export const metadata: Metadata = genMeta({
  title: "Install Dits - Local Alpha",
  description: "Install the Dits v0.1.5 local alpha from npm or build the open-source Rust CLI directly.",
  canonical: "https://dits.byronwade.com/download",
});

function DownloadPage() {
  return (
    <MarketingPage>
      <PageIntro art="download" label="Command line · v0.1.5 alpha" title="Install Dits">
        Run Dits locally on a Mac with Apple silicon or a Windows x64 machine. For other platforms, build
        the CLI from source.
      </PageIntro>
      <div className="site-width content-pair">
        <section>
          <h2 className="step-title">Install from npm</h2>
          <p className="reading-copy">Use Node.js 16 or later. Run this command in your terminal.</p>
          <CliInstallCapsule className="mt-6" />
          <p className="reading-copy">
            Run <code>dits --version</code> to check the installed CLI. The package and CLI versions can
            differ.
          </p>
          <Callout type="warning" title="Before your first commit" className="mt-6">
            This is alpha software. Work on a disposable or independently backed-up project. Verify restored
            files against the originals.
          </Callout>
        </section>
        <section>
          <h2 className="step-title">Build from source</h2>
          <p className="reading-copy">
            With Git and the Rust toolchain installed, build the locked workspace.
          </p>
          <div className="mt-6 min-w-0">
            <CodeBlock
              code={`git clone https://github.com/byronwade/dits.byronwade.com.git
cd dits.byronwade.com
cargo build --locked --release -p dits
./target/release/dits --version`}
            />
          </div>
          <p className="reading-copy">
            Dits has no published shell installer, Homebrew tap or crates.io package.
          </p>
          <TextLink to="/docs/installation" className="mt-2">
            Platform and build guide
          </TextLink>
        </section>
      </div>
      <div className="mt-16 bg-muted/45">
        <section className="site-width chapter story-split">
          <div>
            <p className="section-label">After installation</p>
            <h2 className="section-title">Check your setup.</h2>
            <p className="reading-copy">
              Make sure your terminal finds the intended build before creating a repository.
            </p>
            <TextLink to="/docs/cli-reference" className="mt-4">
              Check the commands
            </TextLink>
          </div>
          <StoryList
            entries={[
              {
                title: "Confirm the executable",
                description: (
                  <>
                    Run <code>dits --version</code> after installing with npm. For a source build, run the
                    binary in <code>target/release</code>. A version string means the executable started.
                  </>
                ),
              },
              {
                title: "If the command is missing",
                description: (
                  <>
                    Open a fresh terminal. Use <code>Get-Command dits</code> in PowerShell or{" "}
                    <code>command -v dits</code> in a macOS shell to see which executable your shell can
                    find. A local build stays in the checkout until you install it.
                  </>
                ),
              },
              {
                title: "Check available features",
                description: (
                  <>
                    Read <code>dits --help</code> for the commands in your build. Some experimental features
                    only appear in newer source builds. Start with a disposable directory and verify a
                    restore before testing your own media.
                  </>
                ),
              },
            ]}
          />
        </section>
      </div>
      <NextStep
        title="Make your first commit."
        action="Follow the quick start"
        to="/docs/getting-started"
        other={{ to: "/playground", title: "Try in browser" }}
      />
    </MarketingPage>
  );
}

export const Route = createFileRoute("/download")({
  head: () => toHead(metadata, "/download"),
  component: DownloadPage,
});
