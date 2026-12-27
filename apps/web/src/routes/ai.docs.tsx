import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DocsShell } from "@/components/docs-shell";
import { Callout } from "@/components/ui/callout";

/**
 * AI docs layout. Uses the same shared chrome as the media docs; the indigo
 * `.theme-ai` accent is supplied by the parent the AI route layout wrapper, and
 * the sidebar/pager pick the AI docs tree from the path automatically.
 */
function AiDocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DocsShell label="Dits for AI research notes">
      <Callout type="warning" title="Possible Dits workloads" className="mb-6">
        These notes explore how the Dits storage engine might handle model
        and dataset files. It lacks AI-specific formats, training-node sync,
        similarity search and recompute orchestration.
      </Callout>
      {children}
    </DocsShell>
  );
}

export const Route = createFileRoute("/ai/docs")({
  component: () => <AiDocsLayout><Outlet /></AiDocsLayout>,
});
