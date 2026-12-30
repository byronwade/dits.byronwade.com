import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";

import { CodeBlock } from "@/components/ui/code-block";
import { DocPageHeader } from "@/components/doc-page-header";
import { Callout } from "@/components/ui/callout";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Dits Development Setup",
  description: "Build and test the current Dits Rust CLI and TanStack Start website workspace.",
  canonical: "https://dits.byronwade.com/docs/development",
});

function DevelopmentPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Community"
        title="Development setup"
        description="The root workspace contains the current Rust CLI, shared chunking core, website, and npm package. No database or server is required."
      />

      <Callout type="warning" title="Ignore the quarantined backend" className="not-prose my-6">
        <code>legacy/backend-crates</code> is historical research and is excluded
        from the root Cargo workspace. PostgreSQL, Redis, Docker Compose, and a
        Dits server are not prerequisites for current development.
      </Callout>

      <h2>Prerequisites</h2>
      <ul>
        <li>Rust stable, plus nightly rustfmt for the repository format check.</li>
        <li>Node.js 22.12 or newer and npm.</li>
        <li>Git.</li>
        <li>FUSE development libraries only for optional all-feature VFS builds.</li>
      </ul>

      <h2>Build</h2>
      <CodeBlock language="bash" code={`git clone https://github.com/byronwade/dits.byronwade.com.git
cd dits.byronwade.com
npm ci
cargo build --locked -p dits
npm --workspace apps/web run build`} />

      <h2>Run locally</h2>
      <CodeBlock language="bash" code={`cargo run --locked -p dits -- --help
npm --workspace apps/web run dev`} />

      <h2>Verify</h2>
      <CodeBlock language="bash" code={`cargo +nightly fmt --all -- --check
cargo +stable clippy --locked --all-targets --all-features -- -D warnings
cargo test --locked --workspace
npm --workspace apps/web run lint
npm --workspace apps/web run test:ci
bash scripts/check-cli-docs.sh
bash scripts/check-product-truth.sh`} />

      <p>
        See <Link to="/docs/contributing">the contributing guide</Link> for
        correctness, format, evidence, and pull-request expectations.
      </p>
    </div>
  );
}

export const Route = createFileRoute("/docs/development")({
  head: () => toHead(metadata, "/docs/development"),
  component: DevelopmentPage,
});
