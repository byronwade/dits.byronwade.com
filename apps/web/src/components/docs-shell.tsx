"use client";

import { useNavigationOverlay } from "@/lib/use-navigation-overlay";
import { useLocation } from "@tanstack/react-router";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { DocsSidebar } from "@/components/docs-sidebar";
import { DocsToc } from "@/components/docs-toc";
import { DocsPager } from "@/components/docs-pager";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { BookOpenText, ChevronDown } from "lucide-react";

/**
 * Shared documentation chrome used by both the media docs (`/docs`) and the AI
 * docs (`/ai/docs`). The sidebar, pager, and TOC are all product-aware (they
 * read the active surface from the path), so the same shell serves both trees.
 * The `label` controls the mobile bar caption.
 */
export function DocsShell({
  children,
  label = "Documentation",
}: {
  children: React.ReactNode;
  label?: string;
}) {
  const [open, setOpen] = useNavigationOverlay();
  const pathname = useLocation({ select: (location) => location.pathname });
  const isDesignArchive =
    pathname?.startsWith("/docs/api/") ||
    pathname?.startsWith("/docs/deployment") ||
    pathname === "/docs/architecture/protocol" ||
    pathname === "/docs/concepts/peer-to-peer" ||
    pathname === "/docs/cli/p2p";

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <div className="site-width flex items-center pt-4 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={<Button variant="outline" className="h-11 gap-2 rounded-lg px-3" />}
          >
            <BookOpenText aria-hidden="true" /> Browse {label.toLowerCase()}
            <ChevronDown aria-hidden="true" />
          </SheetTrigger>
          <SheetContent side="left" className="site-sheet gap-0 p-0 data-[side=left]:w-[min(100vw,22rem)]">
            <SheetHeader className="border-b border-border px-6 py-5">
              <SheetTitle className="pr-10 text-lg">{label}</SheetTitle>
            </SheetHeader>
            <DocsSidebar onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>

      <div className="site-width doc-layout flex flex-1 flex-col">
        <div
          className="flex w-full min-h-min flex-1 items-start px-0 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_224px]"
          style={
            {
              "--sidebar-width": "240px",
            } as React.CSSProperties
          }
        >
          {/* Left Sidebar - Desktop only */}
          <aside className="text-sidebar-foreground w-[var(--sidebar-width)] flex-col sticky top-16 z-30 hidden h-[calc(100svh-4rem)] bg-transparent lg:flex">
            <DocsSidebar />
          </aside>

          {/* Main Content */}
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 min-w-0 w-full focus:outline-none"
          >
            <div
              id="doc-content"
              className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col gap-6 py-8 lg:px-10 lg:py-12 xl:px-12"
            >
              {isDesignArchive && (
                <Callout type="warning" title="Design archive — not shipped">
                  This page describes a future or historical network, API, P2P,
                  or deployment surface. The current product is a local alpha;
                  only experimental trusted local or HTTP fast-forward receive
                  exists today, with no general remote sync, hosted server,
                  public API/SDK, or deployable service.
                </Callout>
              )}
              {children}
              <DocsPager />
            </div>
          </main>

          {/* Right "On this page" rail - xl and up only */}
          <aside className="hidden w-56 shrink-0 xl:block xl:self-stretch">
            <DocsToc />
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
}
