import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";
import { BookOpenText } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { catalog } from "@/lib/research/catalog";
import { ResearchNav } from "@/components/research/nav";

function ResearchLayout() {
  return (
    <div className="min-h-screen bg-background pt-16 text-foreground" data-research-revision={catalog.revision}>
      <Header inlineNotice />
      <main id="main-content">
        <div className="border-b border-border bg-muted/30">
          <div className="container">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-1 py-2 sm:py-0">
              <Link to="/research" className="flex items-center gap-2 py-2 text-sm font-semibold">
                <BookOpenText className="size-4 text-brand" aria-hidden="true" /> Dits research
              </Link>
              <Suspense>
                <ResearchNav />
              </Suspense>
            </div>
          </div>
        </div>
        <div className="container">
          <div className="mx-auto max-w-6xl pb-20">
            <Outlet />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute("/research")({
  component: ResearchLayout,
});
