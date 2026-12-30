import type { ComponentProps, CSSProperties } from "react"

import { cn } from "@/lib/utils"

/** A native range input, so it works with a finger, the arrow keys and a screen reader. */
function Slider({
  value,
  min,
  max,
  className,
  style,
  ...props
}: Omit<ComponentProps<"input">, "type" | "value" | "min" | "max"> & {
  value: number
  min: number
  max: number
}) {
  // The middle of the knob never reaches the very ends of the track.
  const filled = `calc(11px + ${(value - min) / (max - min)} * (100% - 22px))`
  return (
    <input
      type="range"
      data-slot="slider"
      value={value}
      min={min}
      max={max}
      style={
        {
          "--track": `linear-gradient(to right, var(--foreground) ${filled}, var(--input) 0)`,
          ...style,
        } as CSSProperties
      }
      className={cn(
        "h-8 w-full cursor-pointer touch-pan-y appearance-none bg-transparent outline-none",
        "[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-(image:--track)",
        "[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-5.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-foreground/20 [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 active:[&::-webkit-slider-thumb]:scale-110 focus-visible:[&::-webkit-slider-thumb]:ring-3 focus-visible:[&::-webkit-slider-thumb]:ring-ring/50",
        "[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-(image:--track)",
        "[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-foreground/20 [&::-moz-range-thumb]:bg-background [&::-moz-range-thumb]:shadow-md focus-visible:[&::-moz-range-thumb]:ring-3 focus-visible:[&::-moz-range-thumb]:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

export { Slider }
