import { useState } from "react";
import { Check, FileCode2, Film, GitCommitHorizontal, SlidersHorizontal } from "lucide-react";
import { SegmentedControl } from "@/components/ui/segmented-control";

const shots = [
  {
    value: "source",
    label: "First cut",
    title: "Save the first cut.",
    note: "Record the camera original, timing notes and color settings together. You can return to this exact set of files as the edit evolves.",
    files: ["Original footage", "First timing", "Neutral look"],
    change: null,
  },
  {
    value: "timing",
    label: "Trim",
    title: "Shorten the shot.",
    note: "Only the timing file changed. The next commit still points to the original footage and color settings. A trim recorded this way leaves the source file untouched.",
    files: ["Original footage", "Shorter timing", "Neutral look"],
    change: 1,
  },
  {
    value: "color",
    label: "Grade",
    title: "Try a warmer look.",
    note: "Update the color settings and keep the shorter timing. Restoring the first cut brings back both earlier settings. Rendering a new movie would create a separate file to track.",
    files: ["Original footage", "Shorter timing", "Warmer look"],
    change: 2,
  },
] as const;

const files = [
  { name: "coast.mov", Icon: Film },
  { name: "timing.json", Icon: FileCode2 },
  { name: "look.cube", Icon: SlidersHorizontal },
];

type Cut = (typeof shots)[number]["value"];

export function SnapshotStory() {
  const [cut, setCut] = useState<Cut>("timing");
  const shot = shots.find(({ value }) => value === cut)!;

  return (
    <section id="versions" className="site-width chapter cut-story" aria-labelledby="cut-heading">
      <div className="cut-intro">
        <p className="section-label">Project history</p>
        <h2 className="section-title" id="cut-heading">
          One shot, three versions.
        </h2>
        <p className="page-lede">
          The director wants yesterday’s shorter cut with today’s warmer grade. Keep the timing and color
          settings in separate files beside the camera original. Pick a commit to see exactly which files
          come back.
        </p>
      </div>
      <div className="cut-view min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <GitCommitHorizontal aria-hidden="true" className="size-5" /> Example history
          </span>
          <SegmentedControl
            ariaLabel="Example commit"
            options={[...shots]}
            value={cut}
            onValueChange={setCut}
            className="example-picker"
          />
        </div>
        <ul
          className="mt-6 divide-y divide-border border-y border-border"
          aria-label="Files in this example commit"
        >
          {files.map(({ name, Icon }, index) => (
            <li className="cut-file flex items-center gap-3 py-5" key={name}>
              <Icon
                className="size-5 shrink-0 text-muted-foreground"
                strokeWidth={1.55}
                aria-hidden="true"
              />
              <div className="grid grow items-baseline gap-x-4 gap-y-1 sm:grid-cols-[1fr_1.3fr]">
                <code className="text-[0.9375rem]">{name}</code>
                <span className="text-sm text-muted-foreground">{shot.files[index]}</span>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium">
                {shot.change === index ? (
                  <>
                    <span className="size-2 rounded-full bg-brand" aria-hidden="true" /> Changed
                  </>
                ) : (
                  <>
                    <Check className="size-4 text-muted-foreground" aria-hidden="true" />{" "}
                    {shot.change == null ? "Added" : "Same"}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        <div role="status" className="mt-6">
          <h3 className="step-title">{shot.title}</h3>
          <p className="reading-copy">{shot.note}</p>
        </div>
      </div>
    </section>
  );
}
