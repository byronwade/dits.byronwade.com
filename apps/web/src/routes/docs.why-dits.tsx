import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { Link } from "@tanstack/react-router";

import { DocPageHeader } from "@/components/doc-page-header";
import { Callout } from "@/components/ui/callout";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Why Evaluate Dits - Fit, Trade-offs, and Alternatives",
  description:
    "When the Dits local alpha may be worth evaluating, when to keep Git LFS, Xet, Perforce, a cloud drive, or a review platform, and what Dits still must prove.",
  canonical: "https://dits.byronwade.com/docs/why-dits",
});

const alternatives = [
  {
    option: "Git",
    chooseWhen: "The repository is primarily code and text with modest binary assets.",
    ditsQuestion: "Does chunked large-asset history justify adding an immature tool?",
  },
  {
    option: "Git LFS",
    chooseWhen: "Hosting compatibility and a familiar pointer workflow matter most.",
    ditsQuestion: "How much of each large file stays byte-identical after your typical edit?",
  },
  {
    option: "Xet",
    chooseWhen: "You need Git-compatible storage that reuses chunks across large files.",
    ditsQuestion: "Does separating media from metadata help on your actual files?",
  },
  {
    option: "Perforce or Unity Version Control",
    chooseWhen: "The team needs mature locks, administration, partial workspaces, and support now.",
    ditsQuestion: "Which parts of your project can you safely evaluate offline?",
  },
  {
    option: "LucidLink, Frame.io, or a cloud drive",
    chooseWhen: "Fast access, review, approval, or simple sharing is the primary job.",
    ditsQuestion: "Can you recover the exact source files behind a reviewed version?",
  },
] as const;

function WhyDitsPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Evaluation"
        title="Why evaluate Dits?"
        description="A creative project can span camera files, edit decisions and code. Dits keeps their history together on your machine, so you can return to the set of files that produced a particular cut."
      />

      <Callout type="warning" title="Protect your originals during the alpha" className="not-prose my-6">
        Use a disposable or independently backed-up project and verify restored
        bytes. The CLI is local first. Compatible source builds can receive a branch from a trusted
        source experimentally. Hosted collaboration and network push are unavailable.
      </Callout>

      <h2>Go back to the files behind a cut</h2>
      <p>
        Say the client likes the timing from Tuesday and the colors from Thursday.
        When timing and color live in separate files, you can keep the camera original,
        the timing file and the grade in a single history. Check out Tuesday’s branch,
        inspect what changed, then try a new combination on a separate branch.
      </p>
      <p>
        Dits records the files you give it. It cannot recover the timeline from a finished
        movie. Keep the project file, settings and scripts alongside the source.
        The <Link to="/docs/getting-started">two-commit example</Link> shows how to
        verify what you get back.
      </p>
      <h2>Look at the edit you make most often</h2>
      <p>
        Correcting metadata can leave the media bytes intact. A new export can change the
        whole stream. Try both on a copy of your own material, measure how much storage the
        next commit adds and compare the result with your current workflow.
        The <Link to="/benchmarks" hash="media">engine measurements</Link> include a
        metadata edit and the time it took to switch between versions of a 200-file project.
      </p>

      <h2>When to wait</h2>

      <p>
        Wait if you need reliable multi-user synchronization, enterprise policy,
        broad format guarantees, supported plug-ins, service-level commitments,
        or proven performance at your scale. Established alternatives already
        provide many of those capabilities.
      </p>

      <h2>Choose for the job</h2>

      <div className="not-prose my-8 overflow-x-auto rounded-xl border border-border">
        <Table scrollLabel="When to choose each tool">
          <TableHeader>
            <TableRow>
              <TableHead>Option</TableHead>
              <TableHead>Choose it when</TableHead>
              <TableHead>Question Dits must answer</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {alternatives.map((alternative) => (
              <TableRow key={alternative.option}>
                <TableCell className="font-medium">{alternative.option}</TableCell>
                <TableCell className="min-w-48 whitespace-normal">{alternative.chooseWhen}</TableCell>
                <TableCell className="min-w-48 whitespace-normal">{alternative.ditsQuestion}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <h2>Why edits are part of the research</h2>
      <p>
        Tools already exist for splitting files, storing matching pieces once and keeping a history.
        Dits brings these together for mixed projects. The next question is whether a receiver
        with the source can rebuild an exact result from a small, verifiable instruction.
      </p>
      <p>
        <Link to="/how-it-works" hash="media-research">Selected experimental edits</Link> work
        this way on prepared inputs. A general record of every edit, dependency and output
        remains a design goal. Keeping the original files is still essential.
      </p>

      <h2>How to run a useful trial</h2>

      <ol>
        <li>Choose disposable or independently backed-up representative data.</li>
        <li>Record the Dits version, filesystem, OS, file types, and commands.</li>
        <li>Commit controlled edits and inspect object-store growth.</li>
        <li>Check out every version and compare exact hashes.</li>
        <li>Interrupt operations and run integrity/recovery paths.</li>
        <li>Report favorable and unfavorable behavior with reproducible fixtures.</li>
      </ol>

      <Callout type="note" title="Continue" className="not-prose my-8">
        Read the <Link to="/docs/getting-started">getting-started guide</Link>,
        the <Link to="/docs/roadmap">status and roadmap</Link>, and the
        <Link to="/benchmarks">benchmark limitations</Link> before evaluating.
      </Callout>
    </div>
  );
}

export const Route = createFileRoute("/docs/why-dits")({
  head: () => toHead(metadata, "/docs/why-dits"),
  component: WhyDitsPage,
});
