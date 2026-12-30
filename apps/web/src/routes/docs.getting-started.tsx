import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";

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

const shells = [
  { label: "macOS shell", value: "bash" },
  { label: "Windows PowerShell", value: "powershell" },
] as const;

function GettingStartedPage() {
  const [shell, setShell] = useState<"bash" | "powershell">("bash");
  const windows = shell === "powershell";
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Getting started"
        title="Evaluate Dits locally"
        description="Install the local alpha, create a disposable repository, record an exact snapshot and verify that you can restore it."
      />

      <Callout type="warning" title="Do not use your only copy" className="not-prose my-6">
        Dits is alpha software. Use generated, disposable, or independently backed-up files. Keep a separate
        copy and test recovery before trying commands that can replace working files.
      </Callout>

      <div className="not-prose">
        <p className="mb-3 text-sm font-medium">Choose your terminal for the examples</p>
        <SegmentedControl
          ariaLabel="Terminal commands"
          options={[...shells]}
          value={shell}
          onValueChange={setShell}
          className="shell-picker"
        />
      </div>

      <h2>1. Install the published package</h2>

      <Callout type="note" title="Check your platform" className="not-prose my-6">
        Check that your npm package includes a binary for your platform. The v0.1.5 artifact supports Apple
        silicon Macs and Windows x64. See the <Link to="/docs/installation">installation guide</Link> for
        release targets and source builds.
      </Callout>

      <CodeBlock
        language={shell}
        code={`npm install -g @byronwade/dits
dits --version`}
      />

      <p>
        On a packaged target, Node.js 16 or later is required by the launcher. There is no published shell
        installer, Homebrew tap, or crates.io package.
      </p>

      <h2>2. Create a disposable workspace</h2>
      <p>
        Open an empty folder in {windows ? "PowerShell" : "Terminal"}. Stay in this folder for the rest of
        the guide. The examples create two files and switch between snapshots of them later. Stop if the
        folder already contains any work.
      </p>
      <CodeBlock
        language={shell}
        code={
          windows
            ? `New-Item -ItemType Directory assets
Set-Content notes.txt "first version"
Set-Content assets/example.bin "sample asset"
dits init
dits status`
            : `mkdir assets
printf '%s\\n' 'first version' > notes.txt
printf '%s\\n' 'sample asset' > assets/example.bin
dits init
dits status`
        }
      />
      <p>
        <strong>Check</strong> that initialization succeeded. You now have a local repository. The two test
        files exist on disk, but you haven’t saved a snapshot yet.
      </p>

      <h2>3. Record the first snapshot</h2>
      <p>
        <code>add</code> selects the current file contents for a commit. The dot means everything under the
        current directory, which is why this guide starts with an empty folder.
      </p>
      <CodeBlock
        language={shell}
        code={`dits add .
dits commit -m "First exact snapshot"
dits log
dits status`}
      />
      <p>
        Look for <strong>First exact snapshot</strong> in the log. Status should show no pending changes. If
        you see unexpected paths, check your working folder before continuing.
      </p>

      <p>
        Name this version <code>first-cut</code> with a branch. The current branch stays on{" "}
        <code>main</code>. Save a fingerprint of each file in the same terminal so you can check it after
        switching versions.
      </p>
      <CodeBlock
        language={shell}
        code={
          windows
            ? `dits branch first-cut
dits branch
$first = (Get-FileHash notes.txt).Hash
$asset = (Get-FileHash assets/example.bin).Hash`
            : `dits branch first-cut
dits branch
first=$(shasum -a 256 notes.txt assets/example.bin)`
        }
      />

      <h2>4. Change just the notes</h2>
      <p>
        Check that the active branch is still <code>main</code>. Add a second line and inspect the
        difference.
      </p>
      <CodeBlock
        language={shell}
        code={
          windows
            ? `Add-Content notes.txt "second version"
dits status
dits diff`
            : `printf '%s\\n' 'second version' >> notes.txt
dits status
dits diff`
        }
      />
      <p>
        Only <code>notes.txt</code> should have changed. Save that file, then check the log for both
        messages. The second snapshot still contains the unchanged asset.
      </p>
      <CodeBlock
        language={shell}
        code={`dits add notes.txt
dits commit -m "Update notes"
dits log
dits status`}
      />

      <h2>5. Verify both snapshots</h2>
      <p>
        Confirm the working folder is clean before switching branches. Checkout replaces files. Save the
        second fingerprint, switch to the first cut and compare both files with their original SHA-256
        values.
      </p>
      <CodeBlock
        language={shell}
        code={
          windows
            ? `$second = (Get-FileHash notes.txt).Hash
dits checkout first-cut
$first -eq (Get-FileHash notes.txt).Hash
$asset -eq (Get-FileHash assets/example.bin).Hash
dits status`
            : `second=$(shasum -a 256 notes.txt assets/example.bin)
dits checkout first-cut
after=$(shasum -a 256 notes.txt assets/example.bin)
[ -n "$first" ] && [ "$first" = "$after" ] && echo "Match" || echo "Check failed"
dits status`
        }
      />
      <p>
        Look for <strong>{windows ? "two True results" : "Match"}</strong> and a clean working folder. The
        notes should contain just the first line. If any check fails, stop and keep the test directory for
        diagnosis.
      </p>
      <p>
        Return to <code>main</code> to bring back the second line. Verify this version too.
      </p>
      <CodeBlock
        language={shell}
        code={
          windows
            ? `dits checkout main
$second -eq (Get-FileHash notes.txt).Hash
$asset -eq (Get-FileHash assets/example.bin).Hash
dits status
dits fsck`
            : `dits checkout main
after=$(shasum -a 256 notes.txt assets/example.bin)
[ -n "$second" ] && [ "$second" = "$after" ] && echo "Match" || echo "Check failed"
dits status
dits fsck`
        }
      />
      <p>
        You should see the same successful comparisons and a clean working folder.
        <code> dits fsck</code> checks the repository’s internal records. The independent fingerprints tell
        you whether the files you got back match the originals. Check both, even when a command reports
        success.
      </p>

      <Callout type="note" title="What to report" className="not-prose my-8">
        Include the Dits version, OS, architecture, filesystem, exact commands, expected and actual hashes,
        and the smallest redistributable fixture that reproduces a failure.
      </Callout>

      <h2>Source builds and limits</h2>

      <p>
        In compatible source builds, experimental <code>sync</code> and <code>pull</code> can fast-forward
        one branch from a trusted path or HTTP(S) source. See the{" "}
        <Link to="/docs/cli/remotes">receiver guide</Link>. Published binaries can predate those commands.
        Push is local only. Network clone, standalone fetch and P2P transfer are disabled. Evaluate
        experimental FACR, photo editing, proxy and VFS paths separately.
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
