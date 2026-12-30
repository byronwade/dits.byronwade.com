import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { CompareProvider, useCompare, type CompareState } from "@/components/compare/context";
import { Calculator } from "@/components/compare/calculator";
import { ChartCard } from "@/components/compare/chart-card";
import { Engine, Research } from "@/components/compare/engine";
import { Explorer } from "@/components/compare/explorer";
import { Field } from "@/components/compare/field";
import { FilterBar } from "@/components/compare/filter-bar";
import { HeadToHead } from "@/components/compare/head-to-head";
import { Heat } from "@/components/compare/heat";
import { GrowthChart, SweepChart } from "@/components/compare/lines";
import { LiveStatus, useLive } from "@/components/compare/live";
import { Method } from "@/components/compare/method";
import { ReportCard } from "@/components/compare/report-card";
import { DamageChart, PowerChart } from "@/components/compare/safety";
import { TradeOff } from "@/components/compare/scatter";
import { ScoreBoard } from "@/components/compare/scoreboard";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { loadLatestBenchmarks, type EngineReports } from "@/lib/benchmarks";
import { DITS, type Comparison, type Tool } from "@/lib/comparison/data";
import { ENGINE_TEXT } from "@/lib/comparison/explain";
import { formatCount, formatOften } from "@/lib/comparison/format";
import { loadComparison } from "@/lib/comparison/load";
import { worked } from "@/lib/comparison/safety";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = genMeta({
  title: "Dits benchmarks | Storage, speed and recovery",
  description: "Compare local file history tools on the same projects. Explore storage use, save and restore times, failed checks, and the methods behind each result.",
  canonical: "https://dits.byronwade.com/benchmarks",
});

const DEFAULT_RIVAL = "git-lfs";

/** The two choices live in the address, so a view can be shared. */
interface Choices {
  work?: string;
  with?: string;
}

export const Route = createFileRoute("/benchmarks")({
  validateSearch: (search: Record<string, unknown>): Choices => ({
    work: typeof search.work === "string" ? search.work : undefined,
    with: typeof search.with === "string" ? search.with : undefined,
  }),
  loader: async () => {
    const [comparison, reports] = await Promise.all([loadComparison(), loadLatestBenchmarks()]);
    return { comparison, reports };
  },
  staleTime: Infinity,
  head: () => toHead(metadata, "/benchmarks"),
  component: BenchmarksPage,
});

function BenchmarksPage() {
  const { comparison, reports } = Route.useLoaderData();
  return (
    // The notice belongs to the page here, so that it cannot cover the filter bar.
    <div className="min-h-screen bg-background pt-16">
      <Header inlineNotice />
      <main id="main-content">
        {comparison ? <Report first={comparison} reports={reports} /> : <NoRunYet reports={reports} />}
      </main>
      <Footer />
    </div>
  );
}

const CHAPTERS = [
  { id: "overview", name: "Overview" },
  { id: "space", name: "Disk space" },
  { id: "waiting", name: "Waiting" },
  { id: "load", name: "Load on the computer" },
  { id: "bigger", name: "Bigger projects" },
  { id: "safety", name: "When things go wrong" },
  { id: "year", name: "A year of edits" },
  { id: "inside", name: "Inside Dits" },
  { id: "method", name: "How we tested" },
];

function Report({ first, reports }: { first: Comparison; reports: EngineReports }) {
  const live = useLive(first);
  const state = useChoices(live.data);
  const { data } = live;
  const others = data.tools.filter((tool) => tool.ranked && tool.id !== DITS).length;
  return (
    <CompareProvider value={state}>
      <Hero others={others}>
        <LiveStatus {...live} />
      </Hero>
      <FilterBar chapters={CHAPTERS} />
      <div className="container pb-24 sm:pb-32">
        <div id="overview" className="scroll-mt-36 space-y-6 pt-10">
          <ReportCard />
          <Caution />
          <HeadToHead />
          <ScoreBoard />
        </div>

        <Chapter id="space" title="How much disk space does my history take?" intro="You keep every version, so this adds up. Pick an edit to see what each tool stored for it.">
          <Explorer metrics={["space_total", "space_tidied", "space_first", "space_extra", "space_everything"]} />
          <Heat />
          <GrowthChart />
        </Chapter>

        <Chapter id="waiting" title="How long do I have to wait?" intro="For a save, for an old version, and for the answer to a simple question.">
          <Explorer brief metrics={["save_change", "save_first", "restore_first", "restore_latest", "verify", "tidy"]} />
          <TradeOff />
          <Explorer brief metrics={["status_changed", "status_clean"]} />
        </Chapter>

        <Chapter id="load" title="How hard does my computer have to work?" intro="See how much processor time, memory and disk activity each save needed. Battery use was outside this test.">
          <Explorer brief metrics={["cpu_change", "cpu_first", "memory_change", "memory_first", "written_change"]} />
        </Chapter>

        <Chapter id="bigger" title="What if my projects are bigger?" intro="The same steps with bigger files, and then with more of them. These charts do not depend on the kind of work you chose above.">
          {Object.values(data.sweeps).some(Boolean) ? (
            <>
              <SweepChart kind="size" />
              <SweepChart kind="files" />
            </>
          ) : (
            <NotYet />
          )}
        </Chapter>

        <Chapter id="safety" title="What if something goes wrong?" intro="We simulated damage and interruptions on disposable copies of one small project. The results apply to this setup only.">
          {data.safety ? (
            <>
              <DamageChart />
              <PowerChart />
            </>
          ) : (
            <NotYet />
          )}
        </Chapter>

        <Chapter id="year" title="What does that add up to for me?" intro="Estimate a year of storage and waiting time from your own workload. This is a projection.">
          <Calculator />
        </Chapter>

        <Chapter id="inside" title="What goes on inside Dits?" intro="Dits' own test bench, without any rival. It shows where the time goes, and what we are trying out to make it faster.">
          <Engine reports={reports} />
          <Research />
        </Chapter>

        <Chapter id="method" title="How did we test?" intro="The Dits team ran these tests. We published the method, inputs, commands and failures so you can check the comparisons yourself.">
          <Method />
        </Chapter>
      </div>
    </CompareProvider>
  );
}

