import { useId, useState } from "react";
import { DITS, type Metric, type Tool } from "@/lib/comparison/data";
import { CHART_TEXT } from "@/lib/comparison/explain";
import { formatBytes, formatCount, formatMoney, formatSeconds, listOf } from "@/lib/comparison/format";
import { S3_PRICE, yearOf, type Year } from "@/lib/comparison/year";
import { Slider } from "@/components/ui/slider";
import { Bar, ToolName } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";

/** What the clean-up saves is only worth a mention when somebody would notice. */
const size = ({ history, tidied }: Year) => `${formatBytes(history)}${tidied !== null && tidied < 0.95 * history ? `, or ${formatBytes(tidied)} after its clean-up,` : ""}`;
const monthly = (year: Year) => formatMoney((year.history / 1e9) * S3_PRICE);

/** The measured averages, multiplied by a year of work. Always labelled as an estimate. */
export function Calculator() {
  const { data, tests, rival, work } = useCompare();
  const [weekly, setWeekly] = useState(20);
  const slider = useId();
  const dits = data.tools.find((tool) => tool.id === DITS) as Tool;
  const copies = data.tools.find((tool) => tool.id === "copies");
  const shown = [dits, rival, ...(copies && copies !== rival ? [copies] : [])];
  const years = shown.flatMap((tool) => {
    const year = yearOf(data, tests, tool.id, weekly);
    return year ? [{ tool, year }] : [];
  });
  const [own, other] = [dits, rival].map((tool) => years.find((entry) => entry.tool === tool)?.year);
  const failed = shown.filter((tool) => !years.some((entry) => entry.tool === tool));
  const unknown = years.filter(({ year }) => year.tidied === null).map(({ tool }) => tool.name);

  return (
    <ChartCard
      title="A year of edits like these"
      text={CHART_TEXT.calculator}
      takeaway={
        own && other
          ? `Estimate: after ${formatCount(own.edits)} edits, the history takes ${size(own)} with Dits and ${size(other)} with ${rival.name}.`
          : `There is no estimate for ${listOf(failed.map((tool) => tool.name))}, because one of these tests failed.`
      }
      table={() => ({
        head: ["Tool", "History", "After a clean-up", "Waiting", "On Amazon S3, a month"],
        rows: data.tools
          .flatMap((tool) => {
            const year = yearOf(data, tests, tool.id, weekly);
            return year ? [{ tool, year }] : [];
          })
          .sort((a, b) => a.year.history - b.year.history)
          .map(({ tool, year }) => ({
            key: tool.id,
            cells: [<ToolName key="name" tool={tool} rival={rival.id} />, formatBytes(year.history), year.tidied === null ? "Not known" : formatBytes(year.tidied), formatSeconds(year.waiting), monthly(year)],
          })),
      })}
      note={`This is what our tests add up to, not what your year will cost: the average of ${tests.length === 1 ? "this test" : `these ${tests.length} tests`}${work === "all" ? ", every kind of work counting the same" : ` for ${data.categories[work].toLowerCase()}`}, multiplied by the number of edits. Amazon's list price for S3 Standard was $${S3_PRICE} for a GB and month in December 2026.`}
    >
      <div className="max-w-xl">
        <label htmlFor={slider} className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium">How many edits do you save in a week?</span>
          <output htmlFor={slider} className="text-lg font-semibold tabular-nums">
            {weekly}
          </output>
        </label>
        <Slider id={slider} min={1} max={200} value={weekly} onChange={(event) => setWeekly(Number(event.target.value))} className="mt-1" />
      </div>
      <div className="mt-7 grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <Block title="On your disk after a year" entries={years} metric="space_first" rival={rival.id} value={(year) => year.history} light={(year) => year.history - (year.tidied ?? year.history)} />
        <Block title="Waiting for saves in a year" entries={years} metric="save_first" rival={rival.id} value={(year) => year.waiting} />
      </div>
      <div className="mt-7 max-w-[68ch] space-y-2 text-sm leading-6 text-muted-foreground">
        {own && other && (
          <p>
            Keep that history on Amazon S3, and it costs {monthly(own)} a month with Dits and {monthly(other)} with {rival.name}.
          </p>
        )}
        {unknown.length > 0 && <p>The clean-up of {listOf(unknown)} shrinks the first version too, so its year would come out smaller than shown. Two versions cannot tell us by how much.</p>}
      </div>
    </ChartCard>
  );
}

function Block({
  title,
  entries,
  metric,
  rival,
  value,
  light,
}: {
  title: string;
  entries: { tool: Tool; year: Year }[];
  /** Only decides how the number is written. */
  metric: Metric;
  rival: string;
  value: (year: Year) => number;
  /** The part of the bar that a clean-up would remove. */
  light?: (year: Year) => number;
}) {
  const top = Math.max(1, ...entries.map(({ year }) => value(year)));
  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-sm font-medium">{title}</h4>
      <ul>
        {entries.map(({ tool, year }) => {
          const x = value(year);
          return <Bar key={tool.id} tool={tool} metric={metric} rival={rival} top={top} reading={{ value: x, min: x, max: x, flush: light?.(year) }} />;
        })}
      </ul>
    </div>
  );
}
