import { useState } from "react";
import { ArrowDown, Lock } from "lucide-react";
import { AREAS, DITS, DITS_RELEASE, type Area, type Tool } from "@/lib/comparison/data";
import { AREA_TEXT, CHART_TEXT } from "@/lib/comparison/explain";
import { listOf } from "@/lib/comparison/format";
import { cn } from "@/lib/utils";
import { FILL, tone, ToolName } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";
import { useGlide } from "./use-glide";

const GROUPS = { "version-control": "Version control", backup: "Backup", delta: "Patch tool", copy: "Copies" } as const;

const encrypts = (tool: Tool) => !tool.facts.encryption.startsWith("None");

/** Every tool with its five scores. No total on purpose: that would need a price for a second. */
export function ScoreBoard() {
  const { data, work, rival, chooseRival } = useCompare();
  const [area, setArea] = useState<Area>("space");
  const scores = data.scores[work];
  const places = data.places[work];
  const scoreOf = (tool: Tool, of: Area) => scores[tool.id]?.[of] ?? null;
  const tools = data.tools
    .filter((tool) => tool.group !== "delta" && AREAS.some((of) => scoreOf(tool, of) !== null))
    .sort((a, b) => (scoreOf(b, area) ?? -1) - (scoreOf(a, area) ?? -1) || a.name.localeCompare(b.name));
  const body = useGlide<HTMLTableSectionElement>(tools.map((tool) => tool.id).join());
  const leaders = Object.entries(places[area] ?? {}).filter(([, { place }]) => place === 1).map(([id]) => data.tools.find((tool) => tool.id === id)?.name);
  const own = places[area]?.[DITS];
  // Tools that nobody uses yet take no place. When one of them beats Dits, the place alone would hide it.
  const hidden = tools.filter((tool) => !tool.ranked && tool.id !== DITS_RELEASE && (scoreOf(tool, area) ?? -1) > (scores[DITS]?.[area] ?? -1)).map((tool) => tool.name);

  return (
    <ChartCard
      title="All tools, all scores"
      text={CHART_TEXT.scoreboard}
      takeaway={`${leaders.join(" and ")} ${leaders.length > 1 ? "lead" : "leads"} in ${AREA_TEXT[area].title.toLowerCase()}.${own ? ` Dits takes place ${own.place} of ${own.of}.` : ""}${hidden.length ? ` ${listOf(hidden)} also ${hidden.length > 1 ? "do" : "does"} better than Dits, but ${hidden.length > 1 ? "take" : "takes"} no place, because hardly anybody uses ${hidden.length > 1 ? "them" : "it"} yet.` : ""}`}
      note={
        <>
          Choose a tool to compare it with Dits on the whole page. In brackets: the best and the worst place the tool would get with other limits, with any one test left out, or with other runs picked by chance. Where brackets overlap, the order may be chance.{" "}
          <Lock aria-hidden="true" className="inline size-3 -translate-y-px" /> These tools encrypt everything by themselves, which takes time. Dits does not. Perforce P4 and Unity Version Control are big names in film and games, and they are missing.{" "}
          <a href="#not-tested" className="underline underline-offset-4 hover:text-foreground">
            See why
          </a>
        </>
      }
    >
      <div className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
        <table className="w-full min-w-[36rem] sm:min-w-[46rem] border-collapse text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-card py-2 pr-4 font-medium text-muted-foreground">
                Tool
              </th>
              {AREAS.map((of) => (
                <th key={of} scope="col" aria-sort={of === area ? "descending" : undefined} className="w-[16%] py-2 pr-4 font-medium">
                  <button
                    type="button"
                    onClick={() => setArea(of)}
                    className={cn(
                      "relative -ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1 whitespace-nowrap transition-[color,transform] duration-150 outline-none after:absolute after:-inset-y-1.5 after:inset-x-0 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]",
                      of === area ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {AREA_TEXT[of].title}
                    <ArrowDown aria-hidden="true" className={cn("size-3.5 transition-opacity duration-150", of === area ? "opacity-100" : "opacity-0")} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={body}>
            {tools.map((tool) => {
              const kind = tone(tool.id, rival.id);
              return (
                <tr key={tool.id} data-glide={tool.id} className={cn("border-t border-border/60", kind === "dits" && "bg-brand/[0.07]")}>
                  <th scope="row" className={cn("sticky left-0 z-10 py-0 pr-4 font-normal", kind === "dits" ? "bg-[color-mix(in_oklch,var(--brand)_7%,var(--card))]" : "bg-card")}>
                    {tool.id === DITS || tool.id === DITS_RELEASE ? (
                      <ToolName tool={tool} rival={rival.id} className="py-2" />
                    ) : (
                      <button
                        type="button"
                        aria-pressed={kind === "rival"}
                        onClick={() => chooseRival(tool.id)}
                        className="flex rounded-sm py-2 underline decoration-transparent underline-offset-4 transition-colors duration-150 outline-none hover:decoration-foreground/40 focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <ToolName tool={tool} rival={rival.id} />
                        {encrypts(tool) && <Lock aria-hidden="true" className="ml-1.5 size-3 shrink-0 self-center text-muted-foreground" />}
                      </button>
                    )}
                    <span className="sr-only">
                      {GROUPS[tool.group]}
                      {encrypts(tool) && ", encrypts everything"}
                    </span>
                  </th>
                  {AREAS.map((of) => {
                    const score = scoreOf(tool, of);
                    const place = places[of]?.[tool.id];
                    return (
                      <td key={of} className="py-2 pr-4 align-middle">
                        {score === null ? (
                          <span className="text-xs text-muted-foreground">Not offered</span>
                        ) : (
                          <span className={cn("grid grid-cols-[1.75rem_2.75rem] items-center gap-2 sm:grid-cols-[1.75rem_1fr_2.75rem]", of !== area && "opacity-60")}>
                            <span className={cn("text-right tabular-nums", kind !== "other" && "font-medium")}>{score}</span>
                            <span aria-hidden="true" className="hidden h-1.5 overflow-hidden rounded-full bg-muted sm:block">
                              <span
                                className={cn("block h-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]", FILL[kind])}
                                style={{ transform: `translateX(${score - 100}%)` }}
                              />
                            </span>
                            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                              {place && place.best !== place.worst && `(${place.best}–${place.worst})`}
                              {place && place.best === place.worst && `(${place.place})`}
                            </span>
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ChartCard>
  );
}
