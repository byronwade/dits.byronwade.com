import { createServerFn } from "@tanstack/react-start";
import type { Comparison } from "./data";
import { publishedSnapshot } from "./snapshot";

let ready: Comparison | null | undefined;

/** The measured comparison, bundled into the Worker. Null until there has been a run. */
export const loadComparison = createServerFn({ method: "GET" }).handler(async (): Promise<Comparison | null> => {
  if (ready !== undefined) return ready;
  // Build the engine-only page even in a checkout without published comparisons.
  // Raw imports avoid asking TypeScript to infer a type for each measurement.
  const files = import.meta.glob<string>("../../../public/benchmarks/comparative/latest.json", {
    query: "?raw",
    import: "default",
  });
  try {
    const text = await Object.values(files)[0]?.();
    ready = text ? publishedSnapshot(JSON.parse(text)) : null;
  } catch {
    // Never render a partially written local file as a valid comparison.
    ready = null;
  }
  return ready;
});
