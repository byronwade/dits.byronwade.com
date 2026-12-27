import { useState } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { Study } from "@/lib/research/catalog";
import { labels, points } from "@/lib/research/reading";

type ChartStudy = Pick<Study, "id" | "condition" | "panel" | "result">;
type Group = "panel" | "photo";

function Track({ value, series }: { value: number; series: 1 | 2 }) {
  return (
    <div className="flex items-center gap-3">
      <svg
        role="img"
        aria-label={`${series === 1 ? "FastCDC" : "Fixed blocks"} ${value.toFixed(2)}%`}
        className="h-3 min-w-0 flex-1 rounded-sm"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
      >
        <rect width="100" height="10" fill="var(--muted)" />
        <rect width={value} height="10" fill={`var(--chart-${series})`} />
        {/* Equal intervals on the percentage scale, never inferred chunk boundaries. */}
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={`M ${(i + 1) * 5} 0 v 10`} stroke="var(--card)" strokeWidth="0.5" />
        ))}
      </svg>
      <span className="w-16 text-right font-mono text-xs tabular-nums">{value.toFixed(2)}%</span>
    </div>
  );
}

export function ReuseChart({ studies }: { studies: ChartStudy[] }) {
  const [group, setGroup] = useState<Group>("panel");
  const panel = group === "panel";
  return (
    <figure className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <figcaption className="text-lg font-semibold tracking-tight">Exact byte reuse</figcaption>
        <SegmentedControl<Group>
          value={group}
          onValueChange={setGroup}
          options={[
            { value: "panel", label: "8 inputs" },
            { value: "photo", label: "Photo" },
          ]}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" />
          FastCDC
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-2" />
          Fixed 64 KiB
        </span>
        <span className="ml-auto font-mono">0–100%</span>
      </div>
      <div aria-live="polite" className="mt-5 space-y-5">
        {studies.map((s) => {
          const rows = panel ? s.panel.slice(0, -1) : s.panel.slice(-1);
          const mean = (k: "cdc" | "fixed") =>
            (rows.reduce((v, p) => v + p[k] / p.length, 0) * 100) / rows.length;
          return (
            <div key={s.id} className="space-y-1">
              <div className="mb-2 flex justify-between text-sm font-medium">
                <span>{labels[s.condition]} insertion</span>
                <span className="font-mono tabular-nums">
                  {points(panel ? s.result.mean_delta : s.result.photo_delta)}
                </span>
              </div>
              <Track series={1} value={mean("cdc")} />
              <Track series={2} value={mean("fixed")} />
            </div>
          );
        })}
      </div>
      <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        {panel ? "Mean of eight deterministic inputs." : "One separate photo, excluded from the mean."}{" "}
        The difference is FastCDC minus fixed in percentage points (pp).
      </p>
    </figure>
  );
}
