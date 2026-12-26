import type { Metadata } from "next";
import Link from "next/link";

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

export default function InstallationPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Getting started"
        title="Installation"
        description="The CLI reports v0.1.5 alpha. Current npm release 0.1.7 is prebuilt for macOS, Linux, and Windows."
      />

      <Callout type="warning" title="Alpha software" className="not-prose my-6">
        Installation makes a local CLI available; it does not provide a hosted
        account, team remote, or backup. Protect important source data independently.
      </Callout>

      <h2>Install from npm</h2>

      <Callout type="note" title="Packaged platforms" className="not-prose my-6">
        Install with <code>npm install -g @byronwade/dits</code>. Current npm
        release <strong>0.1.7</strong> (published 2026-06-12) contains prebuilt
        binaries for macOS (Apple Silicon and Intel), Linux (x64 and arm64,
        glibc and musl), and Windows (x64 and arm64):{" "}
        <strong>darwin-arm64</strong>, <strong>darwin-x64</strong>,{" "}
        <strong>linux-x64</strong>, <strong>linux-arm64</strong>,{" "}
        <strong>linux-x64-musl</strong>, <strong>linux-arm64-musl</strong>,{" "}
        <strong>win32-x64</strong>, and <strong>win32-arm64</strong>. The GitHub
        release v0.1.7 ships the same eight archives. The binary still reports{" "}
        <code>dits 0.1.5</code>. There is no crates.io package, Homebrew tap,
        curl installer, or official Docker image.
      </Callout>

      <CodeBlock
        language="bash"
        code={`npm install -g @byronwade/dits
dits --version`}
      />

      <p>
        On each packaged target, the launcher requires Node.js 16 or later.
        Equivalent package-manager commands are:
      </p>

      <CodeBlock
        language="bash"
        code={`bun install -g @byronwade/dits
pnpm install -g @byronwade/dits
yarn global add @byronwade/dits`}
      />

      <h2>Build the repository source</h2>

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
        Next, follow the <Link href="/docs/getting-started">safe local evaluation</Link>.
        If the launcher fails, report the package version, Node version, operating
        system, architecture, and complete error output.
      </p>
    </div>
  );
}
