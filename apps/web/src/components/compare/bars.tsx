import { useState } from "react";
import { Play, Square, TriangleAlert } from "lucide-react";
import { DITS, DITS_RELEASE, isMeasured, shortList, type Measured, type Metric, type Reading, type Tool, type Trouble } from "@/lib/comparison/data";
import { formatMetric, formatSeconds, formatTrouble, listOf } from "@/lib/comparison/format";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useGlide } from "./use-glide";
import { useRealTime } from "./use-real-time";

export interface BarRow {
  tool: Tool;
  reading: Reading | null;
}
const valueOf = (row: BarRow) => (isMeasured(row.reading) ? row.reading.value : null);

/** One color on the whole page means Dits. The chosen rival is dark, everybody else is gray. */
export const tone = (id: string, rival: string) =>
  id === DITS ? "dits" : id === DITS_RELEASE ? "release" : id === rival ? "rival" : "other";
export type Tone = ReturnType<typeof tone>;
export const FILL: Record<Tone, string> = {
  dits: "bg-brand",
  release: "bg-brand/40",
  rival: "bg-foreground/75",
  other: "bg-muted-foreground/35",
};
const FAINT: Record<Tone, string> = {
  dits: "bg-brand/40",
  release: "bg-brand/20",
  rival: "bg-foreground/30",
  other: "bg-muted-foreground/15",
};

/** Times that somebody sits and waits for. */
const WAITING = /^(save|status|restore|verify|tidy)/;

/** The name of a tool. Dits and the rival carry their color, so no legend is needed. */
export function ToolName({ tool, rival, className }: { tool: Tool; rival: string; className?: string }) {
  const kind = tone(tool.id, rival);
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 text-sm", kind === "other" ? "text-muted-foreground" : "font-medium text-foreground", className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-[2.5px]", kind === "other" ? "bg-transparent" : FILL[kind])} />
      <span className="truncate">{tool.name}</span>
      {tool.tag && <span className="shrink-0 text-xs font-normal text-muted-foreground">{tool.tag}</span>}
    </span>
  );
}

