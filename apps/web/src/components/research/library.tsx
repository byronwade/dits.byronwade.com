import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type Finding = {
  title: string;
  text: string;
  labels: string[];
  study: string;
  href: string;
  evidence: string;
};

export function Library({ items }: { items: Finding[] }) {
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const labels = ["All", ...new Set(items.flatMap((item) => item.labels))];
  const results = items.filter((item) => {
    const haystack = [item.title, item.text, item.study, ...item.labels].join(" ").toLowerCase();
    return (
      (filter === "All" || item.labels.includes(filter)) &&
      term
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((word) => haystack.includes(word))
    );
  });
  return (
    <>
      <div role="search" aria-label="Scientific findings" className="space-y-4">
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            className="h-11 pl-11"
            aria-label="Search findings"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by finding, condition or study ID"
          />
        </div>
        <div role="group" aria-label="Filter by finding type" className="flex flex-wrap gap-2">
          {labels.map((label) => (
            <Button
              key={label}
              size="sm"
              variant={filter === label ? "default" : "outline"}
              aria-pressed={filter === label}
              onClick={() => setFilter(label)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <p role="status" className="mb-4 mt-9 text-sm text-muted-foreground">
        {results.length} {results.length === 1 ? "entry" : "entries"} · Each entry links to its supporting report
      </p>
      {results.length === 0 && (
        <EmptyState
          icon={Search}
          title="No matching findings"
          description="Try a different condition, study ID or filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setTerm("");
                setFilter("All");
              }}
            >
              Clear search and filters
            </Button>
          }
        />
      )}
      <ul className="divide-y divide-border border-t border-border">
        {results.map((item) => (
          <li key={item.study + item.title} className="grid gap-5 py-7 md:grid-cols-[1fr_14rem] md:gap-12">
            <div>
              <div className="flex flex-wrap gap-2">
                {item.labels.map((label) => (
                  <Badge key={label} className="text-foreground" variant={label === "Negative" ? "warning" : "secondary"}>
                    {label}
                  </Badge>
                ))}
              </div>
              <h2 className="mt-3 text-xl font-semibold tracking-tight">
                <Link className="hover:underline hover:underline-offset-4" to={item.href}>
                  {item.title}
                </Link>
              </h2>
              <p className="mt-2 max-w-3xl leading-7 text-muted-foreground">{item.text}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm md:flex-col md:items-start md:justify-center">
              <Link className="font-mono text-xs underline underline-offset-4" to={item.href}>
                {item.study}
              </Link>
              <a
                className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                href={item.evidence}
                download
              >
                Evidence manifest
              </a>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
