import { Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Callout } from "@/components/ui/callout";
import { generateMetadata } from "@/lib/seo";
import type { PageMetadata } from "@/lib/metadata";
import { editionsOf, lookup, studies, type Edition, type Study } from "@/lib/research/catalog";
import {
  date,
  disputed,
  eventNames,
  labels,
  notices,
  number,
  outcome,
  points,
  positions,
  reviewed,
  titleOf,
  url,
  versionUrl,
} from "@/lib/research/reading";
import { Manifest, ReadLink, ReviewLabel, Section } from "./common";
import { Context, Pairs } from "./observations";

export function reportMetadata(id: string, version?: string): PageMetadata {
  const e = lookup(id, version);
  if (!e) {
    return generateMetadata({
      title: `${id} · Dits research`,
      description: "Investigation report not found.",
      canonical: "https://dits.byronwade.com/research",
    });
  }
  const r = e.report;
  return generateMetadata({
    title: `${titleOf(r)} · ${r.id} · Dits research`,
    description:
      r.status === "completed"
        ? outcome(r)
        : "question" in r
          ? r.question
          : "This report has been withdrawn.",
    canonical: "https://dits.byronwade.com" + (version ? versionUrl(e) : url(e)),
    openGraph: { type: "article", publishedTime: e.issued, section: "Research" },
  });
}

function Methods({ r }: { r: Study }) {
  const first = r.panel[0];
  return (
    <>
      <Section title="Question and hypotheses" id="question">
        <p className="font-medium">{r.question}</p>
        <p>
          Insert one byte {positions[r.condition]} of the file. An edit can shift fixed boundaries.
          Content-defined cuts can realign, but the last partial chunk can change even when every original byte stays in place.
          This tests when the extra flexibility preserves more existing payload.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3">
          <dt className="font-mono">H₁</dt>
          <dd>{r.hypothesis}</dd>
          <dt className="font-mono">H₀</dt>
          <dd>{r.alternative}</dd>
        </dl>
      </Section>
      <Section title="Protocol and inputs" id="method">
        <p>
          Generate eight byte strings with a 32-bit linear congruential generator. At each step multiply
          by 1,664,525, add 1,013,904,223 and reduce modulo 2³². Emit the high byte. Test a repository
          photo separately. The manifest includes the seeds and original and edited SHA-256 digests.
        </p>
        <p>
          Insert <code>0x{r.editHex}</code> at{" "}
          {r.condition === "middle"
            ? "the midpoint rounded down"
            : r.condition === "prefix"
              ? "offset zero"
              : "the original length"}
          . Split each pair using both methods. Count an edited chunk every time it appears if its exact bytes occur in the original chunks.
          Require matching streamed and in-memory traces, the reference vector and full byte accounting.
        </p>
        <Context study={r} />
        <figure className="space-y-3 rounded-xl bg-muted/60 p-5">
          <figcaption className="font-medium">Paired difference for each input</figcaption>
          <div
            className="font-mono text-sm leading-7"
            aria-label="FastCDC reused bytes minus fixed reused bytes, divided by edited bytes"
          >
            Δ = (FastCDC reused bytes − fixed reused bytes) / edited bytes
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            For seed {first.seed}, ({number(first.cdc)} − {number(first.fixed)}) / {number(first.length)} ={" "}
            {points(first.delta)}. One percentage point is 0.01 on this scale.
          </p>
        </figure>
        <p>
          Average the eight synthetic differences with equal weight. Support H₁ if every seven-input mean
          stays positive. Reject it if every such mean is zero or negative. Otherwise mark the result inconclusive.
        </p>
      </Section>
    </>
  );
}

