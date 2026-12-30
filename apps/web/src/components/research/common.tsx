import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { generateMetadata } from "@/lib/seo";
import type { Edition, Study } from "@/lib/research/catalog";
import { decisions, disputed, manifestUrl, reviewed } from "@/lib/research/reading";

export const researchMetadata = (slug: string, title: string, description: string) =>
  generateMetadata({
    title: title + " · Dits research",
    description,
    canonical: "https://dits.byronwade.com/research" + slug,
  });

export function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="research-heading">
      <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 text-pretty text-lg leading-8 text-muted-foreground">{children}</p>
    </div>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-5 border-t border-border py-10 sm:py-14">
      <h2 className="step-title">{title}</h2>
      {children}
    </section>
  );
}

export function ReviewLabel({ study }: { study: Study }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge className="text-foreground" variant={study.result.verdict === "rejected" ? "warning" : "secondary"}>
        {decisions[study.result.verdict]}
      </Badge>
      <Badge variant="outline">{reviewed(study) ? "Computationally reproduced" : "Awaiting reproduction"}</Badge>
      {disputed(study) && <Badge className="text-foreground" variant="warning">Evidence disputed</Badge>}
    </div>
  );
}

export function Manifest({ entry }: { entry: Edition }) {
  return (
    <Button variant="outline" size="sm" render={<a href={manifestUrl(entry)} download />}>
      <Download className="size-4" aria-hidden="true" /> Download manifest
    </Button>
  );
}

export function ReadLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      className="inline-flex items-center gap-1.5 text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-brand"
      to={href}
    >
      {children}
      <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
    </Link>
  );
}
