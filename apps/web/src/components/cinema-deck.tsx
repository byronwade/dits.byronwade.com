"use client";

import * as React from "react";
import { Check, Copy, Film, Layers, SlidersHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type TakeId = "splice" | "mp4" | "grade";

interface TakeSpec {
  id: TakeId;
  code: string;
  label: string;
  maturity: string;
  timecode: string;
  summary: string;
  primaryStat: string;
  primaryLabel: string;
  secondaryStat: string;
  secondaryLabel: string;
}

const TAKES: TakeSpec[] = [
  {
    id: "splice",
    code: "TAKE 01",
    label: "Cut & Splice",
    maturity: "Current · FastCDC",
    timecode: "TC 01:14:08:19",
    summary:
      "Illustrative 18-chunk timeline showing how content-defined boundaries isolate a local insertion without shifting every downstream hash.",
    primaryStat: "16 / 18",
    primaryLabel: "Chunks reused verbatim",
    secondaryStat: "2",
    secondaryLabel: "Boundary chunks written",
  },
  {
    id: "mp4",
    code: "TAKE 02",
    label: "MP4 Metadata Pad",
    maturity: "Current · ISOBMFF Split",
    timecode: "TC 01:22:41:04",
    summary:
      "Measured 16 MiB MP4 pad edit from the local benchmark suite: moov header bytes separate from immutable mdat media chunks.",
    primaryStat: "0",
    primaryLabel: "New media chunks",
    secondaryStat: "2,526 B",
    secondaryLabel: "Total store growth",
  },
  {
    id: "grade",
    code: "TAKE 03",
    label: "+17 Exposure Grade",
    maturity: "Experimental · ADR 0005",
    timecode: "TC 01:48:12:00",
    summary:
      "Opaque H.264 re-exports change every chunk (0% generic reuse). On the recorded raw-frame fixture, an experimental verified recipe records the shift directly.",
    primaryStat: "98 B",
    primaryLabel: "Recipe instruction (raw)",
    secondaryStat: "0%",
    secondaryLabel: "Opaque re-encode reuse",
  },
];

const CHUNK_HASHES = [
  "a9f1c2",
  "4d8e0b",
  "c3b719",
  "8e02f4",
  "19da6c",
  "f20b88",
  "61c4e3",
  "0a9f52",
  "d831b7",
  "55ec90",
  "b714a1",
  "30f8d2",
  "e429c5",
  "7c601e",
  "91bd44",
  "28a3f9",
  "6f5e12",
  "c048ab",
] as const;

export function CliInstallCapsule({ className }: { className?: string }) {
  const [copied, setCopied] = React.useState(false);
  const command = "npm install -g @byronwade/dits";

  const handleCopy = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }, []);

  return (
    <div
      className={cn(
        "inline-flex w-full max-w-md items-center justify-between gap-2 rounded-full border border-border/80 bg-card/85 px-4 py-2 text-left backdrop-blur-md",
        className,
      )}
    >
      <code className="truncate font-mono text-xs text-foreground sm:text-[13px]">
        <span className="mr-2 select-none text-brand">$</span>
        {command}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Install command copied" : "Copy install command"}
        className="cinema-press inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-brand" aria-hidden="true" />
            Copied
          </>
        ) : (
          <>
            <Copy className="size-3.5" aria-hidden="true" />
            Copy
          </>
        )}
      </button>
    </div>
  );
}