function Results({ r }: { r: Study }) {
  const s = r.result;
  return (
    <>
      <Section title="Results and sensitivity" id="results">
        <p className="text-lg font-medium leading-8">{outcome(r)}</p>
        <p>
          The mean difference was <strong>{points(s.mean_delta)}</strong> (exact ratio {s.mean_delta}).
          Individual synthetic differences ranged from {s.range.map(points).join(" to ")}.
        </p>
        <Pairs report={r} />
        <p>
          The running means for two, four and eight inputs were {s.prefix_means.map(points).join(", ")}.
          Dropping one input at a time produced means from {s.leave_one_out_range.map(points).join(" to ")}.
          These are finite-panel sensitivity bounds. The selected seeds do not support a population confidence interval.
        </p>
      </Section>
      <Section title="Verification and limits" id="limits">
        {reviewed(r) ? (
          <p>
            On {date(r.reviewDate!)}, a separate computational procedure reproduced the recorded decision.
            An AI reviewer had seen the original outcome. The rerun shared the Dits core and host.
            There is no independent human or institutional attestation.
          </p>
        ) : (
          <p>This edition has no published independent reproduction.</p>
        )}
        <p>
          These simulations measure exact byte reuse. They exclude storage overhead, throughput and
          reconstruction costs. File size and contents both differ for the photo, so neither factor can be isolated.
          The comparison provides no physical validation.
        </p>
        {disputed(r) && (
          <Callout type="warning" title="Contradictory evidence">
            The conclusion is under review. See the recorded challenges below.
          </Callout>
        )}
        <h3 className="text-lg font-semibold">Conclusion</h3>
        <p>
          {s.verdict === "accepted"
            ? "FastCDC reused more bytes on average under the tested condition. The result does not establish an advantage for every modification workload."
            : s.verdict === "rejected"
              ? "The positive-mean hypothesis failed its preregistered test. These cases refute a universal advantage for FastCDC. They do not establish that fixed blocks always win."
              : "The predeclared decision rule did not distinguish the competing explanations."}
        </p>
      </Section>
    </>
  );
}

