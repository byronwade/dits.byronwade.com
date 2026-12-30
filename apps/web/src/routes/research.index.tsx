import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Callout } from "@/components/ui/callout";
import { active, all, proposals, studies } from "@/lib/research/catalog";
import { date, outcome, points, reviewed, titleOf, url } from "@/lib/research/reading";
import { toHead } from "@/lib/metadata";
import { ReadLink, researchMetadata, ReviewLabel, Section } from "@/components/research/common";
import { ReuseChart } from "@/components/research/reuse-chart";
import { priorities } from "@/components/research/priorities";

const meta = researchMetadata(
  "",
  "Research",
  "Explore the Dits scientific record, the limits of exact chunk reuse and the evidence behind each investigation.",
);

function Research() {
  const negative = studies.find((e) => e.report.result.verdict === "rejected");
  const supported = studies.some((e) => e.report.result.verdict === "accepted");
  const reproduced = studies.filter((e) => reviewed(e.report)).length;
  const withdrawn = all.filter((e) => e.report.status === "withdrawn");
  return (
    <>
      <section className="research-lead grid items-center gap-8 py-10 sm:gap-10 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="mb-5 flex items-center gap-3 text-sm font-medium text-muted-foreground">
            <span className="h-px w-8 bg-brand" /> Scientific record
          </p>
          <h1 className="max-w-xl text-balance text-5xl font-semibold leading-tight tracking-tight sm:text-6xl">
            {negative && supported ? "Where an edit lands matters." : "How much information can we reuse?"}
          </h1>
          <p className="mt-6 max-w-lg text-pretty text-lg leading-8 text-muted-foreground">
            How much of a file can you still recognize after moving its contents by just one byte?
            {studies.length > 0 &&
              " Compare two ways to split a file, then inspect the exact bytes each method can reuse."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" render={<Link to="/research/findings" />}>
              Explore findings <ArrowRight />
            </Button>
            <Button size="lg" variant="outline" render={<Link to="/research/experiments" />}>
              Inspect experiments
            </Button>
          </div>
        </div>
        {studies.length > 0 && (
          <ReuseChart
            studies={studies.map(({ report: { id, condition, panel, result } }) => ({
              id,
              condition,
              panel,
              result,
            }))}
          />
        )}
      </section>

      {negative && (
        <Callout
          type="warning"
          title={`${titleOf(negative.report)} · negative result`}
          className="mb-12 p-5 [&_[data-slot=alert-title]]:text-foreground"
        >
          <p>
            {outcome(negative.report)} A universal advantage for FastCDC would contradict this evidence.{" "}
            <Link className="font-medium underline underline-offset-4" to={url(negative)}>
              Read the counterexample
            </Link>
          </p>
        </Callout>
      )}

      <div className="grid gap-5 pb-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <h2 className="step-title">How to read the record</h2>
        <div className="space-y-4 leading-7 text-muted-foreground">
          <p>
            Start with a question. An investigation defines the inputs and the test before a run.
            A finding reports the outcome for those particular inputs. A different file or edit
            can give a different result.
          </p>
          <p>
            Open a report to check its method, result and review status. The timeline keeps earlier
            editions and corrections visible. A research result alone does not change what the
            released CLI can do.
          </p>
        </div>
      </div>
      <Section id="investigations" title="Investigation reports">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          {studies.length} completed · {reproduced} computationally reproduced · {active.length} active in the public record.
          {reproduced > 0 &&
            " The separate computational review used the same core and host. It carries no independent human attestation."}
        </p>
        <ul className="divide-y divide-border">
          {studies.map((e) => (
            <li key={e.report.id}>
              <Link
                to={url(e)}
                className="group grid grid-cols-[1fr_auto] items-center gap-4 py-6 sm:grid-cols-[10rem_1fr_auto_auto] sm:gap-6"
              >
                <div className="font-mono text-xs text-muted-foreground">
                  <span className="text-foreground">{e.report.id}</span>
                  <span className="mt-1.5 block">{date(e.report.completed)}</span>
                </div>
                <div className="col-span-2 row-start-2 space-y-2 sm:col-span-1 sm:row-auto">
                  <h3 className="text-xl font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4">
                    {titleOf(e.report)}
                  </h3>
                  <ReviewLabel study={e.report} />
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-medium tabular-nums">{points(e.report.result.mean_delta)}</p>
                  <span className="text-xs text-muted-foreground">Panel mean</span>
                </div>
                <ChevronRight className="hidden size-4 text-muted-foreground sm:block" />
              </Link>
            </li>
          ))}
          {[...active, ...proposals, ...withdrawn].map((e) => (
            <li className="py-6" key={e.report.id}>
              <Link className="group grid items-start gap-3 sm:grid-cols-[10rem_1fr_auto] sm:gap-6" to={url(e)}>
                <div className="space-y-2">
                  <span className="block font-mono text-xs">{e.report.id}</span>
                  <Badge variant="outline" className="capitalize">
                    {e.report.status}
                  </Badge>
                </div>
                <h3 className="max-w-3xl text-lg font-medium leading-7 group-hover:underline group-hover:underline-offset-4">
                  {"question" in e.report ? e.report.question : "Withdrawal notice"}
                </h3>
                <ChevronRight className="hidden size-4 self-center text-muted-foreground sm:block" />
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <div className="grid gap-x-16 lg:grid-cols-2">
        <Section id="method" title="How we test a claim">
          <p className="leading-7 text-muted-foreground">
            We record a question, competing explanations and a decision rule before comparing methods.
            We preserve raw outputs, failed attempts and disagreements. A simulation can test a precise
            computational claim. Physical validation needs a different experiment.
          </p>
          <p className="leading-7 text-muted-foreground">
            Scientific review and public disclosure have separate approvals. A product change also needs
            an engineering proposal, benchmarks and a release decision.
          </p>
          <ReadLink href="/research/timeline">Follow the research history</ReadLink>
        </Section>
        <Section id="priorities" title="Five research priorities">
          <ol className="space-y-3">
            {priorities.map((p, i) => (
              <li key={p.title} className="flex gap-4">
                <span className="pt-1 font-mono text-xs text-muted-foreground">0{i + 1}</span>
                <Link
                  className="font-medium hover:underline hover:underline-offset-4"
                  to="/research/roadmap"
                  hash={`priority-${i + 1}`}
                >
                  {p.title}
                </Link>
              </li>
            ))}
          </ol>
          <ReadLink href="/research/roadmap">Open the scientific roadmap</ReadLink>
        </Section>
      </div>
    </>
  );
}

export const Route = createFileRoute("/research/")({
  head: () => toHead(meta, "/research"),
  component: Research,
});
