import { createFileRoute, Link } from "@tanstack/react-router";
import { all } from "@/lib/research/catalog";
import { decisions, points, titleOf, url } from "@/lib/research/reading";
import { toHead } from "@/lib/metadata";
import { Heading, researchMetadata } from "@/components/research/common";
import { priorities } from "@/components/research/priorities";

const meta = researchMetadata(
  "/roadmap",
  "Scientific roadmap",
  "The five long-term priorities of Dits, open questions, measurement limits and related approved work.",
);

function Roadmap() {
  return (
    <>
      <Heading title="Scientific roadmap">
        These five priorities explain which questions the project investigates and what evidence could answer them. Each next step describes missing evidence. Product plans and release decisions are separate.
      </Heading>
      {priorities.map((p, i) => {
        const links = i === 1 ? all.filter((e) => e.report.status !== "withdrawn") : [];
        const active = links.filter((e) => e.report.status === "active").length;
        return (
          <section
            id={`priority-${i + 1}`}
            key={p.title}
            className="grid scroll-mt-20 gap-6 border-t border-border py-10 lg:grid-cols-[1fr_1.65fr] lg:gap-16"
          >
            <div>
              <span className="font-mono text-sm text-muted-foreground">Priority 0{i + 1}</span>
              <h2 className="mt-3 max-w-sm text-balance text-2xl font-semibold tracking-tight sm:text-3xl">{p.title}</h2>
              <p className="mt-4 text-sm text-muted-foreground">{active} active investigations in the public record</p>
            </div>
            <div>
              <dl className="space-y-5">
                {[
                  ["Objective", p.objective],
                  ["Known limit", p.limit],
                  ["Open question", p.question],
                  ["Next milestone", p.next],
                ].map(([label, text]) => (
                  <div key={label}>
                    <dt className="font-medium">{label}</dt>
                    <dd className="mt-1 leading-7 text-muted-foreground">{text}</dd>
                  </div>
                ))}
              </dl>
              <h3 className="mb-2 mt-6 font-medium">Related work</h3>
              {links.length ? (
                <ul className="space-y-3 text-sm leading-6">
                  {links.map((e) => (
                    <li key={e.report.id}>
                      <Link className="font-medium underline underline-offset-4" to={url(e)}>
                        {e.report.id}
                      </Link>{" "}
                      {e.report.status === "completed"
                        ? `${titleOf(e.report)} · ${decisions[e.report.result.verdict]} (${points(e.report.result.mean_delta)})`
                        : "question" in e.report && `${e.report.status} · ${e.report.question}`}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No released investigation or finding in this area yet.</p>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}

export const Route = createFileRoute("/research/roadmap")({
  head: () => toHead(meta, "/research/roadmap"),
  component: Roadmap,
});
