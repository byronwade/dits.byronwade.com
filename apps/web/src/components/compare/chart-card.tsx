import { useState, type ReactNode } from "react";
import { ChartColumn, Table2 } from "lucide-react";
import type { Explanation } from "@/lib/comparison/explain";
import { cn } from "@/lib/utils";
import { InfoButton } from "./info-button";

export interface DataTable {
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
}

/**
 * The frame around every chart: a title in plain words, an explanation, one
 * sentence with the result, and the same numbers as a table for everybody who
 * would rather read them.
 */
export function ChartCard({
  title,
  text,
  takeaway,
  controls,
  table,
  after,
  note,
  className,
  children,
}: {
  title: string;
  text: Explanation;
  takeaway?: ReactNode;
  controls?: ReactNode;
  table?: () => DataTable;
  after?: ReactNode;
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className={cn("flex min-w-0 flex-col rounded-2xl border border-card-border bg-card shadow-card", className)}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-5 pt-5 sm:px-7 sm:pt-6">
        <figcaption className="min-w-0 flex-1 basis-72">
          <div className="flex items-center gap-1.5">
            <h3 className="text-lg font-semibold tracking-tight text-balance">{title}</h3>
            <InfoButton title={title} text={text} />
          </div>
          {takeaway && (
            <p aria-live="polite" className="mt-1.5 max-w-[68ch] text-[0.9375rem] leading-6 text-pretty text-muted-foreground">
              {takeaway}
            </p>
          )}
        </figcaption>
        {table && (
          <button
            type="button"
            onClick={() => setAsTable(!asTable)}
            className="relative -mr-1.5 inline-flex h-7 max-sm:-ml-2.5 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-[color,background-color,transform] duration-150 outline-none after:absolute after:-inset-y-2 after:inset-x-0 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
          >
            {asTable ? <ChartColumn className="size-3.5" aria-hidden="true" /> : <Table2 className="size-3.5" aria-hidden="true" />}
            {asTable ? "Show the chart" : "Show as a table"}
          </button>
        )}
      </div>
      {controls && <div className="flex flex-wrap items-center gap-2 px-5 pt-4 sm:px-7">{controls}</div>}
      <div className="min-w-0 flex-1 px-5 pt-5 pb-5 sm:px-7 sm:pb-7">
        {asTable && table ? <Numbers title={title} {...table()} /> : children}
        {after && <div className="mt-5 space-y-5">{after}</div>}
      </div>
      {note && (
        <div className="border-t border-card-border px-5 py-3.5 text-xs leading-5 text-muted-foreground sm:px-7">{note}</div>
      )}
    </figure>
  );
}

function Numbers({ title, head, rows }: DataTable & { title: string }) {
  return (
    <div className="scrollbar-thin -mx-1 max-h-[32rem] overflow-auto overscroll-contain px-1" tabIndex={0} role="region" aria-label={`${title}, as a table`}>
      <table className="w-full border-collapse text-left text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr>
            {head.map((name, i) => (
              <th key={name} scope="col" className={cn("border-b border-border py-2 pr-4 font-medium whitespace-nowrap text-muted-foreground", i > 0 && "text-right")}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells }) => (
            <tr key={key} className="border-b border-border/60 last:border-0">
              {cells.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-2 pr-4 font-medium whitespace-nowrap">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="py-2 pr-4 text-right whitespace-nowrap tabular-nums text-muted-foreground">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
