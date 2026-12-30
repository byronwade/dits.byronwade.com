import { useState } from "react";
import { AREAS, compare, DITS, isMeasured, readingOf, SCORED, unitOf, type Area, type Metric, type Reading, type Test } from "@/lib/comparison/data";
import { AREA_TEXT, CHART_TEXT, METRIC_TEXT } from "@/lib/comparison/explain";
import { formatMetric, formatTimes, formatTrouble, sentence } from "@/lib/comparison/format";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { FILL } from "./bars";
import { ChartCard } from "./chart-card";
import { useCompare } from "./context";
import { TipArea } from "./tip-area";

type Side = "rival" | "close" | "dits" | "none";
interface Duel {
  side: Side;
  /** 0 is the same, 1 is a hundred times as much or more. */
  length: number;
  label: string;
}

/** Who does better in one number of one test. */
function duel(metric: Metric, dits: Reading | null, rival: Reading | null): Duel {
  if (!dits || !rival) return { side: "none", length: 0, label: "Not measured" };
  const offered = (reading: Reading) => isMeasured(reading) || reading.state !== "unsupported";
  if (!offered(dits) || !offered(rival)) return { side: "none", length: 0, label: "Not possible" };
  if (!isMeasured(dits)) return isMeasured(rival) ? { side: "rival", length: 1, label: "Failed" } : { side: "none", length: 0, label: "Both failed" };
  // Whoever failed loses this one, as in the scores.
  if (!isMeasured(rival)) return { side: "dits", length: 1, label: "Failed" };
  const { better, factor } = compare(unitOf(metric), dits, rival);
  if (!better) return { side: "close", length: 0, label: "Too close" };
  return { side: better === "first" ? "dits" : "rival", length: Math.min(1, Math.log(factor) / Math.log(100)), label: formatTimes(factor) };
}

/** Where on the page these numbers are shown for all tools. */
const CHAPTER: Record<Area, string> = { space: "#space", save: "#waiting", restore: "#waiting", notice: "#waiting", load: "#load" };
// Written out in full, because Tailwind only finds whole class names.
const COLUMNS: Record<number, string> = {
  2: "lg:grid-cols-[13rem_repeat(2,1fr)] lg:gap-x-8",
  3: "lg:grid-cols-[13rem_repeat(3,1fr)] lg:gap-x-8",
  4: "lg:grid-cols-[11rem_repeat(4,1fr)] lg:gap-x-5",
};