/** Local state answers at once. The address follows quietly, without a new entry in the history. */
function useChoices(data: Comparison): CompareState {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const work = search.work ?? "all";
  const rivalId = search.with ?? DEFAULT_RIVAL;
  const [testId, setTestId] = useState<string>();

  const kind = Object.hasOwn(data.categories, work) && data.tests.some((test) => test.category === work) ? work : "all";
  const tests = kind === "all" ? data.tests : data.tests.filter((test) => test.category === kind);
  const rivals = data.tools.filter((tool) => tool.id !== DITS);
  const rival = [rivalId, DEFAULT_RIVAL].map((id) => rivals.find((tool) => tool.id === id)).find((tool): tool is Tool => tool !== undefined) ?? rivals[0];
  const share = (choices: Choices) => void navigate({ search: (before) => ({ ...before, ...choices }), replace: true, resetScroll: false });

  return {
    data,
    work: kind,
    tests,
    rival,
    test: tests.find((test) => test.id === testId) ?? tests[0],
    chooseWork: (next) => share({ work: next === "all" ? undefined : next }),
    chooseRival: (next) => share({ with: next === DEFAULT_RIVAL ? undefined : next }),
    chooseTest: setTestId,
  };
}

function Hero({ others, children }: { others: number; children: ReactNode }) {
  const { data } = useCompare();
  const { run } = data;
  return (
    <section className="container grid items-end gap-x-16 gap-y-12 pt-14 pb-10 sm:pt-20 sm:pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:gap-x-24">
      <div>
        <h1 className="max-w-[14ch] text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl xl:text-7xl">How does Dits compare?</h1>
        <p className="mt-6 max-w-[54ch] text-lg leading-8 text-pretty">
          We compared an unreleased build of Dits with {others} other ranked tools and {data.tools.length - others - 1} reference entries. Explore storage, waiting time and whether each tool returned every file intact.
        </p>
        <p className="mt-4 max-w-[62ch] leading-7 text-pretty text-muted-foreground">
          {data.tests.length} edits on one shared Linux machine. We scheduled each ranked tool {formatOften(run.rounds)} per edit and each reference once. We checked {formatCount(run.restores_checked)} restores against the original files.
        </p>
        {run.disturbed_kept > 0 && (
          <p className="mt-3 max-w-[62ch] text-sm leading-6 text-pretty text-muted-foreground">
            Background activity affected {formatCount(run.disturbed_kept)} of {formatCount(run.kept)} retained measurements.
            Treat close timings with caution.{" "}
            <a href="#method" className="underline underline-offset-4 hover:text-foreground">How we tested</a>
          </p>
        )}
        <div className="mt-7">{children}</div>
      </div>
      <Field />
    </section>
  );
}

function Chapter({ id, title, intro, children }: { id: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 pt-24 sm:pt-32">
      <h2 id={`${id}-title`} className="max-w-[22ch] text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-5xl sm:leading-[1.08]">
        {title}
      </h2>
      <p className="mt-4 max-w-[60ch] text-lg leading-8 text-pretty text-muted-foreground">{intro}</p>
      <div className="mt-9 space-y-6">{children}</div>
    </section>
  );
}

const NotYet = () => <p className="max-w-[60ch] leading-7 text-pretty text-muted-foreground">This has not been measured with the present version yet. The results will appear here.</p>;

