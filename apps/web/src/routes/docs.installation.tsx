import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";

import { DocPageHeader } from "@/components/doc-page-header";
import { CodeBlock } from "@/components/ui/code-block";
import { Callout } from "@/components/ui/callout";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Install Dits v0.1.5",
  description:
    "Install the Dits local alpha from the published npm package or build the Rust workspace from source.",
  canonical: "https://dits.byronwade.com/docs/installation",
});

function InstallationPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Getting started"
        title="Installation"
        description="Install the local alpha from a matching npm package or build the Rust CLI from source."
      />

      <Callout type="warning" title="Alpha software" className="not-prose my-6">
        The CLI runs locally. Keep independent backups and test restoration
        before using important files.
      </Callout>

      <h2>Install from npm</h2>

      <Callout type="note" title="Packaged platforms" className="not-prose my-6">
        Check the exact package version and binary list before installing.
        The v0.1.5 npm artifact contains <strong>darwin-arm64</strong> and{" "}
        <strong>win32-x64</strong> only. If your platform is missing, use a
        source build.
      </Callout>

      <CodeBlock
        language="bash"
        code={`npm install -g @byronwade/dits
dits --version`}
      />

      <p>
        On each packaged target, the launcher requires Node.js 16 or later.
        You can also install with Bun, pnpm or Yarn.
      </p>

      <CodeBlock
        language="bash"
        code={`bun install -g @byronwade/dits
pnpm install -g @byronwade/dits
yarn global add @byronwade/dits`}
      />

      <h2>Release targets and source builds</h2>
      <p>
        The{" "}
        <a href="https://github.com/byronwade/dits.byronwade.com/blob/v0.1.7/.github/workflows/release.yml">
          release workflow at tag v0.1.7
        </a>{" "}
        targets macOS on Apple silicon and Intel, Linux x64 and arm64
        with glibc or musl, and Windows x64 and arm64. A particular
        package can include fewer targets. The CLI and npm package
        can also have different version numbers.
      </p>

      <CodeBlock
        language="bash"
        code={`git clone https://github.com/byronwade/dits.byronwade.com.git
cd dits.byronwade.com
cargo build --locked --release -p dits
./target/release/dits --version`}
      />

      <p>
        Building optional VFS functionality may require platform-specific FUSE
        dependencies. The default local CLI does not require a remote service.
      </p>

      <Callout type="important" title="Unavailable distribution methods" className="not-prose my-8">
        Dits does not currently publish an <code>install.sh</code>, Homebrew tap,
        or crates.io package. Old commands referencing those methods are invalid.
      </Callout>

      <h2>Verify the installation</h2>

      <CodeBlock
        language="bash"
        code={`dits --version
dits --help`}
      />

      <p>
        Next, follow the <Link to="/docs/getting-started">safe local evaluation</Link>.
        If the launcher fails, report the package version, Node version, operating
        system, architecture, and complete error output.
      </p>
    </div>
  );
}

export const Route = createFileRoute("/docs/installation")({
  head: () => toHead(metadata, "/docs/installation"),
  component: InstallationPage,
});
