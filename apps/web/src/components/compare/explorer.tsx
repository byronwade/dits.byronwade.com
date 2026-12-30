import { useState } from "react";
import { DITS, isMeasured, MEASURED_ONCE, readingOf, type Metric, type Test, type Tool } from "@/lib/comparison/data";
import { METRIC_TEXT, realLife } from "@/lib/comparison/explain";
import { formatBytes, formatCount, formatMetric, formatTrouble, listOf, sentence } from "@/lib/comparison/format";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { RankBars, ToolName } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";

/** One test at a time: what happens in it, and how every tool did. The chosen test is the same in all of these charts. */
export function Explorer({ metrics, brief = false }: { metrics: Metric[]; /** The story of the edit is already told further up. */ brief?: boolean }) {
  const { data, test, rival } = useCompare();
  const [metric, setMetric] = useState(metrics[0]);
  const words = METRIC_TEXT[metric];
  const dits = data.tools.find((tool) => tool.id === DITS) as Tool;
  const of = (id: string) => readingOf(data, test.id, id, metric);
  const rows = data.tools.map((tool) => ({ tool, reading: of(tool.id) })).filter((row) => row.reading !== null);
  const marks = rows.filter(({ tool }) => !tool.ranked).map(({ tool }) => tool.name);
  const once = data.run.rounds === 1 || MEASURED_ONCE.includes(metric);
  return (
    <ChartCard
      title={words.title}
      text={{ what: words.what, how: words.how, life: realLife(metric, of(DITS), of(rival.id), rival.name) }}
      takeaway={sentence(metric, { name: dits.name, reading: of(DITS) }, { name: rival.name, reading: of(rival.id) })}
      controls={
        metrics.length > 1 && (
          <div className="no-scrollbar -mx-1 max-w-full overflow-x-auto px-1 py-0.5">
            <SegmentedControl className="whitespace-nowrap" value={metric} onValueChange={setMetric} options={metrics.map((value) => ({ value, label: METRIC_TEXT[value].label }))} />
          </div>
        )
      }
      table={() => ({
        head: ["Tool", "Middle", "Lowest", "Highest"],
        rows: [...rows]
          .sort((a, b) => (isMeasured(a.reading) ? a.reading.value : Infinity) - (isMeasured(b.reading) ? b.reading.value : Infinity))
          .map(({ tool, reading }) => ({
            key: tool.id,
            cells: [
              <ToolName key="name" tool={tool} rival={rival.id} />,
              ...(isMeasured(reading)
                ? [reading.value, reading.min, reading.max].map((value) => formatMetric(metric, value))
                : [reading ? formatTrouble(reading) : "", "", ""]),
            ],
          })),
      })}
      note={
        <>
          {once
            ? "This was measured once for each tool, so a small difference may be chance."
            : `Bars show the middle one of ${data.run.rounds_done < data.run.rounds ? "the runs so far" : `${data.run.rounds} runs`} and the thin line all of them, from the lowest to the highest.`}
          {marks.length > 0 &&
            ` ${listOf(marks)} ${marks.length > 1 ? "are" : "is"} there to compare with${once ? "" : ", ran once"} and ${marks.length > 1 ? "take" : "takes"} no place in the ranking.`}
        </>
      }
    >
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[15rem_1fr]">
        <TestPicker />
        <div className="min-w-0">
          <Story test={test} brief={brief} />
          <div className="mt-7">
            <RankBars rows={rows} metric={metric} rival={rival.id} mark={metric === "space_extra" ? { value: test.new_bytes, label: "Really new" } : undefined} />
          </div>
        </div>
      </div>
    </ChartCard>
  );
}

/** A list next to the chart, or a menu on a small screen. */
function TestPicker() {
  const { data, tests, test, chooseTest } = useCompare();
  const kinds = Object.entries(data.categories).map(([id, name]) => ({ id, name, tests: tests.filter((t) => t.category === id) })).filter((kind) => kind.tests.length);
  return (
    <div>
      <label className="block lg:hidden">
        <span className="text-xs font-medium text-muted-foreground">Which edit?</span>
        <select
          value={test.id}
          onChange={(event) => chooseTest(event.target.value)}
          className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {kinds.map((kind) => (
            <optgroup key={kind.id} label={kind.name}>
              {kind.tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div role="group" aria-label="Which edit?" className="hidden space-y-3 lg:block">
        {kinds.map((kind) => (
          <div key={kind.id}>
            <p className="px-2.5 pb-1 text-xs text-muted-foreground">{kind.name}</p>
            {kind.tests.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === test.id}
                onClick={() => chooseTest(t.id)}
                className={cn(
                  "block w-full rounded-lg px-2.5 py-1.5 text-left text-sm leading-5 transition-[color,background-color,transform] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
                  t.id === test.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.title}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Story({ test, brief }: { test: Test; brief: boolean }) {
  const share = (test.new_bytes / test.bytes_after) * 100;
  const files = test.files_after > 1 ? ` in ${formatCount(test.files_after)} files` : "";
  if (brief)
    return (
      <p className="text-sm text-muted-foreground">
        The edited project has {formatBytes(test.bytes_after)}
        {files}. {formatBytes(test.new_bytes)} of that {test.new_bytes === 1 ? "is" : "are"} new.
      </p>
    );
  return (
    <div>
      <p className="max-w-[68ch] text-[0.9375rem] leading-6 text-pretty">
        {test.story} <span className="text-muted-foreground">{test.lesson}</span>
      </p>
      <Strip slices={test.strip} />
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        The edited project from its first byte to its last, {formatBytes(test.bytes_after)}
        {files}. Dark marks are places with something new: {formatBytes(test.new_bytes)}, or{" "}
        {share < 0.1 ? "less than 0.1" : share.toLocaleString("en-US", { maximumFractionDigits: share < 10 ? 1 : 0 })} percent.
      </p>
    </div>
  );
}

/** The whole project as one strip, with every changed place marked. */
export function Strip({ slices, className }: { slices: number[]; className?: string }) {
  // One path for each strength keeps this to a handful of elements.
  const strengths = new Map<number, string>();
  slices.forEach((share, i) => {
    if (share <= 0) return;
    const strength = Math.max(0.4, Math.ceil(share * 5) / 5);
    strengths.set(strength, `${strengths.get(strength) ?? ""}M${i} 0h1v1h-1z`);
  });
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${slices.length} 1`} preserveAspectRatio="none" className={cn("mt-4 h-7 w-full rounded-md bg-muted", className)}>
      {[...strengths].map(([strength, d]) => (
        <path key={strength} d={d} className="fill-foreground" fillOpacity={strength} />
      ))}
    </svg>
  );
}
