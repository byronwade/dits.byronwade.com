import { useState } from "react";
import { Columns2, MoveHorizontal } from "lucide-react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";

const examples = [
  { value: "insert", label: "Insert" },
  { value: "metadata", label: "Metadata" },
  { value: "grade", label: "Re-encode" },
] as const;

type Example = (typeof examples)[number]["value"];
const chunks = Array.from({ length: 18 }, (_, i) => i);

export function CinemaDeck() {
  const [example, setExample] = useState<Example>("insert");
  const [edit, setEdit] = useState(7);
  const [wipe, setWipe] = useState(48);
  const grading = example === "grade";
  const metadata = example === "metadata";
  const changed = grading ? chunks : metadata ? [0] : [edit, edit + 1];
  const summary = grading
    ? "The grade looks subtle. Re-encoding the clip can change every chunk, even when two frames look alike."
    : metadata
      ? "In a supported MP4, a header edit can leave the media payload unchanged. Only the header changes here."
      : "Move the cut. Only the two highlighted chunks change here. The rest keep their original identities, even though they moved.";
  const value = grading ? wipe : edit;
  const max = grading ? 100 : chunks.length - 2;
  // Keep the cut on the boundary between the two highlighted chunks.
  const position = grading
    ? wipe
    : 100 / chunks.length + ((edit + 1) / chunks.length) * (100 - 200 / chunks.length);

  return (
    <figure className="edit-demo min-w-0" aria-label="Illustration of chunk reuse">
      <div className="frame relative isolate overflow-hidden rounded-2xl">
        <img
          src="/cinema/grade-plate.jpg"
          alt="A concrete tower on a stormy coastline"
          width={1344}
          height={756}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
        {grading && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: "inset(0 0 0 " + wipe + "%)" }}
          >
            <img
              src="/cinema/grade-plate.jpg"
              alt=""
              className="size-full object-cover brightness-125 contrast-110 saturate-150"
            />
          </div>
        )}
        <div className="frame-caption absolute inset-x-0 top-0 flex items-center justify-between gap-4 px-4 pt-4 font-mono text-xs sm:px-6 sm:pt-6">
          <span className="inline-flex items-center gap-2">
            <Columns2 aria-hidden="true" className="size-4" />
            {grading ? "Source" : metadata ? "coast.mp4" : "coast.mov"}
          </span>
          <span>{grading ? "Re-encoded" : "Illustration"}</span>
        </div>
        {!metadata && (
          <div
            aria-hidden="true"
            className="edit-marker"
            style={{ left: "clamp(1.25rem, " + position + "%, 100% - 1.25rem)" }}
          >
            <span>
              <MoveHorizontal className="size-4" />
            </span>
          </div>
        )}
        <div className="chunk-track absolute inset-x-0 bottom-0">
          <div className="flex gap-1" aria-hidden="true">
            {chunks.map((id) => (
              <span
                key={id}
                className={cn("chunk flex-1 rounded-sm", changed.includes(id) && "chunk-changed")}
              />
            ))}
          </div>
          <div className="mt-3 flex justify-between gap-2 text-xs font-medium tabular-nums">
            <span>{chunks.length - changed.length} reused</span>
            <span>{changed.length} changed</span>
          </div>
        </div>
        {!metadata && (
          <input
            type="range"
            min={0}
            max={max}
            value={value}
            aria-label={grading ? "Compare the source and re-encoded image" : "Move the illustrative cut"}
            aria-valuetext={
              grading ? wipe + "% source" : "Chunks " + (edit + 1) + " and " + (edit + 2) + " changed"
            }
            onChange={(event) => (grading ? setWipe : setEdit)(event.target.valueAsNumber)}
            className="edit-range absolute inset-0 size-full cursor-ew-resize opacity-0"
          />
        )}
      </div>
      <figcaption className="mt-5">
        <SegmentedControl
          ariaLabel="Example edit"
          options={[...examples]}
          value={example}
          onValueChange={setExample}
          className="example-picker"
        />
        <p role="status" className="mt-4 max-w-[65ch] text-[0.9375rem] leading-6 text-muted-foreground">
          <span className="font-medium text-foreground">Illustration. </span>
          {summary}
        </p>
      </figcaption>
    </figure>
  );
}
