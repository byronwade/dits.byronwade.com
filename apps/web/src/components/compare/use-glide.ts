import { useLayoutEffect, useRef } from "react";

/**
 * Rows that change places glide to the new one, so the eye can follow them. Put
 * `data-glide="<id>"` on each row. A glide starts from where the row is on the
 * screen at that moment, so another click in the middle of it does not jump.
 */
export function useGlide<T extends HTMLElement>(order: string) {
  const list = useRef<T>(null);
  const places = useRef<Map<string, number> | null>(null);

  useLayoutEffect(() => {
    if (!list.current) return;
    const before = places.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = new Map<string, number>();
    for (const row of list.current.querySelectorAll<HTMLElement>("[data-glide]")) {
      const id = row.dataset.glide as string;
      const top = row.offsetTop;
      now.set(id, top);
      if (!before || still) continue;
      const from = before.get(id);
      if (from === undefined) {
        row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
        continue;
      }
      const running = row.getAnimations().find((animation) => animation.id === "glide");
      if (from === top && !running) continue;
      const shift = running ? new DOMMatrixReadOnly(getComputedStyle(row).transform).m42 : 0;
      running?.cancel();
      row.animate([{ transform: `translateY(${from + shift - top}px)` }, { transform: "none" }], {
        id: "glide",
        duration: 300,
        easing: "cubic-bezier(0.77, 0, 0.175, 1)",
      });
    }
    places.current = now;
  }, [order]);

  return list;
}
