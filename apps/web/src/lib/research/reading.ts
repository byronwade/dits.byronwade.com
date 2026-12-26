import type { Edition, Milestone, Report, Study } from "./catalog.server";

export const labels = { prefix: "Prefix", middle: "Middle", suffix: "Suffix" };
export const positions = { prefix: "at the start", middle: "halfway through", suffix: "at the end" };
export const decisions = { accepted: "Supported on this panel", rejected: "Hypothesis rejected", inconclusive: "Inconclusive" };
export const notices = { initial: "First edition", correction: "Correction", "updated-evidence": "Updated evidence", withdrawal: "Withdrawn" };
export const eventNames: Record<Milestone["kind"], string> = {
  "protocol-approval": "Protocol approved", "experiment-start": "Experiment started",
  failure: "Experiment failed", review: "Review completed", "engineering-proposal": "Engineering change proposed",
  "product-improvement": "Product change implemented", contradiction: "Conflicting evidence recorded",
  correction: "Correction recorded", "independent-verification": "Reproduction recorded",
};

export function titleOf(r: Report) {
  if (r.status === "proposed") return "Proposed question";
  if (r.status === "withdrawn") return "Withdrawn report";
  return `One byte ${positions[r.condition]}`;
}
export const url = (e: Edition) => "/research/" + e.report.id;
export const versionUrl = (e: Edition) => `${url(e)}/v/${e.version}`;
export const manifestUrl = (e: Edition) => versionUrl(e) + "/manifest.json";
export const number = (n: number) => n.toLocaleString("en-US");
export const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", {
  timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
});
export function fraction(value: string) {
  const [a, b = 1] = value.split("/").map(Number);
  return a / b;
}
export function points(value: string) {
  const v = fraction(value);
  return (v > 0 ? "+" : v < 0 ? "−" : "") + (100 * Math.abs(v)).toFixed(2) + " pp";
}
export function outcome(r: Study) {
  const values = r.panel.slice(0, -1);
  const fast = values.filter(p => p.cdc > p.fixed).length;
  const fixed = values.filter(p => p.cdc < p.fixed).length;
  const photo = fraction(r.result.photo_delta);
  const photoResult = photo > 0 ? "favored FastCDC" : photo < 0 ? "favored fixed blocks" : "was a tie";
  const tally = fast === values.length ? "FastCDC reused more bytes on all eight synthetic inputs." :
    `Fixed blocks won ${fixed} of ${values.length} synthetic pairs. FastCDC won ${fast}.`;
  return `${tally} The separate photo ${photoResult} (${points(r.result.photo_delta)}).`;
}
export function reviewed(r: Study) {
  return Boolean(r.reviewDate && r.evidence["independent-review.md"]);
}
export function disputed(r: Study) {
  return Boolean(r.milestones?.some(e => e.kind === "contradiction"));
}