/** Dits against one tool, in every number behind the five scores. */
export function HeadToHead() {
  const { data, tests, rival, chooseTest } = useCompare();
  const [area, setArea] = useState<Area>("space");
  const [picked, setPicked] = useState<Metric>("space_total");
  const metrics = SCORED[area];
  const metric = metrics.includes(picked) ? picked : metrics[0];

  const pair = (test: Test, of: Metric) => [DITS, rival.id].map((id) => readingOf(data, test.id, id, of));
  const fight = (test: Test, of: Metric) => {
    const [dits, other] = pair(test, of);
    return duel(of, dits, other);
  };
  const say = (test: Test, of: Metric) => {
    const [dits, other] = pair(test, of);
    return sentence(of, { name: "Dits", reading: dits }, { name: rival.name, reading: other });
  };
  const counts = AREAS.map((of) => {
    const sides = SCORED[of].flatMap((number) => tests.map((test) => fight(test, number).side));
    const count = (side: Side) => sides.filter((x) => x === side).length;
    return { area: of, dits: count("dits"), rival: count("rival"), close: count("close") };
  });
  const total = (side: "dits" | "rival" | "close") => counts.reduce((sum, row) => sum + row[side], 0);
  const [won, lost, close] = [total("dits"), total("rival"), total("close")];
  const names: Record<Side, string> = { dits: "Dits", rival: rival.name, close: "Too close", none: "" };

  return (
    <ChartCard
      title={`Dits against ${rival.name}`}
      text={CHART_TEXT.headToHead}
      takeaway={`Dits does better in ${won} of ${won + lost + close} comparisons, ${rival.name} in ${lost}, and ${close} ${close === 1 ? "is" : "are"} too close to call.`}
      table={() => ({
        head: ["Edit", "Number", "Dits", rival.name, "Better"],
        rows: tests.flatMap((test) =>
          AREAS.flatMap((of) =>
            SCORED[of].map((number) => ({
              key: `${test.id} ${number}`,
              cells: [
                test.title,
                METRIC_TEXT[number].title,
                ...pair(test, number).map((reading) => (isMeasured(reading) ? formatMetric(number, reading.value) : reading ? formatTrouble(reading) : "Not tested")),
                names[fight(test, number).side],
              ],
            })),
          ),
        ),
      })}
      note="These are all the numbers that go into the five scores. Bars end at a hundred times as much. Whoever fails a test loses it, and what one of the two does not offer is not counted. Dits is its newest code here, which is not released yet."
    >
      <div role="group" aria-label="Which numbers?" className="-mx-2.5">
        <Legend rival={rival.name} />
        {counts.map((row) => (
          <Balance key={row.area} {...row} name={rival.name} chosen={row.area === area} onChoose={() => setArea(row.area)} />
        ))}
      </div>

      <h4 className="mt-9 text-sm font-medium">{AREA_TEXT[area].title}, edit by edit</h4>
      <div className="no-scrollbar -mx-1 mt-3 max-w-full overflow-x-auto px-1 py-0.5 lg:hidden">
        <SegmentedControl className="whitespace-nowrap" value={metric} onValueChange={setPicked} options={metrics.map((value) => ({ value, label: METRIC_TEXT[value].label }))} />
      </div>
      <TipArea
        className={cn("mt-3 grid grid-cols-[minmax(0,9rem)_1fr] gap-x-4 sm:grid-cols-[13rem_1fr]", COLUMNS[metrics.length])}
        describe={(key) => {
          const [row, column] = key.split(" ").map(Number);
          const [test, of] = [tests[row], metrics[column]];
          return (
            test &&
            of && (
              <>
                <p className="font-medium">{test.title}</p>
                <p className="text-muted-foreground">
                  {METRIC_TEXT[of].title}. {say(test, of)}
                </p>
              </>
            )
          );
        }}
      >
        <span />
        {metrics.map((of) => (
          <div key={of} className={cn("pb-2 text-center", of !== metric && "hidden lg:block")}>
            <p className="hidden text-sm lg:block">{METRIC_TEXT[of].label}</p>
            <p aria-hidden="true" className="mt-0.5 grid grid-cols-2 text-xs text-muted-foreground">
              <span className="truncate pr-2 text-right">{rival.name}</span>
              <span className="pl-2 text-left">Dits</span>
            </p>
          </div>
        ))}
        {tests.map((test, row) => (
          <div key={test.id} className="col-span-full grid grid-cols-subgrid items-center border-t border-border/60">
            <a
              href={CHAPTER[area]}
              onClick={() => chooseTest(test.id)}
              className="py-2.5 text-sm leading-5 underline decoration-transparent underline-offset-4 outline-none transition-colors duration-150 hover:decoration-foreground/40 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {test.title}
            </a>
            {metrics.map((of, column) => (
              <div key={column} data-tip={`${row} ${column}`} className={cn("relative h-10", of !== metric && "hidden lg:block")}>
                <span className="sr-only">
                  {METRIC_TEXT[of].title}: {say(test, of)}
                </span>
                <Bout {...fight(test, of)} />
              </div>
            ))}
          </div>
        ))}
      </TipArea>
    </ChartCard>
  );
}

const SLIDE = "transition-[clip-path,transform] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]";

