import { useState } from "react";
import { compare, DITS, DITS_RELEASE, isMeasured, SWEEP_METRICS, unitOf, unpack, type SweepKind, type SweepMetric, type Tool } from "@/lib/comparison/data";
import { CHART_TEXT, SWEEP_TEXT } from "@/lib/comparison/explain";
import { formatBytes, formatCount, formatFactor, formatMetric, formatTrouble } from "@/lib/comparison/format";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { FILL, tone, ToolName, type Tone } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";
import { linear, logarithmic, spread, type Scale } from "./scale";

interface Line {
  tool: Tool;
  values: (number | null)[];
}

const HEIGHT = 320;
const STROKE: Record<Tone, string> = {
  dits: "stroke-brand [stroke-width:2.5px]",
  release: "stroke-brand/45 [stroke-width:1.5px]",
  rival: "stroke-foreground/80 [stroke-width:2px]",
  other: "stroke-muted-foreground/25 [stroke-width:1px]",
};
const RANK: Record<Tone, number> = { other: 0, release: 1, rival: 2, dits: 3 };

/** All tools as lines. Everybody is there in light gray, Dits and the chosen rival stand out. */
function LineChart({ lines, steps, scale, format, rival, label }: { lines: Line[]; steps: { short: string; long: string }[]; scale: Scale; format: (value: number) => string; rival: string; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  const x = (i: number) => (steps.length > 1 ? (i / (steps.length - 1)) * 100 : 50);
  const y = (value: number) => (1 - scale.at(value)) * 100;
  const drawn = [...lines].sort((a, b) => RANK[tone(a.tool.id, rival)] - RANK[tone(b.tool.id, rival)]);
  const last = steps.length - 1;
  const ended = lines.filter((line) => line.values[last] !== null).sort((a, b) => (a.values[last] as number) - (b.values[last] as number));
  const named = ended.filter(({ tool }, i) => i === 0 || i === ended.length - 1 || tool.id === DITS || tool.id === rival);
  const tops = spread(named.map((line) => (y(line.values[last] as number) / 100) * HEIGHT), 18, HEIGHT);

  const path = (values: Line["values"]) => {
    let pen = "M";
    return values
      .map((value, i) => {
        if (value === null) {
          pen = "M";
          return "";
        }
        const point = `${pen}${x(i).toFixed(2)} ${y(value).toFixed(2)}`;
        pen = "L";
        return point;
      })
      .join("");
  };
  const listed = (i: number) => {
    const there = lines.filter((line) => line.values[i] !== null).sort((a, b) => (a.values[i] as number) - (b.values[i] as number));
    const keep = new Set([...there.slice(0, 3), ...there.slice(-1), ...there.filter(({ tool }) => [DITS, DITS_RELEASE, rival, "git"].includes(tool.id))]);
    return there.filter((line) => keep.has(line));
  };

  return (
    <div className="grid grid-cols-[3.5rem_1fr] sm:grid-cols-[4rem_1fr_9rem]" role="img" aria-label={label}>
      <div className="relative" style={{ height: HEIGHT }}>
        {scale.ticks.map((tick) => (
          <span key={tick} className="absolute right-2.5 -translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tabular-nums" style={{ top: `${y(tick)}%` }}>
            {format(tick)}
          </span>
        ))}
      </div>
      <div
        className="relative touch-pan-y"
        style={{ height: HEIGHT }}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setAt(Math.min(last, Math.max(0, Math.round(((event.clientX - box.left) / box.width) * last))));
        }}
        onPointerLeave={() => setAt(null)}
      >
        {scale.ticks.map((tick) => (
          <span key={tick} className="absolute inset-x-0 h-px bg-border/70" style={{ top: `${y(tick)}%` }} />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {drawn.map(({ tool, values }) => (
            <path
              key={tool.id}
              d={path(values)}
              fill="none"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              strokeLinecap="round"
              className={STROKE[tone(tool.id, rival)]}
            />
          ))}
        </svg>
        {at !== null && <span className="pointer-events-none absolute inset-y-0 w-px bg-foreground/30" style={{ left: `${x(at)}%` }} />}
        {lines
          .filter(({ tool }) => tool.id === DITS || tool.id === rival)
          .flatMap(({ tool, values }) =>
            values.map(
              (value, i) =>
                value !== null &&
                (i === at || i === last) && (
                  <span
                    key={`${tool.id} ${i}`}
                    className={cn("pointer-events-none absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-card", FILL[tone(tool.id, rival)])}
                    style={{ left: `${x(i)}%`, top: `${y(value)}%` }}
                  />
                ),
            ),
          )}
        {at !== null && (
          <div
            className={cn(
              "pointer-events-none absolute top-0 z-20 w-56 rounded-lg bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-float ring-1 ring-foreground/10",
              x(at) > 50 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
            )}
            style={{ left: `${x(at)}%` }}
          >
            <p className="mb-1.5 font-medium">{steps[at].long}</p>
            {listed(at).map(({ tool, values }) => (
              <p key={tool.id} className="flex items-center justify-between gap-3 leading-5">
                <ToolName tool={tool} rival={rival} className="text-xs" />
                <span className="tabular-nums">{format(values[at] as number)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="relative hidden sm:block" style={{ height: HEIGHT }}>
        {named.map(({ tool }, i) => (
          <span key={tool.id} className="absolute left-3 -translate-y-1/2 transition-[top] duration-300" style={{ top: tops[i] }}>
            <ToolName tool={tool} rival={rival} className="max-w-32 text-xs" />
          </span>
        ))}
      </div>
      <span />
      <div className="relative mt-2 h-5">
        {steps.map((step, i) => (
          <span
            key={step.short}
            className={cn("absolute text-xs whitespace-nowrap text-muted-foreground tabular-nums", i === 0 ? "" : i === last ? "-translate-x-full" : "-translate-x-1/2")}
            style={{ left: `${x(i)}%` }}
          >
            {step.short}
          </span>
        ))}
      </div>
    </div>
  );
}

const valueTable = (lines: Line[], steps: { long: string }[], format: (value: number) => string, rival: string) => ({
  head: ["Tool", ...steps.map((step) => step.long)],
  rows: lines.map(({ tool, values }) => ({
    key: tool.id,
    cells: [<ToolName key="name" tool={tool} rival={rival} />, ...values.map((value) => (value === null ? "Failed" : format(value)))],
  })),
});

const PROJECTS: Record<string, string> = { "growth-film": "A film project", "growth-code": "A code project" };

/** Ten saves of one project: big files, or many small ones. */
export function GrowthChart() {
  const { data, rival } = useCompare();
  const [chosen, setChosen] = useState("growth-film");
  const growth = data.growth.find(({ id }) => id === chosen) ?? data.growth[0];
  if (!growth) return null;
  const count = growth.steps.length;
  const lines = data.tools
    .filter((tool) => growth.series[tool.id])
    .map((tool) => {
      const { history, tidied } = growth.series[tool.id];
      return { tool, values: [...Array.from({ length: count }, (_, i) => history[i] ?? null), tidied] };
    });
  const end = (id: string) => lines.find(({ tool }) => tool.id === id)?.values.slice(-2) ?? [null, null];
  const [[own, ownTidied], [other, otherTidied]] = [end(DITS), end(rival.id)];
  const steps = [
    ...growth.steps.map((step, i) => ({ short: String(i + 1), long: `Save ${i + 1}: ${step[0].toLowerCase()}${step.slice(1)}` })),
    { short: "Tidy", long: "After a clean-up" },
  ];
  const all = lines.flatMap((line) => line.values).filter((value) => value !== null);
  const without = (id: string, name: string) => (growth.series[id] ? `${name} failed one of the saves, so its line ends there.` : `${name} keeps no history, so it has no line here.`);
  return (
    <ChartCard
      title={growth.title}
      text={CHART_TEXT.growth}
      takeaway={
        own !== null && other !== null
          ? [
              `After ten saves the history takes ${formatBytes(own)} with Dits and ${formatBytes(other)} with ${rival.name}.`,
              ownTidied !== null && otherTidied !== null && `Cleaned up, it is ${formatBytes(ownTidied)} and ${formatBytes(otherTidied)}.`,
              `The project itself is ${formatBytes(growth.project_bytes[count - 1])}.`,
            ]
              .filter(Boolean)
              .join(" ")
          : own === null
            ? without(DITS, "Dits")
            : without(rival.id, rival.name)
      }
      controls={
        data.growth.length > 1 && (
          <SegmentedControl value={growth.id} onValueChange={setChosen} options={data.growth.map(({ id, title }) => ({ value: id, label: PROJECTS[id] ?? title }))} />
        )
      }
      table={() => valueTable(lines, steps, formatBytes, rival.id)}
      note={`Size of the history after each save, and after a clean-up at the end. ${growth.story}`}
    >
      <LineChart lines={lines} steps={steps} scale={linear(Math.max(...all))} format={formatBytes} rival={rival.id} label={`Lines for ${lines.length} tools over ten saves and a clean-up. The table lists every number.`} />
    </ChartCard>
  );
}

const EDITS: { value: SweepKind; label: string }[] = [
  { value: "insert", label: "One insertion" },
  { value: "spread", label: "300 small corrections" },
];

/** The same work with bigger files, or with more of them. */
export function SweepChart({ kind }: { kind: "size" | "files" }) {
  const { data, rival } = useCompare();
  const [metric, setMetric] = useState<SweepMetric>("change");
  const [edit, setEdit] = useState<SweepKind>("insert");
  const sweep = data.sweeps[kind === "size" ? edit : "files"];
  if (!sweep) return null;
  const words = SWEEP_TEXT[metric];
  const format = (value: number) => formatMetric(words.metric, value);
  const lines = data.tools
    .filter((tool) => sweep.series[tool.id])
    .map((tool) => ({
      tool,
      values: sweep.series[tool.id][metric].map((packed) => {
        const reading = unpack(packed);
        return isMeasured(reading) ? reading.value : null;
      }),
    }))
    .filter((line) => line.values.some((value) => value !== null));
  const steps = sweep.points.map((point) =>
    kind === "size" ? { short: `${point} MB`, long: `One file of ${point} MB` } : { short: formatCount(point), long: `${formatCount(point)} small files` },
  );
  const last = steps.length - 1;
  const [own, other] = [DITS, rival.id].map((id) => unpack(sweep.series[id]?.[metric][last]));
  const unit = unitOf(words.metric);
  const all = lines.flatMap((line) => line.values).filter((value) => value !== null);
  const takeaway = () => {
    const where = kind === "size" ? `a ${steps[last].short} file` : `${steps[last].short} files`;
    if (!isMeasured(own) || !isMeasured(other)) {
      const [name, reading] = isMeasured(own) ? [rival.name, other] : ["Dits", own];
      return `${name} with ${where}: ${reading ? formatTrouble(reading as Exclude<typeof reading, { value: number }>).toLowerCase() : "not tested"}.`;
    }
    const { better, factor } = compare(unit, own, other);
    if (!better) return `With ${where} it is too close to call: Dits ${format(own.value)}, ${rival.name} ${format(other.value)}.`;
    const pair = [
      { name: "Dits", value: own.value },
      { name: rival.name, value: other.value },
    ].sort((a, b) => a.value - b.value);
    const more = Number.isFinite(factor) ? `, ${formatFactor(factor, unit === "ms" ? "long" : "much")}` : "";
    return `With ${where}: ${pair[0].name} ${format(pair[0].value)}, ${pair[1].name} ${format(pair[1].value)}${more}.`;
  };
  return (
    <ChartCard
      title={kind === "size" ? "Bigger files" : "More files"}
      text={CHART_TEXT[kind]}
      takeaway={takeaway()}
      controls={
        <>
          {kind === "size" && <SegmentedControl value={edit} onValueChange={setEdit} options={EDITS} />}
          <div className="no-scrollbar -mx-1 max-w-full overflow-x-auto px-1 py-0.5">
            <SegmentedControl className="whitespace-nowrap" value={metric} onValueChange={setMetric} options={SWEEP_METRICS.map((value) => ({ value, label: SWEEP_TEXT[value].label }))} />
          </div>
        </>
      }
      table={() => valueTable(lines, steps, format, rival.id)}
      note={`${words.title}. Each line up means ten times as much. Every point was measured once, so a small difference may be chance.`}
    >
      <LineChart
        lines={lines}
        steps={steps}
        scale={logarithmic(all, unit === "ms" ? 10 : 10_000)}
        format={format}
        rival={rival.id}
        label={`Lines for ${lines.length} tools. The table lists every number.`}
      />
    </ChartCard>
  );
}
