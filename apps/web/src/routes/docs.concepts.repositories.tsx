import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";

import { DocPageHeader } from "@/components/doc-page-header";
import { Callout } from "@/components/ui/callout";

export const metadata: Metadata = {
  title: "Dits Repositories",
  description: "The local working tree, metadata, object store, index, history, and refs that make up a Dits repository.",
};

function RepositoriesPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Core concepts"
        title="Repositories"
        description="A Dits repository combines a normal working directory with local metadata for staged state, immutable objects, manifests, commits, and refs."
      />

      <h2>Working tree</h2>
      <p>
        The files users and creative tools open. <code>dits status</code> compares
        this state with staged and committed state; <code>dits add</code> prepares
        selected content for a commit.
      </p>

      <h2>Repository metadata</h2>
      <p>
        Local <code>.dits</code> data records objects, manifests, indexes, commits,
        refs, configuration, locks, and related engine state. Treat it as durable
        repository data, but keep an independent backup while the alpha format and
        recovery behavior are evolving.
      </p>

      <h2>Local paths only</h2>
      <p>
        Local filesystem clone is the current repository-copy workflow. Experimental
        source builds can receive one branch with sync or pull, by fast-forward
        only, from a trusted local or HTTP(S) source. Network clone, remote
        hydration, and hosted repositories are not functional product capabilities.
      </p>

      <Callout type="warning" title="Check that you can restore your backup" className="not-prose my-8">
        Verify where data was written and restore it independently. In
        compatible source builds, experimental sync and pull can fast-forward
        one branch from a trusted source. Preserve the other branches and
        working files you need separately.
      </Callout>

      <h2>Format maturity</h2>
      <p>
        Repository encodings need deterministic serialization, version markers,
        conformance fixtures, migration rules, and independent readers before
        they become a stable ecosystem contract.
      </p>
    </div>
  );
}

export const Route = createFileRoute("/docs/concepts/repositories")({
  head: () => toHead(metadata, "/docs/concepts/repositories"),
  component: RepositoriesPage,
});