/** Says it at the top when the safety test found that Dits can lose work. */
function Caution() {
  const { data } = useCompare();
  const power = data.safety?.tools[DITS]?.power;
  if (!worked(power)) return null;
  const { during, after, tries } = power;
  const bad = during.stuck + during.lost + after.stuck + after.lost;
  if (bad === 0) return null;
  return (
    <Callout type="important" title="Keep a second copy of what you save with Dits">
      <p>
        After a simulated interruption during or just after a save, the development build of Dits could not continue in {bad} of {tries.during + tries.after} cases.{" "}
        <a href="#safety" className="underline underline-offset-4">
          See the test
        </a>
      </p>
    </Callout>
  );
}

const REPOSITORY = "https://github.com/byronwade/dits.byronwade.com";

function NoRunYet({ reports }: { reports: EngineReports }) {
  const { adapterChecks } = reports;
  const checkedTools = adapterChecks
    ? Array.from(new Set(adapterChecks.batches.flatMap((batch) => batch.tools)))
    : [];
  const failedTools = new Set(adapterChecks?.outcome.failed ?? []);
  return (
    <div className="container pt-14 pb-24 sm:pt-24">
      <h1 className="max-w-[16ch] text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl">How does Dits compare?</h1>
      <p className="mt-6 max-w-[64ch] text-lg leading-8 text-pretty text-muted-foreground">
        The full 50-tool, three-round timed comparison plus corruption and power-cut recovery tests (under{" "}
        <a
          href={`${REPOSITORY}/blob/5fa677f7518ea98b8815fb818a4905ff2fa59783/benchmarks/comparative/PROTOCOL.md`}
          className="underline decoration-foreground/30 underline-offset-4 transition-colors duration-150 hover:text-foreground hover:decoration-foreground"
        >
          PROTOCOL.md
        </a>
        ) is currently running. No rankings or scores are published until the complete run finishes and passes audit. Meanwhile, the verified December 29, 2026 engine timings, packfile durability measurements, conformance proofs, and 50-tool restore preflight checks are shown below.
      </p>
      <div className="mt-12 space-y-6">
        {adapterChecks && (
          <ChartCard
            title="Did every tool pass the restore checks before timing?"
            text={ENGINE_TEXT.preflight}
            takeaway={`${adapterChecks.outcome.passed} of ${adapterChecks.outcome.checked} tool entries passed both three-version restore checks before timing. ${
              adapterChecks.outcome.failed.length > 0
                ? `${adapterChecks.outcome.failed.join(", ")} failed.`
                : "All checked entries passed."
            }`}
            controls={
              <StatusPill tone="neutral">
                {adapterChecks.outcome.passed} of {adapterChecks.outcome.checked} passed
              </StatusPill>
            }
            table={() => ({
              head: ["Batch", "Tools checked", "Result", "Notes"],
              rows: adapterChecks.batches.map((batch) => ({
                key: String(batch.batch),
                cells: [
                  `Batch ${batch.batch}`,
                  formatCount(batch.tools.length),
                  batch.exit_status === 0 ? "Passed" : "Errors logged",
                  batch.note ?? "Initial run",
                ],
              })),
            })}
            note="Compatibility checks run before timing and contribute no performance scores. Retired biased reports are kept in the archive for provenance and excluded from scoring."
          >
            <div className="space-y-5">
              <div aria-hidden="true" className="flex flex-wrap gap-1.5">
                {checkedTools.map((toolId) => (
                  <span
                    key={toolId}
                    title={toolId}
                    className={cn(
                      "size-3.5 rounded-[3px]",
                      failedTools.has(toolId) ? "bg-destructive" : "bg-foreground/70",
                    )}
                  />
                ))}
              </div>
              <Callout type="important" title="Preflight finding">
                <p>
                  {adapterChecks.outcome.finding} LayerFS passed after installing its verified Linux mount bundle.
                </p>
              </Callout>
              <div className="flex flex-wrap gap-3">
                <Button className="h-10 px-4" render={<a href="/benchmarks/comparative/adapter-checks.json" download>Download setup log</a>} />
                <Button variant="outline" className="h-10 px-4" render={<a href={`${REPOSITORY}/blob/5fa677f7518ea98b8815fb818a4905ff2fa59783/benchmarks/comparative/PROTOCOL.md`}>Read the comparison rules</a>} />
                <Button variant="outline" className="h-10 px-4" render={<a href={`${REPOSITORY}/tree/3416c374f92b40f264acbc7c94eebb58050fae38/benchmarks/comparative/archive`}>Archived older reports</a>} />
              </div>
            </div>
          </ChartCard>
        )}
        <Engine reports={reports} />
        <Research />
      </div>
    </div>
  );
}
