import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";

import { DocPageHeader } from "@/components/doc-page-header";
import { CodeBlock } from "@/components/ui/code-block";
import { Callout } from "@/components/ui/callout";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Getting Started with the Dits Local Alpha",
  description:
    "Install Dits from npm, create a safe local evaluation repository, commit files, inspect history, and verify a restored snapshot.",
  canonical: "https://dits.byronwade.com/docs/getting-started",
});

function GettingStartedPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Getting started"
        title="Evaluate Dits locally"
        description="Install the local alpha, create a disposable repository, record an exact snapshot and verify that you can restore it."
      />

      <Callout type="warning" title="Do not use your only copy" className="not-prose my-6">
        Dits is alpha software. Use generated, disposable, or independently
        backed-up files. Keep a separate copy and test recovery before
        trying commands that can replace working files.
      </Callout>

      <h2>1. Install the published package</h2>

      <Callout type="note" title="Check your platform" className="not-prose my-6">
        Check that your npm package includes a binary for your platform.
        The v0.1.5 artifact supports Apple silicon Macs and Windows x64.
        See the <Link to="/docs/installation">installation guide</Link>{" "}
        for release targets and source builds.
      </Callout>

      <CodeBlock
        language="bash"
        code={`npm install -g @byronwade/dits
dits --version`}
      />

      <p>
        On a packaged target, Node.js 16 or later is required by the launcher.
        There is no published shell installer, Homebrew tap, or crates.io package.
      </p>

      <h2>2. Create a disposable workspace</h2>

      <CodeBlock
        language="bash"
        code={`mkdir dits-evaluation
cd dits-evaluation

printf 'first version\n' > notes.txt
mkdir assets
printf 'generated fixture\n' > assets/example.bin

dits init
dits status`}
      />

      <h2>3. Record the first snapshot</h2>

      <CodeBlock
        language="bash"
        code={`dits add .
dits commit -m "First exact snapshot"
dits log
dits status`}
      />

      <h2>4. Make and inspect a controlled change</h2>

      <CodeBlock
        language="bash"
        code={`printf 'second version\n' >> notes.txt
dits status
dits diff
dits add notes.txt
dits commit -m "Update notes"
dits log`}
      />

      <h2>5. Verify a restore</h2>

      <p>
        Record a standard operating-system hash before changing or removing a
        test file, check out the desired committed state, and compare the result.
        The exact checkout syntax can vary by the revision you are evaluating;
        confirm it in <Link to="/docs/cli-reference">the generated CLI reference</Link>.
      </p>

      <CodeBlock
        language="bash"
        code={`# Record expected hashes for the disposable fixture.
shasum -a 256 notes.txt assets/example.bin

# Inspect repository integrity and command help.
dits fsck
dits checkout --help`}
      />

      <Callout type="note" title="What to report" className="not-prose my-8">
        Include the Dits version, OS, architecture, filesystem, exact commands,
        expected and actual hashes, and the smallest redistributable fixture that
        reproduces a failure.
      </Callout>

      <h2>Source builds and limits</h2>

      <p>
        In compatible source builds, experimental <code>sync</code> and{" "}
        <code>pull</code> can fast-forward one branch from a trusted path or
        HTTP(S) source. See the{" "}
        <Link to="/docs/cli/remotes">receiver guide</Link>. Published binaries
        can predate those commands. Push is local only. Network clone,
        standalone fetch and P2P transfer are disabled. Evaluate experimental
        FACR, photo editing, proxy and VFS paths separately.
      </p>

      <p>
        Continue with <Link to="/docs/concepts">core concepts</Link>, the
        <Link to="/docs/roadmap"> status and roadmap</Link>, and
        <Link to="/docs/why-dits"> the evaluation trade-offs</Link>.
      </p>
    </div>
  );
}

export const Route = createFileRoute("/docs/getting-started")({
  head: () => toHead(metadata, "/docs/getting-started"),
  component: GettingStartedPage,
});
