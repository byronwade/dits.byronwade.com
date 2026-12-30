import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";
import { BookOpenText } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { catalog } from "@/lib/research/catalog";
import { ResearchNav } from "@/components/research/nav";

function ResearchLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground" data-research-revision={catalog.revision}>
      <Header />
      <main id="main-content" tabIndex={-1} className="research-layout min-w-0 focus:outline-none">
        <div className="border-b border-border">
          <div className="site-width">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-2 sm:py-0">
              <Link to="/research" className="hidden min-h-11 items-center gap-2 text-base font-medium md:flex">
                <BookOpenText className="size-4 text-brand" aria-hidden="true" /> Dits research
              </Link>
              <Suspense>
                <ResearchNav />
              </Suspense>
            </div>
          </div>
        </div>
        <div className="site-width">
          <div className="pb-20">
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
