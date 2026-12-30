import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { Comparison } from "@/lib/comparison/data";
import { publishedSnapshot, validStatus } from "@/lib/comparison/snapshot";
import { formatDate } from "@/lib/comparison/format";
import { cn } from "@/lib/utils";

const FOLDER = "/benchmarks/comparative";
const EVERY = 60_000;

async function ask(file: string, signal: AbortSignal): Promise<unknown> {
  const reply = await fetch(`${FOLDER}/${file}`, { cache: "no-cache", signal });
  if (!reply.ok) throw new Error(`${file}: ${reply.status}`);
  return reply.json();
}

type Check = "idle" | "checking" | "newest" | "updated" | "failed";

/** Only the tiny status file is requested unless a new report has been published. */
export function useLive(first: Comparison) {
  const [data, setData] = useState(first);
  const [check, setCheck] = useState<Check>("idle");
  const pending = useRef<AbortController | null>(null);

  const look = useCallback(async (manual = false) => {
    if (pending.current && !manual) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    if (manual) setCheck("checking");
    try {
      const status = await ask("status.json", controller.signal);
      if (!validStatus(status) || Date.parse(status.generated_at) < Date.parse(data.generated_at)) throw new Error("stale status");
      if (status.generated_at === data.generated_at) {
        if (status.planned !== data.run.planned) throw new Error("different measurement plan");
        if (pending.current === controller) setCheck((last) => manual ? "newest" : last === "failed" ? "idle" : last);
        return;
      }
      const next = publishedSnapshot(await ask("latest.json", controller.signal), status);
      if (!next) throw new Error("inconsistent results");
      if (pending.current === controller) {
        setData(next);
        setCheck("updated");
      }
    } catch {
      if (pending.current === controller) setCheck("failed");
    } finally {
      window.clearTimeout(timer);
      if (pending.current === controller) pending.current = null;
    }
  }, [data.generated_at, data.run.planned]);

  useEffect(() => {
    const quietly = () => {
      if (document.visibilityState === "visible") void look();
    };
    quietly();
    document.addEventListener("visibilitychange", quietly);
    const timer = window.setInterval(quietly, EVERY);
    return () => {
      document.removeEventListener("visibilitychange", quietly);
      window.clearInterval(timer);
      pending.current?.abort();
      pending.current = null;
    };
  }, [look]);

  return { data, check, refresh: () => look(true) };
}

const ANSWER: Record<Check, string> = {
  idle: "Check for newer results",
  checking: "Checking",
  newest: "These are the newest results",
  updated: "Newer results loaded",
  failed: "Could not check. Try again",
};

/** When the numbers were measured, and whether there are newer ones. */
export function LiveStatus({ data, check, refresh }: ReturnType<typeof useLive>) {
  const { run } = data;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <p className="inline-flex items-center gap-2.5">
        <span aria-hidden="true" className="size-2 rounded-full bg-muted-foreground/50" />
        <span>
          Measured on <time dateTime={run.finished_at ?? data.generated_at}>{formatDate(run.finished_at ?? data.generated_at)}</time>
        </span>
      </p>
      <button
        type="button"
        onClick={() => void refresh()}
        disabled={check === "checking"}
        aria-live="polite"
        className="relative inline-flex items-center gap-1.5 rounded-full text-muted-foreground transition-[color,transform] duration-150 outline-none after:absolute after:-inset-2.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
      >
        <RefreshCw aria-hidden="true" className={cn("size-3.5", check === "checking" && "motion-safe:animate-spin [animation-duration:600ms]")} />
        {ANSWER[check]}
      </button>
    </div>
  );
}
