"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const pages = ["Overview", "Findings", "Experiments", "Timeline", "Roadmap"];

export function ResearchNav() {
  const path = usePathname();
  return (
    <nav aria-label="Research" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:gap-7 sm:text-sm">
      {pages.map((page, i) => {
        const href = i ? "/research/" + page.toLowerCase() : "/research";
        const active = path === href || (!i && path?.startsWith("/research/DITS-"));
        return (
          <Link key={page} href={href} aria-current={active ? "page" : undefined}
            className={cn("border-b-2 py-2 transition-colors sm:py-4", active ?
              "border-brand font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {page}
          </Link>
        );
      })}
      {process.env.NODE_ENV === "development" &&
        <a href="http://127.0.0.1:8765/research/operator" rel="noreferrer"
          className="ml-auto font-medium text-foreground hover:underline">Local operator ↗</a>}
    </nav>
  );
}
