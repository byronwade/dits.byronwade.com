import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const pages = ["Overview", "Findings", "Experiments", "Timeline", "Roadmap"];

export function ResearchNav() {
  const path = useLocation({ select: (location) => location.pathname });
  return (
    <nav aria-label="Research" className="flex w-full flex-wrap items-center gap-x-4 text-sm sm:gap-x-7 md:w-auto">
      {pages.map((page, i) => {
        const href = i ? "/research/" + page.toLowerCase() : "/research";
        const active = path === href || (!i && path?.startsWith("/research/DITS-"));
        return (
          <Link
            key={page}
            to={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center border-b-2 py-2 transition-colors sm:py-4",
              active
                ? "border-brand font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {page}
          </Link>
        );
      })}
      {import.meta.env.DEV && (
        <a
          href="http://127.0.0.1:8765/research/operator"
          rel="noreferrer"
          className="ml-auto font-medium text-foreground hover:underline"
        >
          Local operator ↗
        </a>
      )}
    </nav>
  );
}
