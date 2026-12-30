import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { TextLink } from "@/components/marketing";
import type { ResearchDigest } from "@/lib/home-evidence";
import { decisions, points, positions } from "@/lib/research/reading";

const archive =
  "https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/";

export function RecipeExperiment() {
  return (
    <section id="recipes" className="recipe-story" aria-labelledby="recipe-heading">
      <div className="site-width chapter grid items-center gap-10 lg:grid-cols-2 lg:gap-24">
        <div className="min-w-0">
          <p className="section-label">Experimental · Media research</p>
          <h2 className="section-title" id="recipe-heading">
            What if you could send the edit itself?
          </h2>
          <p className="page-lede">
            Imagine making every frame brighter. A new export could change half the file. If both machines
            already have the original, one can describe the edit and the other can rebuild the result and
            check it byte for byte.
          </p>
          <p className="reading-copy">
            In a Dits experiment, raising brightness by 17 changed 500 GB of a 1 TB raw test movie. The
            instruction took 98 bytes. The movie repeated 16 frames, and the receiver already had the
            source. The first copy and the work of rebuilding the file still matter.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6">
            <Link to="/how-it-works" hash="media-research" className="text-link" preload={false}>
              How the trials worked <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
            <a href={archive + "Research-record.md"} className="text-link">
              Research notes <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
        <figure className="min-w-0">
          <div className="recipe-plate">
            <svg viewBox="0 0 536 154" fill="none" aria-hidden="true" preserveAspectRatio="none">
              <defs>
                <linearGradient id="recipe-ink" x1="0%" x2="100%">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.3" />
                  <stop offset="36%" stopColor="currentColor" />
                  <stop offset="66%" stopColor="var(--brand)" />
                  <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.6" />
                </linearGradient>
              </defs>
              <g stroke="url(#recipe-ink)" strokeWidth="0.85">
                {Array.from({ length: 29 }, (_, n) => (
                  <path
                    key={n}
                    d={`M0 ${n * 5 + 7} C135 ${n * 5 + 7},152 77,268 77 S401 ${147 - n * 5},536 ${147 - n * 5}`}
                  />
                ))}
              </g>
            </svg>
            <p>
              98 <span>bytes</span>
            </p>
            <span>Brightness instruction</span>
          </div>
          <dl className="recipe-details">
            <div>
              <dt>New objects, including the instruction</dt>
              <dd>2,503 B</dd>
            </div>
            <div>
              <dt>Local HTTP traffic, both directions</dt>
              <dd>3,576 B</dd>
            </div>
          </dl>
          <figcaption className="evidence-source">
            Dec 26, 2026 · Linux, Xeon Platinum 8573C · source builds 5e097d1a2917 and 03f3e461935c ·{" "}
            <a href={archive + "Dits-evidence-checkpoint.zip"}>Evidence archive</a>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export function ResearchHighlights({ entries }: { entries: ResearchDigest }) {
  const complete = entries.filter((entry) => entry.status === "completed");
  const pending = entries.filter((entry) => entry.status !== "completed");

  return (
    <section className="site-width chapter study-digest" id="research" aria-labelledby="study-heading">
      <div>
        <p className="section-label">Public research</p>
        <h2 className="section-title" id="study-heading">
          {complete.length ? "What changes when you insert a single byte?" : "Follow the investigations."}
        </h2>
        {complete.length > 0 && (
          <p className="page-lede">
            Cut a file every 64 KiB and an insertion can shift every block that follows. FastCDC chooses
            cuts from the contents, so it can find the same pieces again. We tested how much the insertion
            point matters.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-x-6">
          <TextLink to="/research">Explore the evidence</TextLink>
          <TextLink to="/research/timeline">Research timeline</TextLink>
        </div>
      </div>
      <div className="min-w-0">
        {complete.length > 0 && (
          <>
            <h3 className="step-title">Did FastCDC reuse more bytes?</h3>
            <p className="reading-copy">
              Each number is the average difference in percentage points (pp) across eight synthetic inputs.
              Positive values favor FastCDC. Negative values favor fixed blocks. The photo was tested
              separately. These figures exclude storage overhead.
            </p>
            <ul className="study-links">
              {complete.map((entry) => (
                <li key={entry.id}>
                  <Link
                    to="/research/$id/v/$version"
                    params={{ id: entry.id, version: String(entry.version) }}
                    preload={false}
                  >
                    <span>
                      <span className="font-medium">One byte {positions[entry.condition]}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {entry.disputed ? "Evidence disputed" : decisions[entry.verdict]}
                      </span>
                    </span>
                    <span className="study-difference">{points(entry.difference)}</span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        {pending.map((entry) => (
          <div className="mt-6" key={entry.id}>
            <p className="text-sm font-medium text-muted-foreground">
              {entry.status === "proposed" ? "Proposed question" : "Under investigation"} · No result yet
            </p>
            <Link
              to="/research/$id/v/$version"
              params={{ id: entry.id, version: String(entry.version) }}
              preload={false}
              className="text-link mt-1"
            >
              {entry.status === "proposed" && entry.id === "DITS-INV-0004"
                ? "Can we predict which method will reuse more of a file before we edit it?"
                : entry.question}
              <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