/** Tools from best to worst. The shorter the bar, the better. */
export function RankBars({
  rows,
  metric,
  rival,
  mark,
}: {
  rows: BarRow[];
  metric: Metric;
  rival: string;
  /** A line across all bars, for example how much really changed. */
  mark?: { value: number; label: string };
}) {
  const [all, setAll] = useState(false);
  const chosen = all ? rows : shortList(rows.map((row) => ({ ...row, value: valueOf(row) })), rival);
  const measured = chosen.filter((row): row is typeof row & { reading: Measured } => isMeasured(row.reading));
  measured.sort((a, b) => a.reading.value - b.reading.value || a.tool.name.localeCompare(b.tool.name));
  const broken = chosen.filter((row): row is typeof row & { reading: Trouble } => row.reading !== null && !isMeasured(row.reading) && row.reading.state !== "unsupported");
  const without = chosen.filter((row) => row.reading !== null && !isMeasured(row.reading) && row.reading.state === "unsupported");
  const top = Math.max(1, mark?.value ?? 0, ...measured.map((row) => row.reading.max));
  const list = useGlide<HTMLOListElement>([...measured, ...broken].map((row) => row.tool.id).join());
  const real = useRealTime(list, measured.map((row) => `${row.tool.id} ${row.reading.value}`).join());
  const slowest = measured.at(-1)?.reading.value ?? 0;

  return (
    <div>
      {WAITING.test(metric) && slowest >= 2000 && (
        <div className="mb-4 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="outline" className="h-9 px-3.5" onClick={real.running ? real.stop : real.start}>
            {real.running ? <Square className="size-3.5 fill-current" aria-hidden="true" /> : <Play className="size-3.5 fill-current" aria-hidden="true" />}
            {real.running ? "Stop" : "Watch in real time"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {real.running ? (
              <span className="text-lg font-semibold text-foreground tabular-nums">
                <span ref={real.clock}>0.0</span> s
              </span>
            ) : (
              `The last one here needs ${formatSeconds(slowest)}`
            )}
          </p>
        </div>
      )}
      <div className="relative">
        {mark && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-[5.25rem] left-32 z-10 pt-6 sm:left-44">
            <div
              className="h-full transition-transform duration-300 ease-[cubic-bezier(0.77,0,0.175,1)]"
              style={{ transform: `translateX(${(mark.value / top) * 100}%)` }}
            >
              <svg className="absolute inset-y-0 h-full w-0.5 text-foreground/45">
                <line x1="1" x2="1" y1="0" y2="100%" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
              </svg>
              <span
                className={cn("absolute -top-6 text-xs whitespace-nowrap text-muted-foreground", mark.value / top > 0.55 ? "right-full mr-1 translate-x-1" : "left-0 -translate-x-px")}
              >
                {mark.label}
              </span>
            </div>
          </div>
        )}
        <ol ref={list} className={cn("relative", mark && "pt-6")}>
          {measured.map(({ tool, reading }) => (
            <Bar key={tool.id} tool={tool} reading={reading} metric={metric} rival={rival} top={top} />
          ))}
          {broken.map(({ tool, reading }) => (
            <li key={tool.id} data-glide={tool.id} className="grid min-h-8 grid-cols-[8rem_1fr] items-center py-1 sm:grid-cols-[11rem_1fr]">
              <ToolName tool={tool} rival={rival} className="pr-3" />
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                <TriangleAlert className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
                <span className="truncate" title={reading.why}>
                  {formatTrouble(reading)}
                  {reading.why && <span className="hidden sm:inline">: {reading.why}</span>}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground">
        <p className="max-w-[70ch] leading-5">
          {without.length > 0 && `Not possible with ${listOf(without.map((row) => row.tool.name))}, because ${without.length > 1 ? "they have" : "it has"} no such command.`}
        </p>
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="relative shrink-0 rounded-sm font-medium text-foreground underline decoration-foreground/25 underline-offset-4 outline-none transition-colors duration-150 after:absolute after:-inset-2.5 hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {all ? "Show fewer tools" : `Show all ${rows.filter((row) => row.reading).length} tools`}
        </button>
      </div>
    </div>
  );
}

const cut = (share: number) => `inset(0 min(calc(100% - 2px), ${(100 - share * 100).toFixed(2)}%) 0 0 round 0 4px 4px 0)`;

/** One tool. The lighter end is time after the command is back, or space a clean-up would free. */
export function Bar({ tool, reading, metric, rival, top }: { tool: Tool; reading: Measured; metric: Metric; rival: string; top: number }) {
  const kind = tone(tool.id, rival);
  const { value, min, max, flush = 0 } = reading;
  const share = (x: number) => Math.min(1, Math.max(0, x / top));
  const say = (x: number) => formatMetric(metric, x);
  const spread = max - min > 0.01 * top;
  return (
    <li
      data-glide={tool.id}
      className="group grid min-h-8 grid-cols-[8rem_1fr_5.25rem] items-center rounded-md transition-colors duration-150 sm:grid-cols-[11rem_1fr_5.25rem] [@media(hover:hover)]:hover:bg-muted/60"
    >
      <ToolName tool={tool} rival={rival} className="pr-3" />
      <span aria-hidden="true" className="relative h-4.5">
        {flush > 0.01 * top && (
          <span
            data-lasts={value}
            className={cn("absolute inset-0 transition-[clip-path] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]", FAINT[kind])}
            style={{ clipPath: cut(share(value)) }}
          />
        )}
        <span
          data-lasts={flush > 0.01 * top ? value - flush : value}
          className={cn("absolute inset-0 transition-[clip-path] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]", FILL[kind])}
          style={{ clipPath: cut(share(flush > 0.01 * top ? value - flush : value)) }}
        />
        {spread && (
          <span
            data-after={value}
            className="absolute inset-x-0 top-1/2 h-px bg-foreground/55 transition-[clip-path] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]"
            style={{ clipPath: `inset(0 ${100 - share(max) * 100}% 0 ${share(min) * 100}%)` }}
          />
        )}
      </span>
      <span data-after={value} className={cn("text-right text-sm tabular-nums", kind === "other" ? "text-muted-foreground" : "font-medium text-foreground")}>
        {say(value)}
        {spread && (
          <span className="sr-only">
            , from {say(min)} to {say(max)}
          </span>
        )}
      </span>
    </li>
  );
}