export function CinemaDeck() {
  const [activeTake, setActiveTake] = React.useState<TakeId>("splice");
  const [spliceIndex, setSpliceIndex] = React.useState(7);
  const [wipePercent, setWipePercent] = React.useState(52);

  const take = TAKES.find((t) => t.id === activeTake) ?? TAKES[0];

  const isChangedChunk = (idx: number) => {
    if (activeTake === "splice") {
      return idx === spliceIndex || idx === Math.min(CHUNK_HASHES.length - 1, spliceIndex + 1);
    }
    if (activeTake === "mp4") {
      return idx === 0;
    }
    return false;
  };

  const tcFrame = String((spliceIndex * 3 + 11) % 24).padStart(2, "0");
  const displayTc =
    activeTake === "splice" ? `TC 01:14:${String(spliceIndex).padStart(2, "0")}:${tcFrame}` : take.timecode;

  return (
    <div
      className="cinema-bezel cinema-reticle overflow-hidden rounded-2xl"
      role="region"
      aria-label="Interactive cinema mastering and chunk telemetry deck"
    >
      {/* Top monitor status strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-background/80 px-4 py-2.5">
        <div className="flex items-center gap-2 text-[11px] timecode text-muted-foreground">
          <span className="inline-block size-2 rounded-full bg-brand" aria-hidden="true" />
          <span className="text-foreground">MONITOR A</span>
          <span className="hidden sm:inline">· 24.000 FPS · BLAKE3-256</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="timecode text-[10px]">
            {take.maturity}
          </Badge>
          <span className="timecode text-[11px] text-foreground">{displayTc}</span>
        </div>
      </div>

      {/* Widescreen viewport */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#070805]">
        {/* Base untouched source plate */}
        <img
          src="/cinema/grade-plate.jpg"
          alt="Rain-darkened basalt coastline reference frame for Dits chunk and grade comparison"
          width={1280}
          height={720}
          className="h-full w-full object-cover select-none"
          fetchPriority="high"
        />

        {/* Optical split-wipe graded overlay for Take 03 */}
        {activeTake === "grade" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - wipePercent}% 0 0)` }}
          >
            <img
              src="/cinema/grade-plate.jpg"
              alt=""
              className="h-full w-full object-cover"
              style={{ filter: "brightness(1.32) contrast(1.12) saturate(1.18)" }}
            />
          </div>
        )}

        {/* Split-wipe hairline */}
        {activeTake === "grade" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-px bg-brand shadow-[0_0_12px_var(--brand)]"
            style={{ left: `${wipePercent}%` }}
          >
            <span className="absolute top-3 -translate-x-1/2 rounded-full bg-background/90 px-2 py-0.5 timecode text-[9px] text-brand whitespace-nowrap border border-brand/40">
              RECIPE +17
            </span>
          </div>
        )}

        {/* MP4 box isolation visual band for Take 02 */}
        {activeTake === "mp4" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-background/85 via-transparent to-background/40 p-4"
          >
            <div className="flex flex-wrap gap-2">
              <span className="rounded border border-border/80 bg-background/80 px-2 py-1 timecode text-[10px] text-muted-foreground">
                ftyp
              </span>
              <span className="rounded border border-warning/60 bg-warning/15 px-2 py-1 timecode text-[10px] text-warning">
                moov · +2,526 B updated
              </span>
              <span className="rounded border border-brand/60 bg-brand/15 px-2 py-1 timecode text-[10px] text-brand">
                mdat · 0 new media chunks
              </span>
            </div>
          </div>
        )}

        {/* Subtle bottom scrim for telemetry */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#080906]/95 via-[#080906]/55 to-transparent"
        />

        {/* HUD readouts */}
        <div className="pointer-events-none absolute inset-x-4 bottom-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="timecode text-[10px] text-brand">{take.code}</div>
            <div className="text-lg font-semibold tracking-tight text-[#f4f5ed] sm:text-xl">
              {take.label}
            </div>
          </div>
          <div className="flex items-end gap-5 text-right">
            <div>
              <div className="timecode text-lg font-semibold text-brand sm:text-2xl">
                {take.primaryStat}
              </div>
              <div className="text-[10px] text-[#cfd4c6]">{take.primaryLabel}</div>
            </div>
            <div>
              <div className="timecode text-lg font-semibold text-[#f4f5ed] sm:text-2xl">
                {take.secondaryStat}
              </div>
              <div className="text-[10px] text-[#cfd4c6]">{take.secondaryLabel}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & chunk ribbon */}
      <div className="space-y-4 bg-card/90 p-4">
        {/* Take selector tabs */}
        <div
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-border/80 bg-background/70 p-1"
          role="tablist"
          aria-label="Select mastering take"
        >
          {TAKES.map((item) => {
            const selected = item.id === activeTake;
            const Icon =
              item.id === "splice" ? Film : item.id === "mp4" ? Layers : SlidersHorizontal;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTake(item.id)}
                className={cn(
                  "cinema-press flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "bg-brand text-brand-foreground"
                    : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                )}
              >
                <Icon className="hidden size-3.5 shrink-0 sm:inline" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* 18-chunk BLAKE3 timeline ribbon */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="timecode">CHUNK RIBBON · 18 SEGMENTS</span>
            <span className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2 rounded-xs bg-brand/80" />
                Reused
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2 rounded-xs bg-warning" />
                Rewritten
              </span>
            </span>
          </div>
          <div
            className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1"
            role="img"
            aria-label={
              activeTake === "splice"
                ? `18-chunk timeline with chunks ${spliceIndex + 1} and ${Math.min(18, spliceIndex + 2)} rewritten`
                : activeTake === "mp4"
                  ? "18-chunk timeline with only header chunk updated and all media chunks reused"
                  : "18-chunk timeline comparing opaque re-encode versus raw recipe"
            }
          >
            {CHUNK_HASHES.map((hash, idx) => {
              const changed = isChangedChunk(idx);
              const opaqueAllShift = activeTake === "grade";
              return (
                <div
                  key={hash}
                  title={`chunk ${String(idx + 1).padStart(2, "0")} · ${hash}`}
                  className={cn(
                    "h-5 rounded-[3px] border transition-colors duration-200",
                    opaqueAllShift
                      ? idx < Math.round((wipePercent / 100) * CHUNK_HASHES.length)
                        ? "border-brand/70 bg-brand/85"
                        : "border-warning/60 bg-warning/75"
                      : changed
                        ? "border-warning/70 bg-warning/85"
                        : "border-brand/40 bg-brand/25",
                  )}
                />
              );
            })}
          </div>
        </div>

        {/* Scrubber row */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[44ch] text-xs leading-5 text-muted-foreground">{take.summary}</p>
          {activeTake === "splice" && (
            <label className="flex shrink-0 items-center gap-2 text-[11px] timecode text-muted-foreground">
              <span>EDIT</span>
              <input
                type="range"
                min={0}
                max={CHUNK_HASHES.length - 2}
                value={spliceIndex}
                onChange={(e) => setSpliceIndex(Number(e.target.value))}
                aria-label="Move splice edit position along chunk timeline"
                className="w-28 accent-[var(--brand)]"
              />
            </label>
          )}
          {activeTake === "grade" && (
            <label className="flex shrink-0 items-center gap-2 text-[11px] timecode text-muted-foreground">
              <span>WIPE</span>
              <input
                type="range"
                min={10}
                max={90}
                value={wipePercent}
                onChange={(e) => setWipePercent(Number(e.target.value))}
                aria-label="Scrub exposure grade split wipe"
                className="w-28 accent-[var(--brand)]"
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
