import { createFileRoute, Link } from "@tanstack/react-router";
import { EventTimeline, type TimelineEvent } from "@/components/event-timeline";
import { catalog } from "@/lib/research/catalog";
import { date, eventNames, labels, notices, points, reviewed, titleOf, versionUrl } from "@/lib/research/reading";
import { toHead } from "@/lib/metadata";
import { Heading, researchMetadata } from "@/components/research/common";

const meta = researchMetadata(
  "/timeline",
  "Research timeline",
  "Follow Dits questions, recorded experiment decisions, reviews, releases and correction notices.",
);

type Entry = { at: string; detail: TimelineEvent };

function history() {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  const add = (key: string, at: string, detail: TimelineEvent) => {
    if (seen.has(key)) return;
    seen.add(key);
    entries.push({ at, detail });
  };
  for (const e of catalog.editions) {
    const r = e.report;
    const href = versionUrl(e);
    const link = (
      <Link className="underline underline-offset-4" to={href}>
        {r.id} · v{e.version}
      </Link>
    );
    if (r.status === "completed") {
      const name = labels[r.condition] + " insertion";
      add(r.round + "start", r.started, {
        title: `${name} · hypothesis recorded`,
        description: <>Does FastCDC reuse more bytes on average than fixed blocks? {link}</>,
      });
      add(r.round + r.manifestSha256, r.completed, {
        title: `${name} · ${
          r.result.verdict === "rejected"
            ? "negative result"
            : r.result.verdict === "accepted"
              ? "positive result"
              : "inconclusive"
        }`,
        tone: r.result.verdict === "rejected" ? "warning" : "neutral",
        description: (
          <>
            The panel difference was {points(r.result.mean_delta)}. The separate photo measured{" "}
            {points(r.result.photo_delta)}. {link}
          </>
        ),
      });
      if (reviewed(r) && r.reviewDate) {
        add(r.round + "review", r.reviewDate, {
          title: `${name} · computational review`,
          description: (
            <>
              A separate procedure reproduced the recorded decision using the same core and host. {link}
            </>
          ),
        });
      }
    }
    if ("milestones" in r) {
      for (const m of r.milestones ?? []) {
        add(JSON.stringify(m) + r.id, m.date, {
          title: eventNames[m.kind],
          description: link,
          tone: ["failure", "contradiction"].includes(m.kind) ? "warning" : "neutral",
        });
      }
    }
    add(href, e.issued, {
      title: `${titleOf(r)} · ${notices[e.notice].toLowerCase()}`,
      tone: "info",
      description: (
        <>
          {r.status === "proposed" ? r.question + " " : ""}
          {link}
        </>
      ),
    });
  }
  return entries;
}

function Timeline() {
  const entries = history();
  const days = Array.from(new Set(entries.map((e) => e.at.slice(0, 10)))).sort();
  return (
    <>
      <Heading title="Research timeline">
        Follow each question through testing, review and any later correction. A version link opens the report as it appeared then. Times use UTC. Entries with only a date are grouped separately because their exact order is unknown.
      </Heading>
      {days.map((day) => {
        const rows = entries.filter((e) => e.at.startsWith(day));
        const ordered = rows.filter((e) => e.at.length > 10).sort((a, b) => a.at.localeCompare(b.at));
        const untimed = rows.filter((e) => e.at.length === 10);
        return (
          <section key={day} className="grid gap-6 border-t border-border py-9 md:grid-cols-[14rem_1fr]">
            <h2 className="text-xl font-semibold tracking-tight">{date(day)}</h2>
            <div className="max-w-2xl">
              <EventTimeline events={ordered.map((e) => ({ ...e.detail, timestamp: e.at.slice(11, 19) + " UTC" }))} />
              {untimed.length > 0 && (
                <>
                  <h3 className="mb-5 mt-8 border-t border-border pt-6 text-sm font-medium">
                    Recorded on this date, time unavailable
                  </h3>
                  <EventTimeline events={untimed.map((e) => e.detail)} />
                </>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}

export const Route = createFileRoute("/research/timeline")({
  head: () => toHead(meta, "/research/timeline"),
  component: Timeline,
});
