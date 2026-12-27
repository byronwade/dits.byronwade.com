import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";

import { DocPageHeader } from "@/components/doc-page-header";
import { Callout } from "@/components/ui/callout";

export const metadata: Metadata = {
  title: "Branches and Merges in Dits",
  description: "Local branch, switch, merge, rebase, and binary-conflict concepts in the Dits alpha.",
};

function BranchingPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Core concepts"
        title="Branches and merges"
        description="Branches are local refs to commits. They let an evaluation explore alternative project states without duplicating every referenced object."
      />

      <h2>Branches are references</h2>
      <p>
        Creating a branch records another name for a commit. Shared immutable
        chunks remain shared. Switching updates the working tree to the selected
        state; actual cost depends on changed files, object availability, and the
        filesystem, not an “instant” guarantee.
      </p>

      <h2>Text and binary changes</h2>
      <p>
        Text-oriented paths can use familiar line merge behavior. Opaque binary
        assets do not have a universally safe automatic merge. Local locks are
        advisory only. Selecting one side of a conflict can replace or delete
        a file. Preserve both versions before resolving it.
      </p>

      <h2>Merge safety</h2>
      <p>
        Inspect status and diffs, commit or stash intentional local work, and keep
        independent backups during alpha evaluation.{" "}
        Use <code>dits restore --ours &lt;path&gt;</code> or{" "}
        <code>dits restore --theirs &lt;path&gt;</code> to select a version
        of an unresolved merge path. Verify the result before continuing.
      </p>

      <Callout type="warning" title="No shared remote branch workflow yet" className="not-prose my-8">
        Local branches and merges work offline. In compatible source builds,
        experimental <code>sync</code> and <code>pull</code> can fast-forward
        one branch from a trusted local or HTTP(S) source. Network push,
        standalone fetch and shared branch protection remain unavailable.
      </Callout>
    </div>
  );
}

export const Route = createFileRoute("/docs/concepts/branching")({
  head: () => toHead(metadata, "/docs/concepts/branching"),
  component: BranchingPage,
});
