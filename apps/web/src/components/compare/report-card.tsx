import { useState } from "react";
import { AREAS, DITS, DITS_RELEASE, type Area } from "@/lib/comparison/data";
import { AREA_TEXT, SCORE_NOTE } from "@/lib/comparison/explain";
import { formatPlace } from "@/lib/comparison/format";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCompare } from "./context";
import { InfoButton } from "./info-button";

/** Five scores at a glance: the outer ring is Dits, the inner one the chosen rival. */
export function ReportCard() {
  const { data, work, rival } = useCompare();
  const [version, setVersion] = useState<typeof DITS | typeof DITS_RELEASE>(DITS);
  const release = data.tools.find((tool) => tool.id === DITS_RELEASE);
  const scores = data.scores[work];
  const places = data.places[work];
  const known = AREAS.map((area) => ({ area, place: places[area]?.[DITS] })).filter((entry) => entry.place !== undefined);
  // Compare places by how much of the field is ahead, because not every tool offers everything.
  const ahead = (entry: (typeof known)[number]) => (entry.place!.place - 1) / Math.max(1, entry.place!.of - 1);
  const [strongest, weakest] = [[...known].sort((a, b) => ahead(a) - ahead(b))[0], [...known].sort((a, b) => ahead(b) - ahead(a))[0]];
  const name = (area: Area) => AREA_TEXT[area].title.toLowerCase();

  return (
    <section aria-labelledby="report-card" className="rounded-3xl border border-card-border bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 pt-5 sm:px-8 sm:pt-7">
        <h2 id="report-card" className="text-lg font-semibold tracking-tight">
          Report card{work !== "all" && ` for ${data.categories[work].toLowerCase()}`}
        </h2>
        {release && (
          <SegmentedControl
            value={version}
            onValueChange={setVersion}
            options={[
              { value: DITS, label: "Development build" },
              { value: DITS_RELEASE, label: `Release ${release.version}` },
            ]}
          />
        )}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 px-5 py-8 sm:grid-cols-3 sm:px-8 lg:grid-cols-5">
        {AREAS.map((area, i) => (
          <Ring
            key={area}
            area={area}
            order={i}
            score={scores[version]?.[area] ?? null}
            other={scores[rival.id]?.[area] ?? null}
            rival={rival.name}
            place={version === DITS ? places[area]?.[DITS] : undefined}
          />
        ))}
      </ul>
      <div className="border-t border-card-border px-5 py-4 text-sm leading-6 text-muted-foreground sm:px-8">
        {strongest && weakest && strongest !== weakest && version === DITS && (
          <p className="text-foreground">
            Dits is strongest in {name(strongest.area)}, {formatPlace(strongest.place!.place)} of {strongest.place!.of}, and weakest in {name(weakest.area)},{" "}
            {formatPlace(weakest.place!.place)} of {weakest.place!.of}. These ranks apply to the unreleased build.
          </p>
        )}
        {version === DITS_RELEASE && (
          <p className="text-foreground">
            This release ran once per edit as an unranked reference. Only the development build appears in the rankings.
          </p>
        )}
        <p>{SCORE_NOTE}</p>
      </div>
    </section>
  );
}

function Ring({
  area,
  order,
  score,
  other,
  rival,
  place,
}: {
  area: Area;
  order: number;
  score: number | null;
  other: number | null;
  rival: string;
  place?: { place: number; of: number };
}) {
  const words = AREA_TEXT[area];
  const arc = (value: number | null, radius: number, width: number, className: string) =>
    value !== null && (
      <circle
        cx="64"
        cy="64"
        r={radius}
        fill="none"
        strokeWidth={width}
        strokeLinecap="round"
        pathLength={100}
        className={`${className} animate-[ring-sweep_900ms_cubic-bezier(0.23,1,0.32,1)_both] transition-[stroke-dasharray] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]`}
        style={{ strokeDasharray: `${Math.max(1, value)} 100`, animationDelay: `${200 + order * 60}ms` }}
      />
    );
  return (
    <li className="flex flex-col items-center text-center">
      <div className="relative size-32">
        <svg viewBox="0 0 128 128" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="64" cy="64" r="57" fill="none" strokeWidth="9" className="stroke-muted" />
          <circle cx="64" cy="64" r="46" fill="none" strokeWidth="4" className="stroke-muted" />
          {arc(score, 57, 9, "stroke-brand")}
          {arc(other, 46, 4, "stroke-foreground/70")}
        </svg>
        <span className="absolute inset-0 grid place-items-center text-4xl font-semibold tracking-[-0.04em]">{score ?? "–"}</span>
      </div>
      <div className="mt-3 flex items-center gap-1 pl-6">
        <h3 className="font-medium tracking-tight">{words.title}</h3>
        <InfoButton title={words.question} text={words} />
      </div>
      <p className="text-sm text-muted-foreground">
        {place && (
          <span className="block text-foreground">
            {formatPlace(place.place)} of {place.of}
          </span>
        )}
        {rival} {other === null ? "does not offer this" : `scores ${other}`}
      </p>
    </li>
  );
}
