import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { loadHomeEvidence } from "@/lib/benchmarks";
import type { MediaEdits } from "@/lib/home-evidence";

const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const bytes = (value: number) => format.format(value) + " B";

export function EditComparison({ edits }: { edits: MediaEdits }) {
  return (
    <ul className="space-y-6">
      {edits.map(({ id, title, size, added, change, changeLabel }) => (
        <li key={id}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-medium">{title}</span>
            <strong className="font-mono text-lg font-medium tracking-tight tabular-nums sm:text-xl">
              {changeLabel}
            </strong>
          </div>
          <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={change < 0 ? "h-full bg-brand" : "h-full bg-muted-foreground"}
              style={{ width: Math.min(100, Math.abs(change)) + "%" }}
            />
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
            <span>Full copy {bytes(size)}</span>
            <span>Added {bytes(added)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function BenchmarksHighlights({
  evidence,
}: {
  evidence: Awaited<ReturnType<typeof loadHomeEvidence>>;
}) {
  const { example, edits, environment } = evidence;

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
                  In one generated MP4, we changed the metadata padding around 16 MiB of data. Dits kept the
                  media intact. We checked out the new file and compared every byte.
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
                    Raw MP4 test
                  </a>
                </p>
              </>
            ) : (
              <p className="reading-copy">
                The MP4 measurements are incomplete. Check the full benchmark record.
              </p>
            )}
          </div>
          {edits.length > 0 && (
            <figure className="min-w-0">
              <figcaption className="mb-6">
                <h3 className="step-title">How does it compare with a full copy?</h3>
                <p className="reading-copy">
                  Each bar shows how much more or less space a second commit used than a full copy of the
                  edited file. A fresh export can rewrite every chunk.
                </p>
              </figcaption>
              <EditComparison edits={edits} />
              <p className="evidence-source">
                Dits generic chunking · {environment.machine} · {environment.date} ·{" "}
                {environment.commit.slice(0, 12)} ·{" "}
                <a href="/benchmarks/comparative/ci-latest.json" download>
                  Raw comparisons
                </a>
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                These tests include new history and any increase in the index. The percentages use the exact
                byte counts shown above.
              </p>
            </figure>
          )}
        </div>
        <Link to="/benchmarks" className="text-link mt-6" preload={false}>
          Compare all workloads and methods <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
