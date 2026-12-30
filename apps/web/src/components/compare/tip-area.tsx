import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One small box that follows the pointer and describes whatever mark is under
 * it. Marks only carry `data-tip="<key>"`. Works with a tap too. Screen readers
 * get the same facts from the marks themselves or from the table.
 */
export function TipArea({ describe, className, children }: { describe: (key: string) => ReactNode; className?: string; children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const at = useRef({ x: 0, y: 0 });
  const [key, setKey] = useState<string | null>(null);

  // Moves the box by hand, so that following the pointer needs no rendering.
  const place = useCallback(() => {
    if (!area.current || !box.current) return;
    const { offsetWidth: width, offsetHeight: height } = box.current;
    const left = Math.min(Math.max(at.current.x - width / 2, 0), Math.max(0, area.current.offsetWidth - width));
    const above = at.current.y - height - 14;
    box.current.style.transform = `translate(${left}px, ${above > -height / 2 ? above : at.current.y + 20}px)`;
  }, []);
  useLayoutEffect(place, [key, place]);

  useEffect(() => {
    if (key === null) return;
    const close = (event: PointerEvent) => {
      if (!area.current?.contains(event.target as Node)) setKey(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [key]);

  const follow = (event: React.PointerEvent) => {
    const { left, top } = (area.current as HTMLDivElement).getBoundingClientRect();
    at.current = { x: event.clientX - left, y: event.clientY - top };
    const next = (event.target as Element).closest<HTMLElement>("[data-tip]")?.dataset.tip ?? null;
    if (next === key) place();
    else setKey(next);
  };
  const body = key === null ? null : describe(key);

  return (
    <div
      ref={area}
      className={cn("relative", className)}
      onPointerMove={follow}
      onPointerDown={follow}
      onPointerLeave={(event) => event.pointerType !== "touch" && setKey(null)}
    >
      {children}
      {body && (
        <div
          ref={box}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-30 max-w-72 rounded-lg bg-popover px-3 py-2 text-xs leading-5 text-popover-foreground shadow-float ring-1 ring-foreground/10 animate-in fade-in-0 duration-100"
        >
          {body}
        </div>
      )}
    </div>
  );
}
