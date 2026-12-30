import { useState } from "react";
import { DITS, DITS_RELEASE, fullName, readingOf, sumOf, type Tool } from "@/lib/comparison/data";
import { CHART_TEXT } from "@/lib/comparison/explain";
import { formatBytes, formatSeconds, listOf } from "@/lib/comparison/format";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { FILL, tone, ToolName } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";
import { linear, logarithmic } from "./scale";
import { TipArea } from "./tip-area";

interface Dot {
  tool: Tool;
  time: number;
  space: number;
}

const VIEWS = {
  total: { metric: "space_total", label: "Both versions", say: (size: string) => `both versions take ${size}` },
  tidied: { metric: "space_tidied", label: "After a clean-up", say: (size: string) => `both versions take ${size} after a clean-up` },
  extra: { metric: "space_extra", label: "What an edit adds", say: (size: string) => `the history grows by ${size}` },
} as const;
type View = keyof typeof VIEWS;

/** Waiting against disk space, all edits together. */
export function TradeOff() {
  const { data, tests, rival, work } = useCompare();
  const [view, setView] = useState<View>("total");
  const tools = data.tools.filter((tool) => tool.group !== "delta");
  const dots: Dot[] = tools.flatMap((tool) => {
    const [time, space] = [sumOf(data, tests, tool.id, "save_change"), sumOf(data, tests, tool.id, VIEWS[view].metric)];
    return time === null || space === null ? [] : [{ tool, time, space: Math.max(0, space) }];
  });
  const missing = tools.filter((tool) => !dots.some((dot) => dot.tool === tool) && tests.some((test) => readingOf(data, test.id, tool.id, "save_change")));
  const x = logarithmic(dots.map((dot) => dot.time), 10);
  // What an edit adds differs a thousand times from tool to tool, the sizes only a few times.
  const y = view === "extra" ? logarithmic(dots.map((dot) => dot.space), 100_000) : linear(Math.max(1, ...dots.map((dot) => dot.space)));
  // Nobody is both faster and smaller than these.
  const front = dots.filter((a) => a.tool.ranked && !dots.some((b) => b !== a && b.tool.ranked && b.time <= a.time && b.space <= a.space));
  const own = dots.find((dot) => dot.tool.id === DITS);
  const others = dots.filter((dot) => dot.tool.ranked && dot !== own);
  const better = own ? others.filter((dot) => dot.time < own.time && dot.space < own.space) : [];
  const names = (list: Tool[]) => listOf(list.map((tool) => tool.name));
  const edits = tests.length === 1 ? "This edit" : tests.length === 2 ? "Both edits together" : `All ${tests.length} edits together`;
  const alike = front.filter((dot) => dot !== own).map((dot) => dot.tool);
  const verdict = () => {
    if (better.length > 4) return `${better.length} of the ${others.length} other tools are better in both.`;
    if (better.length) return `${names(better.map((dot) => dot.tool))} ${better.length > 1 ? "are" : "is"} better in both.`;
    return `No tested tool is better in both.${alike.length ? ` The same is true of ${names(alike)}.` : ""}`;
  };

  /**
   * Names for the tools that matter, unless they would cover something. Everything is in percent of the plot,
   * so a letter takes more of it on a phone. Answers with the side on which the name stands.
   */
  const label = (letter: number) => {
    const sides = new Map<Dot, "left" | "right">();
    const taken: { left: number; top: number; width: number }[] = [];
    const spots = dots.map((dot) => ({ dot, left: x.at(dot.time) * 100, top: (1 - y.at(dot.space)) * 100 }));
    for (const { dot, left: at, top } of spots.sort((a, b) => weight(b.dot) - weight(a.dot))) {
      const width = (fullName(dot.tool).length + 2) * letter;
      const side = at + width > 98 ? "left" : "right";
      const left = side === "left" ? at - width : at + letter;
      const covers = taken.some((box) => Math.abs(box.top - top) < 4.5 && left < box.left + box.width && box.left < left + width);
      const crowded = spots.some((spot) => spot.dot !== dot && Math.abs(spot.top - top) < 3 && spot.left > left && spot.left < left + width);
      if (covers || left < 0 || (crowded && weight(dot) < 3)) continue;
      taken.push({ left, top, width });
      sides.set(dot, side);
    }
    return sides;
  };
  const labels = [
    { sides: label(0.95), className: "max-sm:hidden" },
    { sides: label(2.6), className: "sm:hidden" },
  ];
  function weight({ tool }: Dot): number {
    if (tool.id === DITS) return 4;
    if (tool.id === rival.id) return 3;
    if (front.some((dot) => dot.tool === tool)) return 2;
    return tool.ranked || tool.id === DITS_RELEASE ? 1 : 0.5;
  }

  return (
    <ChartCard
      title="Waiting or disk space?"
      text={CHART_TEXT.tradeoff}
      takeaway={
        own
          ? `${edits}: with Dits you wait ${formatSeconds(own.time)} and ${VIEWS[view].say(formatBytes(own.space))}. ${verdict()}`
          : "Dits failed one of these edits, so it is not in this chart."
      }
      controls={
        <div className="no-scrollbar -mx-1 max-w-full overflow-x-auto px-1 py-0.5">
          <SegmentedControl className="whitespace-nowrap" value={view} onValueChange={setView} options={(Object.keys(VIEWS) as View[]).map((value) => ({ value, label: VIEWS[value].label }))} />
        </div>
      }
      table={() => ({
        head: ["Tool", "Waiting", "Disk space"],
        rows: [...dots].sort((a, b) => a.time - b.time).map(({ tool, time, space }) => ({ key: tool.id, cells: [<ToolName key="name" tool={tool} rival={rival.id} />, formatSeconds(time), formatBytes(space)] })),
      })}
      note={
        <>
          {work === "all" ? "Sum of all edits." : `Sum of the edits for ${data.categories[work].toLowerCase()}.`} Each line to the right is ten times as long as the one before{view === "extra" && ", and each line up ten times as much"}.
          {missing.length > 0 && ` Not shown because a test failed: ${names(missing)}.`}
        </>
      }
    >
      <TipArea
        className="grid grid-cols-[3.5rem_1fr] sm:grid-cols-[4.5rem_1fr]"
        describe={(id) => {
          const dot = dots.find(({ tool }) => tool.id === id);
          return dot && (
            <>
              <p className="font-medium">{fullName(dot.tool)}</p>
              <p className="text-muted-foreground">
                {formatSeconds(dot.time)} of waiting, {formatBytes(dot.space)} on the disk
              </p>
            </>
          );
        }}
      >
        <div className="relative h-96">
          {y.ticks.map((tick, i) => (
            <span key={tick} className="absolute right-2.5 -translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tabular-nums" style={{ top: `${(1 - y.at(tick)) * 100}%` }}>
              {i === 0 && view === "extra" && tick <= 100_000 ? `≤ ${formatBytes(tick)}` : formatBytes(tick)}
            </span>
          ))}
        </div>
        {/* The dots move as layers of the size of the plot. Without "contain" these would make the page wider. */}
        <div className="relative h-96 border-b border-l border-border [contain:layout]">
          {y.ticks.map((tick) => (
            <span key={tick} aria-hidden="true" className="absolute inset-x-0 h-px bg-border/70" style={{ top: `${(1 - y.at(tick)) * 100}%` }} />
          ))}
          {x.ticks.map((tick) => (
            <span key={tick} aria-hidden="true" className="absolute inset-y-0 w-px bg-border/70" style={{ left: `${x.at(tick) * 100}%` }} />
          ))}
          <span aria-hidden="true" className="absolute bottom-3 left-3 text-xs text-muted-foreground">
            Better: less of both
          </span>
          {[...dots]
            .sort((a, b) => weight(a) - weight(b))
            .map((dot) => {
              const kind = tone(dot.tool.id, rival.id);
              return (
                <span
                  key={dot.tool.id}
                  className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-[cubic-bezier(0.77,0,0.175,1)]"
                  style={{ transform: `translate(${x.at(dot.time) * 100}%, ${(1 - y.at(dot.space)) * 100}%)` }}
                >
                  <span data-tip={dot.tool.id} className="pointer-events-auto absolute top-0 left-0 grid size-6 -translate-1/2 place-items-center">
                    <span className={cn("rounded-full ring-2 ring-card", kind === "other" ? "size-2.5 bg-muted-foreground/55" : `size-3.5 ${FILL[kind]}`)} />
                  </span>
                  {labels.map(
                    ({ sides, className }) =>
                      sides.has(dot) && (
                        <span
                          key={className}
                          className={cn("absolute top-0 -translate-y-1/2 text-xs whitespace-nowrap", sides.get(dot) === "left" ? "right-full mr-2.5" : "left-0 ml-2.5", kind === "other" ? "text-muted-foreground" : "font-medium text-foreground", className)}
                        >
                          {fullName(dot.tool)}
                        </span>
                      ),
                  )}
                </span>
              );
            })}
        </div>
        <span />
        <div className="relative mt-2 h-10">
          {x.ticks.map((tick, i) => (
            <span
              key={tick}
              className={cn("absolute text-xs whitespace-nowrap text-muted-foreground tabular-nums", i === 0 ? "" : i === x.ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
              style={{ left: `${x.at(tick) * 100}%` }}
            >
              {formatSeconds(tick)}
            </span>
          ))}
          <span className="absolute inset-x-0 bottom-0 text-center text-xs text-muted-foreground">Waiting for the saves</span>
        </div>
      </TipArea>
    </ChartCard>
  );
}
