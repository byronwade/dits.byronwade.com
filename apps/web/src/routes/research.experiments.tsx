import { createFileRoute } from "@tanstack/react-router";
import { studies } from "@/lib/research/catalog";
import { titleOf, url } from "@/lib/research/reading";
import { toHead } from "@/lib/metadata";
import { Heading, Manifest, ReadLink, researchMetadata, ReviewLabel, Section } from "@/components/research/common";
import { Comparison, Context, Pairs } from "@/components/research/observations";
import { ReuseChart } from "@/components/research/reuse-chart";

const meta = researchMetadata(
  "/experiments",
  "Experiments",
  "Compare paired reuse measurements, inspect each input and download public manifests.",
);

function Experiments() {
  return (
    <>
      <Heading title="Experiments">
        One method cuts at fixed intervals. FastCDC chooses boundaries from the contents. After the same one-byte insertion, a positive difference means FastCDC reused more bytes. A negative difference favors fixed blocks.
      </Heading>
      {studies.length ? (
        <>
          <div className="grid items-center gap-9 pb-12 lg:grid-cols-2 lg:gap-16">
            <ReuseChart studies={studies.map(({ report }) => report)} />
            <div className="space-y-5 leading-7 text-muted-foreground">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">What counts as reuse?</h2>
              <p>
                We split the original and edited files using the same method.
                Each edited chunk counts in full if its exact bytes occurred in an original chunk.
                A repeated occurrence counts again.
              </p>
              <p>
                Each pair differs only in the chunking method. Both see the same inserted byte and position.
                The denominator is the edited length. The result measures byte reuse, leaving CPU, indexes,
                manifests and physical storage costs unmeasured.
              </p>
              <ReadLink href="/benchmarks">Product benchmarks and measurement limits</ReadLink>
            </div>
          </div>
          <Section title="How sensitive is the result?" id="comparison">
            <Comparison trials={studies} />
            <p className="max-w-3xl leading-7 text-muted-foreground">
              The omission range shows the smallest and largest seven-input mean.
              It measures sensitivity to one input. The panel has no population confidence level.
            </p>
          </Section>
          {studies.map((e) => (
            <Section key={e.report.id} id={e.report.id} title={titleOf(e.report)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ReviewLabel study={e.report} />
                <Manifest entry={e} />
              </div>
              <Pairs report={e.report} />
              <details className="rounded-xl border border-border px-4">
                <summary className="cursor-pointer py-4 text-sm font-medium">
                  Configuration, hardware and software
                </summary>
                <Context study={e.report} />
              </details>
              <ReadLink href={url(e) + "#reproduce"}>Reproduce {e.report.id}</ReadLink>
            </Section>
          ))}
        </>
      ) : (
        <p>No released experiment records are available.</p>
      )}
    </>
  );
}

export const Route = createFileRoute("/research/experiments")({
  head: () => toHead(meta, "/research/experiments"),
  component: Experiments,
});
