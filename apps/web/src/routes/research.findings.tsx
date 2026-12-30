import { createFileRoute } from "@tanstack/react-router";
import { studies } from "@/lib/research/catalog";
import { disputed, fraction, labels, manifestUrl, outcome, points, reviewed, versionUrl } from "@/lib/research/reading";
import { toHead } from "@/lib/metadata";
import { Heading, researchMetadata } from "@/components/research/common";
import { Library, type Finding } from "@/components/research/library";

const meta = researchMetadata(
  "/findings",
  "Findings",
  "Search supported and rejected hypotheses, contrary observations and limitations with links to evidence.",
);

function Findings() {
  const entries: Finding[] = [];
  for (const e of studies) {
    const r = e.report;
    const { mean_delta: mean, verdict, photo_delta: photo } = r.result;
    const label = labels[r.condition] + " insertion";
    const source = { study: r.id, evidence: manifestUrl(e) };
    const tags = verdict === "accepted" ? ["Supported"] : verdict === "rejected" ? ["Negative", "Rejected"] : ["Inconclusive"];
    if (reviewed(r)) tags.push("Reproduced");
    else tags.push("Preliminary");
    if (disputed(r)) tags.push("Contradictory");
    entries.push({
      ...source,
      href: versionUrl(e) + "#results",
      labels: tags,
      title: `${label} changed mean reuse by ${points(mean)}`,
      text: outcome(r),
    });
    if (fraction(mean) * fraction(photo) < 0) {
      entries.push({
        ...source,
        href: versionUrl(e) + "#limits",
        labels: ["Contradictory", "Limitations"],
        title: `${label} reversed the ordering on the photo`,
        text: `The separate photo differed by ${points(photo)}. Its length and contents both differ from the synthetic panel. This comparison cannot tell us which property caused the reversal.`,
      });
    }
  }
  const example = studies[0];
  if (example) {
    entries.push({
      study: example.report.id,
      href: versionUrl(example) + "#method",
      evidence: manifestUrl(example),
      labels: ["Calculation", "Limitations"],
      title: "How a byte count becomes a paired reuse difference",
      text: "Subtract reused fixed-block bytes from reused FastCDC bytes, then divide by edited length. This dimensionless ratio excludes index size, metadata and processing time. It cannot establish a net storage or performance gain.",
    });
  }
  return (
    <>
      <Heading title="Scientific findings">
        Search the published observations. Each result applies only to the files and edits in its test. A reproduction means the calculation was checked separately. Open a finding to see its scope and the underlying report.
      </Heading>
      <Library items={entries} />
    </>
  );
}

export const Route = createFileRoute("/research/findings")({
  head: () => toHead(meta, "/research/findings"),
  component: Findings,
});
