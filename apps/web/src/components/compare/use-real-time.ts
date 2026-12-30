import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const EMPTY = "inset(0 100% 0 0 round 0 4px 4px 0)";

/**
 * Lets the bars grow in real time: a second on the clock is a second you would
 * have waited. Bars carry `data-lasts="<ms>"`, and whatever may only show up at
 * the end carries `data-after="<ms>"`. All bars grow at the same speed, because
 * they share one scale.
 */
export function useRealTime(list: RefObject<HTMLElement | null>, drawn: string) {
  const [running, setRunning] = useState(false);
  const clock = useRef<HTMLSpanElement>(null);
  const halt = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    halt.current?.();
    halt.current = null;
    setRunning(false);
  }, []);

  const start = () => {
    if (!list.current) return;
    halt.current?.();
    const marked = (name: string) => [...(list.current as HTMLElement).querySelectorAll<HTMLElement>(`[data-${name}]`)];
    const animations = [
      ...marked("lasts").map((bar) => bar.animate([{ clipPath: EMPTY }, { clipPath: getComputedStyle(bar).clipPath }], { duration: Number(bar.dataset.lasts) })),
      ...marked("after").map((mark) => mark.animate([{ opacity: 0 }, { opacity: 0 }], { duration: Number(mark.dataset.after) })),
    ];
    const longest = Math.max(...animations.map((animation) => Number(animation.effect?.getComputedTiming().duration)));
    const begin = performance.now();
    let frame = 0;
    const tick = () => {
      const passed = Math.min(longest, performance.now() - begin);
      if (clock.current) clock.current.textContent = (passed / 1000).toFixed(1);
      if (passed < longest) frame = requestAnimationFrame(tick);
      else stop();
    };
    halt.current = () => {
      cancelAnimationFrame(frame);
      for (const animation of animations) animation.cancel();
    };
    setRunning(true);
    frame = requestAnimationFrame(tick);
  };

  // Other bars on the screen: what was running no longer fits.
  useEffect(() => stop, [drawn, stop]);

  return { running, clock, start, stop };
}
