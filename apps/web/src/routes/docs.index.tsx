import { createFileRoute, Link } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { ArrowRight, BookOpen, GitBranch, Layers, Terminal, Waypoints } from "lucide-react";

import { DocPageHeader } from "@/components/doc-page-header";
import { Callout } from "@/components/ui/callout";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Dits Documentation - Local Alpha and Product Design",
  description:
    "Documentation for the Dits local alpha, including getting started, CLI reference, concepts, architecture, maturity, and roadmap.",
  canonical: "https://dits.byronwade.com/docs",
});

const sections = [
  {
    icon: BookOpen,
    title: "Getting started",
    description: "Create two snapshots, restore a file and check that its bytes match.",
    href: "/docs/getting-started",
  },
  {
    icon: Terminal,
    title: "CLI reference",
    description: "Find the syntax, options and limits for a command in the current source build.",
    href: "/docs/cli-reference",
  },
  {
    icon: Layers,
    title: "Core concepts",
    description: "Learn how chunks and manifests let a commit describe a complete file.",
    href: "/docs/concepts",
  },
  {
    icon: GitBranch,
    title: "Active architecture",
    description: "Trace the path from the Rust CLI to the shared engine and local storage.",
    href: "/docs/architecture",
  },
  {
    icon: Waypoints,
    title: "Status and roadmap",
    description: "Check which features ship in the alpha and what still needs testing.",
    href: "/docs/roadmap",
  },
] as const;

function DocsPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Documentation"
        title="Work with a local project"
        description="Start with a disposable project, then follow a file from your working directory into a commit and back. The guides also flag features that require a specific source build."
      />

      <nav className="not-prose my-8 divide-y divide-border" aria-label="Choose a documentation guide">
        {sections.map(({ title, href, description, icon: Icon }) => (
          <Link
            key={href}
            to={href}
            preload={false}
            className="group flex items-center gap-4 py-5 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" strokeWidth={1.6} />
            <span className="grow">
              <span className="block text-lg font-medium tracking-tight group-hover:underline">
                {title}
              </span>
              <span className="mt-1 block text-sm leading-6 text-muted-foreground">{description}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ))}
      </nav>

      <h2>How a change moves through Dits</h2>
      <p>
        Edit a file in the working folder, then run <code>dits status</code> to see what changed. Use{" "}
        <code>dits add</code> to stage the contents you want to keep. A commit records the staged version.
        If you edit that file again before committing, stage it again to include the latest change.
      </p>
      <p>
        <Link to="/docs/cli/files">Restore</Link> replaces selected files.
        <Link to="/docs/cli/branches"> Checkout</Link> switches the working project to a branch or commit.
        Before either operation, inspect local changes and make an independent copy of anything you need to
        keep.
      </p>
      <Callout type="warning" title="Testing transfers" className="not-prose my-6">
        In matching source builds, experimental <Link to="/docs/cli/remotes">one-way receive</Link> can
        fast-forward one branch from a trusted source and change working files. Network push, standalone
        fetch and network clone are disabled.
      </Callout>

      <h2>How to read these docs</h2>

      <p>
        <strong>Current</strong> means implemented and tested in the supported product.{" "}
        <strong>Experimental</strong> covers bounded features with documented limits.{" "}
        <strong>Design</strong> covers proposals and scaffolding. <strong>Historical</strong> preserves
        earlier work.
      </p>

      <h2>Current product boundary</h2>

      <ul>
        <li>
          The Rust workspace contains <code>packages/dits-core</code> and <code>apps/cli</code>.
        </li>
        <li>Local history, chunk storage, and exact checkout are the core alpha claim.</li>
        <li>MP4, FACR, photo, proxy, VFS, and semantic graph paths need broader proof.</li>
        <li>The separate experimental research worker has no role in product operation.</li>
        <li>
          The former backend under <code>legacy/backend-crates</code> is historical.
        </li>
        <li>API, SDK, P2P, cloud, and deployment pages describe design unless explicitly promoted.</li>
        <li>
          The research agenda is{" "}
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/RESEARCH.md">RESEARCH.md</a>.
          Structure-aware media measurements are experimental source-build evidence.
        </li>
      </ul>

      <Callout type="note" title="Evidence standard" className="not-prose my-8">
        A performance or compatibility claim should name its fixture, method, environment, Dits commit, and
        raw artifact. Component microbenchmarks do not establish end-to-end repository performance.
      </Callout>
    </div>
  );
}

export const Route = createFileRoute("/docs/")({
  head: () => toHead(metadata, "/docs"),
  component: DocsPage,
});
