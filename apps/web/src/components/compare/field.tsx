import { useState, type PointerEvent } from "react";
import { AREAS, DITS, type Area, type Tool } from "@/lib/comparison/data";
import { AREA_TEXT } from "@/lib/comparison/explain";
import { formatPlace } from "@/lib/comparison/format";
import { cn } from "@/lib/utils";
import { useCompare } from "./context";

/** All lines run from zero to their place together, and the rings below do the same. */
const RUN = "animate-[field-run_900ms_cubic-bezier(0.23,1,0.32,1)_both] [vector-effect:non-scaling-stroke]";

/** The whole field at one glance: every tool is a line on five scales, and one of them is Dits. */
export function Field({ className }: { className?: string }) {
  const { data } = useCompare();
  const [near, setNear] = useState<{ area: Area; tool: Tool } | null>(null);
  const ranked = data.tools.filter((tool) => tool.ranked || tool.id === DITS);
  const scoreOf = (tool: Tool, area: Area) => data.scores.all[tool.id]?.[area] ?? null;

  /** The lines are thin, so pointing somewhere near is enough. */
  const look = (event: PointerEvent, area: Area) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - left) / width) * 100;
    const away = (tool: Tool) => Math.abs((scoreOf(tool, area) as number) - at);
    const [tool] = ranked.filter((tool) => scoreOf(tool, area) !== null).sort((a, b) => away(a) - away(b));
    if (tool) setNear({ area, tool });
  };

  return (
    <figure className={className}>
      <ul className="space-y-4">
        {AREAS.map((area, row) => {
          const place = data.places.all[area]?.[DITS];
          const own = data.scores.all[DITS]?.[area] ?? null;
          const others = ranked.filter((tool) => tool.id !== DITS).flatMap((tool) => scoreOf(tool, area) ?? []);
          const pointed = near?.area === area ? near.tool : null;
          return (
            <li key={area}>
              <p className="flex items-baseline justify-between gap-4 text-sm">
                <span className="font-medium">{AREA_TEXT[area].title}</span>
                <span className="text-muted-foreground tabular-nums">
                  {pointed ? `${pointed.name} scores ${scoreOf(pointed, area)}` : place ? `Dits is ${formatPlace(place.place)} of ${place.of}` : "Dits failed a test"}
                </span>
              </p>
              <div className="touch-pan-y py-1" onPointerMove={(event) => look(event, area)} onPointerDown={(event) => look(event, area)} onPointerLeave={() => setNear(null)}>
                <svg aria-hidden="true" viewBox="0 0 100 10" preserveAspectRatio="none" className="h-8 w-full overflow-visible" style={{ ["--wait" as string]: `${row * 60}ms` }}>
                  <path d="M0 5H100" className="stroke-border [stroke-width:1px] [vector-effect:non-scaling-stroke]" />
                  <path d={others.map((score) => `M${score} 2.6V7.4`).join("")} className={cn(RUN, "stroke-foreground/40 [animation-delay:var(--wait)] [stroke-width:1.5px]")} />
                  {pointed && pointed.id !== DITS && <path d={`M${scoreOf(pointed, area)} 1V9`} className="stroke-foreground [stroke-width:2px] [vector-effect:non-scaling-stroke]" />}
                  {own !== null && <path d={`M${own} 0V10`} className={cn(RUN, "stroke-brand [animation-delay:var(--wait)] [stroke-width:4px]")} />}
                </svg>
              </div>
            </li>
          );
        })}
      </ul>
      <figcaption className="mt-1 flex justify-between gap-6 text-xs leading-5 text-muted-foreground">
        <span className="inline-flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3.5 w-1 bg-brand" />
            Dits
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-[1.5px] bg-foreground/40" />
            Another tool
          </span>
        </span>
        <span className="text-right">Further right is better</span>
      </figcaption>
    </figure>
  );
}