function Reproduction({ entry, study }: { entry: Edition; study: Study }) {
  return (
    <Section title="Evidence and reproduction" id="reproduce">
      <p>
        <a className="font-medium underline underline-offset-4" href={study.source.url}>
          Xia et al., USENIX ATC 2016, FastCDC
        </a>{" "}
        describes the method. The Dits implementation, inputs and measurements have their own evidence below.
      </p>
      <Manifest entry={entry} />
      <p className="text-sm leading-6">
        The public manifest contains the nine pairs of raw byte counts, inputs by digest,
        configuration and evidence references. Verify the download against this version’s SHA-256.
      </p>
      <p className="break-all font-mono text-xs text-muted-foreground">{entry.sha256}</p>
      <p>
        With the matching Dits research checkout, run the following from its root.
        The first command checks the saved evidence with Node.js. The second runs the separate offline
        verifier using Python 3.12, Rust 1.97.1 and cached locked dependencies.
        The original Git history must be available locally.
      </p>
      <pre role="region" aria-label="Offline verification commands" tabIndex={0} className="overflow-x-auto rounded-xl bg-muted p-4 font-mono text-sm leading-7">
        <code>{`node research/verify-evidence.mjs\npython -I research/evidence/independent-review.py`}</code>
      </pre>
      <details className="rounded-xl border border-border px-4">
        <summary className="cursor-pointer py-4 font-medium">Source and evidence checksums</summary>
        <dl className="divide-y divide-border">
          {[
            ["Original experimental manifest", study.manifestSha256],
            ["FastCDC paper", study.source.paperSha256],
            ...Object.entries(study.evidence).map(([key, pin]) => [key, pin.sha256]),
          ].map(([key, value]) => (
            <div key={key} className="grid gap-1 py-3 text-sm">
              <dt>{key}</dt>
              <dd className="break-all font-mono text-xs text-muted-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </Section>
  );
}

function Revisions({ current }: { current: Edition }) {
  const history = editionsOf(current.report.id);
  return (
    <Section title="Publication history" id="editions">
      <ul className="space-y-3 text-sm">
        {history.map((e) => (
          <li key={e.version}>
            <Link to={versionUrl(e)} className="font-medium underline underline-offset-4">
              Version {e.version} · {notices[e.notice]}
            </Link>
            <span className="ml-2 text-muted-foreground">{date(e.issued)}</span>
          </li>
        ))}
        {current.removed?.map((v) => (
          <li key={v.version}>
            Version {v.version} · withdrawn · {date(v.issued)}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function ReportPage({ id, version }: { id: string; version?: string }) {
  const entry = lookup(id, version);
  if (!entry) throw notFound();
  const r = entry.report;
  const latest = lookup(id)!;
  const previous = entry.version !== latest.version;
  const complete = r.status === "completed";
  const related = studies.filter((e) => e.report.id !== id);
  const events = "milestones" in r ? (r.milestones ?? []) : [];
  return (
    <article data-report-sha256={entry.sha256} className="pt-9 sm:pt-12">
      <Link to="/research" hash="investigations" className="inline-flex items-center gap-2 text-sm hover:underline">
        <ArrowLeft className="size-4" /> All investigations
      </Link>
      <div className="mb-10 mt-7 max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="font-mono">{id}</span>
          <Badge className="capitalize" variant="outline">
            {r.status}
          </Badge>
          {complete && (
            <span>
              Version {entry.version} · {date(entry.issued)}
            </span>
          )}
        </div>
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">{titleOf(r)}</h1>
        {complete && <ReviewLabel study={r} />}
        {previous && (
          <Callout title="Superseded edition" type="warning">
            <Link to={url(latest)} className="underline">
              Read the current report
            </Link>
          </Callout>
        )}
        {!previous && entry.notice === "correction" && (
          <Callout title="Corrected report" type="note">
            Earlier editions appear in the publication history.
          </Callout>
        )}
      </div>
      {r.status === "proposed" ? (
        <p className="max-w-3xl text-xl leading-9">{r.question}</p>
      ) : r.status === "withdrawn" ? (
        <>
          <p className="mb-6">The report and its downloadable evidence have been withdrawn.</p>
          <Revisions current={entry} />
        </>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-20">
          <div className="min-w-0 leading-7">
            {complete ? (
              <>
                <Methods r={r} />
                <Results r={r} />
                <Reproduction entry={entry} study={r} />
              </>
            ) : (
              <Section id="question" title="Active question">
                <p>{r.question}</p>
                <p>{r.hypothesis}</p>
              </Section>
            )}
            <Section id="translation" title="Research and engineering">
              {events.map((event, i) => (
                <div key={i}>
                  <p>
                    {eventNames[event.kind]} · {date(event.date)}
                  </p>
                  {event.evidence.map((pin) => (
                    <p className="break-all font-mono text-xs" key={pin.sha256}>
                      {pin.sha256}
                    </p>
                  ))}
                </div>
              ))}
              {!events.some((item) => item.kind === "engineering-proposal") && (
                <p>No engineering proposal is linked to this edition. Product changes require a separate benchmark and release decision.</p>
              )}
            </Section>
            <Revisions current={entry} />
          </div>
          <aside className="min-w-0">
            <div className="sticky top-24 space-y-8">
              {complete && (
                <nav aria-label="On this page" className="grid gap-3 text-sm">
                  <h2 className="font-semibold">{labels[r.condition]} insertion</h2>
                  {Object.entries({
                    question: "Question",
                    method: "Protocol",
                    results: "Results",
                    limits: "Verification and limits",
                    reproduce: "Reproduce",
                    editions: "Editions",
                  }).map(([anchor, label]) => (
                    <a key={anchor} className="text-muted-foreground hover:text-foreground" href={"#" + anchor}>
                      {label}
                    </a>
                  ))}
                </nav>
              )}
              {related.length > 0 && (
                <div className="grid gap-3 text-sm">
                  <h2 className="font-semibold">Related investigations</h2>
                  {related.map((e) => (
                    <ReadLink key={e.report.id} href={url(e)}>
                      {titleOf(e.report)}
                    </ReadLink>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </article>
  );
}
