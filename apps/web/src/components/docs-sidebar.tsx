"use client";

import { useEffect, useRef } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { getDocsNav } from "@/lib/docs-nav";

// Nav data + types now live in lib/docs-nav.ts (a plain module shared by the
// sidebar, pager, and product/route logic). Re-export the types for any
// existing importers.
export type { DocLink, DocSection } from "@/lib/docs-nav";

interface DocsSidebarProps {
  onNavigate?: () => void;
}

export function DocsSidebar({ onNavigate }: DocsSidebarProps) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const nav = getDocsNav(pathname);

  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    const panel = sidebar.current;
    const selected = panel?.querySelector<HTMLElement>("[data-active=true]");
    if (!panel || !selected || !panel.clientHeight) return;
    const rect = selected.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
      panel.scrollTop += rect.top - bounds.top - panel.clientHeight / 3;
    }
  }, [pathname]);

  return (
    <nav
      ref={sidebar}
      aria-label="Documentation topics"
      className={cn("scrollbar-thin flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain py-7",
        onNavigate ? "px-4" : "pt-12 pr-5 pl-1")}
    >
      {nav.map((section) => (
        <div key={section.title} className="flex w-full min-w-0 flex-col">
          <div className="mb-2 px-2 text-sm font-medium tracking-tight">
            {section.title}
          </div>
          <ul className="flex w-full min-w-0 flex-col gap-0.5">
            {section.items.map((item) => (
              <li key={item.href} className="relative">
                <Link
                  to={item.href}
                  preload={false}
                  onClick={onNavigate}
                  activeOptions={{ exact: true }}
                  data-active={pathname === item.href}
                  className={cn(
                    "flex items-center gap-2 rounded-md p-2 text-left",
                    "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    "text-muted-foreground hover:bg-accent hover:text-foreground",
                    "data-[active=true]:bg-muted data-[active=true]:font-medium data-[active=true]:text-foreground",
                    "w-full text-sm leading-5",
                    onNavigate ? "min-h-11" : "min-h-9"
                  )}
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}

    </nav>
  );
}
