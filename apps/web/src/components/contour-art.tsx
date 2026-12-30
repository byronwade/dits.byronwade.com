import { useId } from "react";

// Contours for the secondary pages. Each plate is a stack of variations of one
// path, drawn in the same accent as the active part of the site.
const contours = {
  download: (n: number) =>
    `M72 ${46 + n * 3} C125 ${40 + n * 3} 126 ${146 + n * 3} 220 ${146 + n * 3} S315 ${42 + n * 3} 368 ${44 + n * 3}`,
  branches: (n: number) =>
    `M0 ${128 + n * 1.2} C126 ${128 + n * 1.2} 150 ${224 - n * 6} 237 ${224 - n * 6} S332 ${104 + n} 440 ${104 + n}`,
  message: (n: number) =>
    `M24 ${37 + n * 5} L${164 + n * 2} ${197 - n * 2} Q${190 + n * 2} ${226 - n * 2} ${213 + n * 2} ${207 - n * 2} L415 ${46 + n * 4}`,
  records: (n: number) => `M${55 + n * 3} ${102 - n * 2} l173 40 0 105 -173 -40 Z`,
  privacy: (n: number) => {
    const radius = 105 - 2.3 * n;
    const x = 220;
    return `M${x} ${128 - radius} l${radius * 0.84} ${radius * 0.33} q0 ${radius * 1.25} ${-radius * 0.84} ${radius * 1.68} q${-radius * 0.84} ${-radius * 0.43} ${-radius * 0.84} ${-radius * 1.68} Z`;
  },
  model: (n: number) =>
    `M5 ${120 + n * 3} C109 ${120 + n * 3} ${74 + n * 3} ${16 + n * 3} ${132 + n * 3} ${16 + n * 3} C${209 + n * 3} ${16 + n * 3} 221 ${214 - n * 2} 294 ${214 - n * 2} S348 ${98 + n * 3} 437 ${98 + n * 3}`,
};

export type Contour = keyof typeof contours;

export function ContourArt({ shape }: { shape: Contour }) {
  const id = useId();
  const bundled = shape === "branches" || shape === "model" || shape === "message";
  return (
    <svg viewBox="0 0 440 264" className="contour-art" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="440" y2="38">
          <stop stopColor="var(--foreground)" stopOpacity={bundled ? 0 : 0.18} />
          <stop offset=".28" stopColor="var(--muted-foreground)" stopOpacity=".52" />
          <stop offset=".62" stopColor="var(--brand)" />
          <stop offset=".85" stopColor="var(--brand)" stopOpacity=".4" />
          <stop offset="1" stopColor="var(--brand)" stopOpacity={bundled ? 0 : 0.25} />
        </linearGradient>
      </defs>
      <g stroke={"url(#" + id + ")"} strokeWidth="1.25" strokeLinejoin="round">
        {Array.from({ length: 33 }, (_, n) => (
          <path key={n} d={contours[shape](n)} opacity={n === 0 || n === 32 ? 1 : 0.8} />
        ))}
      </g>
    </svg>
  );
}