/** One comparison. The bar grows from the middle toward the better one. */
function Bout({ side, length, label }: Duel) {
  const right = side === "dits";
  const failed = label === "Failed";
  const share = Math.max(0.02, length) * 100;
  return (
    <span aria-hidden="true">
      <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
      {side === "dits" || side === "rival" ? (
        <>
          {/* The numbers need room at both ends, so the bars stop short of the edge. */}
          <span className={cn("absolute inset-y-0", right ? "right-13 left-1/2 ml-px" : "right-1/2 left-13")}>
            <span
              className={cn("absolute inset-x-0 top-1/2 h-4 -translate-y-1/2", SLIDE, FILL[side])}
              style={{ clipPath: right ? `inset(0 ${100 - share}% 0 0 round 0 4px 4px 0)` : `inset(0 0 0 ${100 - share}% round 4px 0 0 4px)` }}
            />
            {!failed && (
              <span className={cn("absolute inset-0", SLIDE)} style={{ transform: `translateX(${right ? share : -share}%)` }}>
                <span className={cn("absolute top-1/2 -translate-y-1/2 text-xs whitespace-nowrap tabular-nums", right ? "left-0 pl-1.5" : "right-0 pr-1.5")}>{label}</span>
              </span>
            )}
          </span>
          {/* On the side of the one that failed. */}
          {failed && <span className={cn("absolute top-1/2 -translate-y-1/2 text-xs text-muted-foreground", right ? "right-1/2 pr-2" : "left-1/2 pl-2")}>Failed</span>}
        </>
      ) : (
        <span className={cn("absolute top-1/2 left-1/2 -translate-1/2 bg-card px-2 text-xs whitespace-nowrap text-muted-foreground", side === "close" && "rounded-full border border-border py-0.5")}>{label}</span>
      )}
    </span>
  );
}

const ROW = "grid grid-cols-[1.75rem_1fr_1.75rem] items-center gap-x-3 px-2.5 sm:grid-cols-[9rem_1.75rem_1fr_1.75rem]";

function Legend({ rival }: { rival: string }) {
  const parts = [
    { label: `${rival} better`, fill: FILL.rival },
    { label: "Too close", fill: "bg-muted-foreground/25" },
    { label: "Dits better", fill: FILL.dits },
  ];
  return (
    <div aria-hidden="true" className={cn(ROW, "pb-1.5")}>
      <span className="col-start-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground sm:col-start-3">
        {parts.map(({ label, fill }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2 rounded-[2.5px]", fill)} />
            {label}
          </span>
        ))}
      </span>
    </div>
  );
}

/** How often who does better in one area. Choosing it shows the edits behind it. */
function Balance({ area, dits, rival, close, name, chosen, onChoose }: { area: Area; dits: number; rival: number; close: number; name: string; chosen: boolean; onChoose: () => void }) {
  const parts = [
    { key: "rival", count: rival, fill: FILL.rival },
    { key: "close", count: close, fill: "bg-muted-foreground/25" },
    { key: "dits", count: dits, fill: FILL.dits },
  ];
  const any = dits + rival + close > 0;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
      className={cn(
        ROW,
        "w-full gap-y-1 rounded-lg py-2 text-left text-sm transition-[background-color,transform] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]",
        chosen ? "bg-muted" : "[@media(hover:hover)]:hover:bg-muted/50",
      )}
    >
      <span className={cn("col-span-full sm:col-span-1", chosen ? "font-medium" : "text-muted-foreground")}>{AREA_TEXT[area].title}</span>
      {any ? (
        <>
          <span aria-hidden="true" className="text-right tabular-nums">
            {rival}
          </span>
          <span aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            {parts.map(({ key, count, fill }) => (
              <span key={key} className={cn("transition-[flex-grow] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]", fill)} style={{ flexGrow: count, flexBasis: 0 }} />
            ))}
          </span>
          <span aria-hidden="true" className="font-medium tabular-nums">
            {dits}
          </span>
          <span className="sr-only">
            {name} better in {rival}, Dits in {dits}, {close} too close to call
          </span>
        </>
      ) : (
        <span className="col-span-full text-xs text-muted-foreground sm:col-span-3">{name} does not offer this</span>
      )}
    </button>
  );
}
