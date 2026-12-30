import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { DITS, type DamageOutcome, type PowerOutcome, type Tool } from "@/lib/comparison/data";
import { CHART_TEXT } from "@/lib/comparison/explain";
import { damageRank, damageWords, powerRank, powerWords, repairWords, worked } from "@/lib/comparison/safety";
import { cn } from "@/lib/utils";
import { ToolName } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";

interface Outcome<Key extends string> {
  key: Key;
  label: string;
  fill: string;
}
// Dark and light gray are both fine. Color is kept for trouble.
const DAMAGE: Outcome<DamageOutcome>[] = [
  { key: "exact", label: "Came back unharmed", fill: "bg-foreground/70" },
  { key: "refused", label: "Stopped with an error", fill: "bg-foreground/25" },
  { key: "warned", label: "File damaged or missing, only a warning", fill: "bg-warning" },
  { key: "wrong", label: "File damaged or missing, not a word", fill: "bg-destructive" },
];
const POWER: Outcome<PowerOutcome>[] = [
  { key: "kept", label: "The new version is there", fill: "bg-foreground/70" },
  { key: "save-again", label: "Gone, but you can save it again", fill: "bg-foreground/25" },
  { key: "repair", label: "Needs a repair first", fill: "bg-warning" },
  { key: "stuck", label: "The new version cannot be saved any more", fill: "bg-destructive/60" },
  { key: "lost", label: "Older versions are lost too", fill: "bg-destructive" },
];

/** One square for each try. A mask cuts plain bars into squares, so a row stays a handful of elements. */
function Tries<Key extends string>({ outcomes, counts, title }: { outcomes: Outcome<Key>[]; counts: Record<Key, number>; title?: string }) {
  return (
    <span aria-hidden="true" title={title} className="flex h-2.5 w-max shrink-0 [mask-image:repeating-linear-gradient(90deg,currentColor_0_8px,transparent_8px_11px)]">
      {outcomes.map(({ key, fill }) => counts[key] > 0 && <span key={key} className={fill} style={{ width: counts[key] * 11 }} />)}
    </span>
  );
}

