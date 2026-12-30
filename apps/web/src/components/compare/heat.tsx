import { useState } from "react";
import { DITS, isMeasured, readingOf, type Test, type Tool } from "@/lib/comparison/data";
import { CHART_TEXT } from "@/lib/comparison/explain";
import { formatBytes, formatTrouble, listOf } from "@/lib/comparison/format";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { ToolName } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";
import { TipArea } from "./tip-area";

/** What an edit adds is what Dits is made for, so it comes second. */
const VIEWS = {
  tidied: { metric: "space_tidied", label: "Both versions after a clean-up", title: "How much space do both versions need?", text: CHART_TEXT.heatTidied, top: 200 },
  extra: { metric: "space_extra", label: "What an edit adds", title: "How much is stored again after each edit?", text: CHART_TEXT.heat, top: 100 },
} as const;
type View = keyof typeof VIEWS;

/** How much of the project every tool stores, for every edit. */
export function Heat() {
  const { data, tests, rival, chooseTest } = useCompare();
  const [view, setView] = useState<View>("tidied");
  const { metric, title, text, top } = VIEWS[view];
  const of = (tool: Tool, test: Test) => readingOf(data, test.id, tool.id, metric);
  const share = (tool: Tool, test: Test) => {
    const reading = of(tool, test);
    return isMeasured(reading) ? Math.max(0, (reading.value / test.bytes_after) * 100) : null;
  };
  const average = (tool: Tool) => {
    const shares = tests.map((test) => share(tool, test));
    return shares.some((x) => x === null) ? Infinity : (shares as number[]).reduce((sum, x) => sum + x, 0) / shares.length;
  };
  const tools = data.tools
    .filter((tool) => tests.some((test) => of(tool, test)))
    .map((tool) => ({ tool, average: average(tool) }))
    .sort((a, b) => a.average - b.average || a.tool.name.localeCompare(b.tool.name));
  const [own, other] = [DITS, rival.id].map((id) => tools.find(({ tool }) => tool.id === id)?.average ?? Infinity);
  const failed = [...(Number.isFinite(own) ? [] : ["Dits"]), ...(Number.isFinite(other) ? [] : [rival.name])];
  const say = (x: number) => `${Math.round(x)} percent`;
  const edits = tests.length === 1 ? "For this edit" : `On average over these ${tests.length} edits`;
  const takeaway = () => {
    if (failed.length) return `${listOf(failed)} failed ${tests.length === 1 ? "this edit" : "one of these edits"}, so there is no average to compare.`;
    return view === "extra"
      ? `${edits}, Dits stores ${say(own)} of the project again and ${rival.name} ${say(other)}.`
      : `${edits}, both versions together take ${say(own)} of the project's size with Dits and ${say(other)} with ${rival.name}.`;
  };

  return (
    <ChartCard
      title={title}
      text={text}
      takeaway={takeaway()}
      controls={
        <div className="no-scrollbar -mx-1 max-w-full overflow-x-auto px-1 py-0.5">
          <SegmentedControl className="whitespace-nowrap" value={view} onValueChange={setView} options={(Object.keys(VIEWS) as View[]).map((value) => ({ value, label: VIEWS[value].label }))} />
        </div>
      }
      table={() => ({
        head: ["Tool", ...tests.map((test) => test.title)],
        rows: tools.map(({ tool }) => ({
          key: tool.id,
          cells: [
            <ToolName key="name" tool={tool} rival={rival.id} />,
            ...tests.map((test) => {
              const reading = of(tool, test);
              return isMeasured(reading) ? formatBytes(reading.value) : reading ? formatTrouble(reading) : "";
            }),
          ],
        })),
      })}
      note={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          Percent of the edited project
          <span aria-hidden="true" className="inline-flex items-center gap-1.5">
            0
            <span className="flex overflow-hidden rounded-sm">
              {[0, 0.25, 0.5, 0.75, 1].map((x) => (
                <span key={x} className="h-3 w-6" style={{ background: shade(x) }} />
              ))}
            </span>
            {top}
          </span>
          A cross means the tool failed. Sorted by the average.
        </span>
      }
    >
      <TipArea
        describe={(key) => {
          const [id, at] = key.split(" ");
          const tool = data.tools.find((t) => t.id === id) as Tool;
          const test = tests[Number(at)];
          if (!test) return null;
          const reading = of(tool, test);
          return (
            <>
              <p className="font-medium">
                {tool.name}, {test.title.toLowerCase()}
              </p>
              <p className="text-muted-foreground">
                {!isMeasured(reading)
                  ? reading && formatTrouble(reading)
                  : view === "extra"
                    ? `Stored ${formatBytes(Math.max(0, reading.value))} again. Really new were ${formatBytes(test.new_bytes)} of ${formatBytes(test.bytes_after)}.`
                    : `Both versions take ${formatBytes(reading.value)}. The edited project alone has ${formatBytes(test.bytes_after)}.`}
              </p>
            </>
          );
        }}
      >
        <div className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
          <div className="grid w-full gap-x-0.5 gap-y-0.5" style={{ gridTemplateColumns: `minmax(8.5rem, 11rem) repeat(${tests.length}, minmax(2.6rem, 1fr))` }}>
            <span className="sticky left-0 z-10 bg-card" />
            {tests.map((test) => (
              <button
                key={test.id}
                type="button"
                onClick={() => chooseTest(test.id)}
                className="flex h-32 items-end justify-center rounded-md pb-2 text-xs text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="max-h-28 rotate-180 text-left leading-4 [writing-mode:vertical-rl]">{test.title}</span>
              </button>
            ))}
            {tools.map(({ tool }) => (
              <div key={tool.id} className="col-span-full grid grid-cols-subgrid">
                <ToolName tool={tool} rival={rival.id} className="sticky left-0 z-10 h-7 bg-card pr-3" />
                {tests.map((test, i) => {
                  const x = share(tool, test);
                  return (
                    <span
                      key={test.id}
                      data-tip={`${tool.id} ${i}`}
                      className={cn(
                        "grid h-7 place-items-center rounded-[3px] text-xs tabular-nums transition-[background-color] duration-200",
                        x !== null && x / top > 0.45 ? "text-background" : "text-foreground/80",
                      )}
                      style={{ background: x === null ? undefined : shade(x / top) }}
                    >
                      {x === null ? (of(tool, test) ? "×" : "–") : x < 0.5 ? (x > 0 ? "<1" : "0") : Math.round(x)}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </TipArea>
    </ChartCard>
  );
}

/** From almost the background to almost the text color, in both themes. */
const shade = (share: number) => `color-mix(in oklch, var(--foreground) ${(5 + Math.min(1, share) * 75).toFixed(0)}%, var(--card))`;
