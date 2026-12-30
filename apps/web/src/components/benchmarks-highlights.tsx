import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { loadHomeEvidence } from "@/lib/benchmarks";

const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const bytes = (value: number) => format.format(value) + " B";

export function BenchmarksHighlights({
  evidence,
}: {
  evidence: Awaited<ReturnType<typeof loadHomeEvidence>>;
}) {
  const { example, checkouts } = evidence;
  const slowest = checkouts && Math.max(...checkouts.rows.map((row) => row.ms));

  return (
    <section className="bg-muted/40" id="benchmarks" aria-labelledby="cost-heading">
      <div className="site-width chapter">
        <div className="grid items-start gap-10 lg:grid-cols-[0.96fr_1.04fr] lg:gap-24">
          <div>
            <p className="section-label">Local benchmarks</p>
            <h2 className="section-title" id="cost-heading">
              What does a second version cost?
            </h2>
            {example ? (
              <>
                <p className="page-lede">
                  We changed the metadata padding in a generated MP4 with 16 MiB of media data. A full copy of the edited file
                  would take {bytes(example.fileBytes)}. The media bytes stayed the same, and we verified
                  every byte of the restored file.
                </p>
                <dl className="test-readout">
                  <div>
                    <dt>New media chunks</dt>
                    <dd>{format.format(example.chunks)}</dd>
                  </div>
                  <div>
                    <dt>Object store growth</dt>
                    <dd>{bytes(example.bytes)}</dd>
                  </div>
                  <div>
                    <dt>Time to add the edit</dt>
                    <dd>{format.format(example.time)} ms</dd>
                  </div>
                </dl>
                <p className="evidence-source">
                  One run · {example.platform} {example.arch} · {example.cpu.trim()} · {example.date} ·{" "}
                  {example.commit.slice(0, 12)} ·{" "}
                  <a href="/benchmarks/latest.json" download>
                    Raw measurements
                  </a>
                </p>
              </>
            ) : (
              <p className="reading-copy">
                The MP4 measurements are incomplete. Check the full benchmark record.
              </p>
            )}
          </div>
          {checkouts ? (
            <figure className="min-w-0">
              <figcaption className="mb-8">
                <h3 className="step-title">How long does it take to switch versions?</h3>
                <p className="reading-copy">
                  We checked out a project with 200 files of 64 KiB each. Dits could leave unchanged
                  files in place. Each bar shows the average time over three runs on the same machine.
                </p>
              </figcaption>
              <ul className="space-y-6">
                {checkouts.rows.map(({ label, ms }) => (
                  <li key={label}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="font-medium">{label}</span>
                      <strong className="font-mono text-lg font-medium tracking-tight tabular-nums sm:text-xl">
                        {format.format(ms)} ms
                      </strong>
                    </div>
                    <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-brand" style={{ width: (slowest ? (ms / slowest) * 100 : 0) + "%" }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="evidence-source">
                {checkouts.machine} · {checkouts.date} · {checkouts.commit.slice(0, 12)} ·{" "}
                <a href="/benchmarks/latest.json" download>
                  Raw checkout times
                </a>
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                A small metadata change can leave the media intact. A fresh export can rewrite the
                entire file. Try both on a copy of your own project.
              </p>
            </figure>
          ) : (
            <p className="reading-copy">
              The three checkout tests are incomplete. See the full benchmark record for individual results.
            </p>
          )}
        </div>
        <Link to="/benchmarks" className="text-link mt-6" preload={false}>
          See the benchmarks and restore checks <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
