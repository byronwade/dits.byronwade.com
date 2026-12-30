import { createContext, useContext } from "react";
import type { Comparison, Test, Tool } from "@/lib/comparison/data";

/** Everything the charts share: the results and what the reader has chosen. */
export interface CompareState {
  data: Comparison;
  /** "all" or one kind of work. */
  work: string;
  /** The tests that belong to it. */
  tests: Test[];
  rival: Tool;
  /** The test shown in the charts that look at one test. */
  test: Test;
  chooseWork: (work: string) => void;
  chooseRival: (id: string) => void;
  chooseTest: (id: string) => void;
}

const CompareContext = createContext<CompareState | null>(null);
export const CompareProvider = CompareContext.Provider;

export function useCompare(): CompareState {
  const state = useContext(CompareContext);
  if (!state) throw new Error("useCompare needs a CompareProvider around it");
  return state;
}