function Legend({ outcomes }: { outcomes: Outcome<string>[] }) {
  return (
    <ul className="mb-5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
      {outcomes.map(({ key, label, fill }) => (
        <li key={key} className="inline-flex items-center gap-2">
          <span aria-hidden="true" className={cn("size-2.5", fill)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Two columns on a wide screen, read from top to bottom and best to worst. */
const Rows = ({ children }: { children: ReactNode }) => <ul className="gap-x-12 lg:columns-2">{children}</ul>;

function Row({ tool, rival, words, note, children }: { tool: Tool; rival: string; words: string; note: ReactNode; children: ReactNode }) {
  return (
    <li className="flex min-h-8 break-inside-avoid flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border/60 py-1.5">
      <ToolName tool={tool} rival={rival} className="w-32" />
      {children}
      <span aria-hidden="true" className="ml-auto text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {note}
      </span>
      <span className="sr-only">{words}</span>
    </li>
  );
}

export function DamageChart() {
  const { data, rival } = useCompare();
  const { safety } = data;
  if (!safety) return null;
  const all = data.tools.filter((tool) => safety.tools[tool.id]?.damage);
  const rows = all
    .flatMap((tool) => {
      const { damage } = safety.tools[tool.id];
      return worked(damage) ? [{ tool, damage }] : [];
    })
    .sort((a, b) => damageRank(a.damage) - damageRank(b.damage) || a.tool.name.localeCompare(b.tool.name));
  const missing = all.filter((tool) => !rows.some((row) => row.tool === tool));
  const words = (id: string) => rows.filter(({ tool }) => tool.id === id).map(({ tool, damage }) => damageWords(tool.name, damage));
  return (
    <ChartCard
      title="Can you recover after one bit changes?"
      text={CHART_TEXT.damage}
      takeaway={[...words(DITS), ...words(rival.id)].join(" ")}
      table={() => ({
        head: ["Tool", ...DAMAGE.map(({ label }) => label), "Noticed by its own check"],
        rows: rows.map(({ tool, damage }) => ({
          key: tool.id,
          cells: [
            <ToolName key="name" tool={tool} rival={rival.id} />,
            ...DAMAGE.map(({ key }) => damage.restore[key]),
            damage.check === null ? "Has no check" : `${damage.check} of ${damage.harmful}`,
          ],
        })),
      })}
      note={
        <>
          {safety.tries} tries for each tool, so one or two cases more or less mean nothing. The numbers on the right say how often the tool&rsquo;s own check command noticed damage that harms a file.
          {missing.length > 0 && ` The test could not be run with ${missing.map((tool) => tool.name).join(", ")}.`}
        </>
      }
    >
      <Legend outcomes={DAMAGE} />
      <Rows>
        {rows.map(({ tool, damage }) => (
          <Row
            key={tool.id}
            tool={tool}
            rival={rival.id}
            words={damageWords(tool.name, damage)}
            note={damage.check === null ? "Has no check" : `${damage.check} of ${damage.harmful}`}
          >
            <Tries outcomes={DAMAGE} counts={damage.restore} />
          </Row>
        ))}
      </Rows>
    </ChartCard>
  );
}

export function PowerChart() {
  const { data, rival } = useCompare();
  const { safety } = data;
  if (!safety) return null;
  const all = data.tools.filter((tool) => safety.tools[tool.id]?.power);
  const rows = all
    .flatMap((tool) => {
      const { power } = safety.tools[tool.id];
      return worked(power) ? [{ tool, power }] : [];
    })
    .sort((a, b) => powerRank(a.power) - powerRank(b.power) || a.tool.name.localeCompare(b.tool.name));
  const missing = all.filter((tool) => !rows.some((row) => row.tool === tool));
  const words = (id: string) => rows.filter(({ tool }) => tool.id === id).map(({ tool, power }) => powerWords(tool.name, power));
  const tries = rows[0]?.power.tries;
  return (
    <ChartCard
      title="Can you continue after an interrupted save?"
      text={CHART_TEXT.power}
      takeaway={[...words(DITS), ...words(rival.id)].join(" ")}
      table={() => ({
        head: ["Tool", ...POWER.map(({ label }) => `${label}, scheduled during save`), ...POWER.map(({ label }) => `${label}, after "done"`), "Finished before scheduled interruption", "The repair"],
        rows: rows.map(({ tool, power }) => ({
          key: tool.id,
          cells: [
            <ToolName key="name" tool={tool} rival={rival.id} />,
            ...POWER.map(({ key }) => power.during[key]),
            ...POWER.map(({ key }) => power.after[key]),
            power.during_already_done ?? "Unknown",
            <span key="repair" className="inline-block w-72 whitespace-normal">
              {repairWords(power)}
            </span>,
          ],
        })),
      })}
      note={
        <>
          {tries && `We scheduled ${tries.during} interruptions across a typical save and ${tries.after} when the command returned. The table shows how often a save finished before a scheduled interruption.`}
          {missing.length > 0 && ` The test could not be run with ${missing.map((tool) => tool.name).join(", ")}.`}
        </>
      }
    >
      <Legend outcomes={POWER} />
      <Rows>
        {rows.map(({ tool, power }) => {
          const trouble = power.during.stuck + power.during.lost + power.after.stuck + power.after.lost;
          return (
            <Row
              key={tool.id}
              tool={tool}
              rival={rival.id}
              words={powerWords(tool.name, power)}
              note={
                trouble > 0 && (
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <TriangleAlert className="size-3.5 text-destructive" />
                    {trouble}
                  </span>
                )
              }
            >
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <Tries outcomes={POWER} counts={power.during} title="Scheduled during a save" />
                <Tries outcomes={POWER} counts={power.after} title={'After "done"'} />
              </span>
            </Row>
          );
        })}
      </Rows>
    </ChartCard>
  );
}
