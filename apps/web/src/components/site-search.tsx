import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { docsNavigation, aiDocsNavigation } from "@/lib/docs-nav";
import { buildSearchIndex, findPages } from "@/lib/navigation";
import type { Product } from "@/lib/products";

function PageFinder({ product, close }: { product: Product; close: () => void }) {
  const [query, setQuery] = useState("");
  const [index] = useState(() =>
    buildSearchIndex(product.nav, product.id === "ai" ? aiDocsNavigation : docsNavigation, product.id),
  );
  const results = findPages(index, query);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const statusId = useId();

  function moveFocus(event: React.KeyboardEvent, position: number) {
    if (event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey)
      return;
    const links = list.current?.querySelectorAll("a");
    if (!links?.length) return;
    if (event.key === "Enter" && position === -1) {
      event.preventDefault();
      links[0].click();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? position + 1 : position < 0 ? links.length - 1 : position - 1;
    if (next === -1) input.current?.focus();
    else links[(next + links.length) % links.length].focus();
  }

  return (
    <SheetContent
      side="top"
      initialFocus={input}
      showCloseButton={false}
      className="site-finder mx-auto max-h-[min(35rem,85dvh)] w-[calc(100%-1.5rem)] max-w-xl gap-0 overflow-hidden rounded-2xl border border-border shadow-float data-[side=top]:top-[min(12vh,6rem)]"
    >
      <SheetTitle className="sr-only">Search site</SheetTitle>
      <div className="flex items-center gap-3 px-4 py-3">
        <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <Input
          ref={input}
          type="search"
          value={query}
          placeholder="Search Dits"
          aria-label="Search pages and documentation"
          aria-describedby={statusId}
          autoComplete="off"
          className="h-11 bg-muted/60 px-3 md:text-base"
          onKeyDown={(event) => moveFocus(event, -1)}
          onChange={(event) => {
            setQuery(event.target.value);
            if (list.current) list.current.scrollTop = 0;
          }}
        />
        <SheetClose
          render={<Button variant="ghost" size="icon" className="size-11" aria-label="Close search" />}
        >
          <X aria-hidden="true" />
        </SheetClose>
      </div>
      <p id={statusId} role="status" className="px-5 pt-1 pb-2 text-sm text-muted-foreground">
        {!query.trim()
          ? "Quick links"
          : results.length
            ? results.length + (results.length === 1 ? " result" : " results")
            : "No pages found. Try “install”, “history” or “research”."}
      </p>
      {!results.length && (
        <Button
          variant="secondary"
          className="mx-5 mb-5 h-11 self-start"
          onClick={() => {
            setQuery("");
            input.current?.focus();
          }}
        >
          Clear search
        </Button>
      )}
      <ul ref={list} className="scrollbar-thin min-h-0 overflow-y-auto overscroll-contain px-2 pb-2">
        {results.map((item, i) => (
          <li key={item.href}>
            <Link
              to={item.href}
              preload={false}
              onClick={close}
              onKeyDown={(event) => moveFocus(event, i)}
              className="flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted focus-visible:bg-muted focus-visible:outline-offset-[-2px]"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-x-3 sm:flex-row sm:items-baseline sm:justify-between">
                <span className="font-medium">{item.title}</span>
                <span className="text-xs text-muted-foreground">{item.section}</span>
              </span>
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </SheetContent>
  );
}

export function SiteSearch({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcutLabel("⌘ K");
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.shiftKey || event.altKey)
        return;
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input, textarea, select, [role=dialog], [role=menu]"))
      )
        return;
      event.preventDefault();
      trigger.current?.click();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <div className="relative flex items-center xl:mr-2">
        <SheetTrigger
          ref={trigger}
          aria-label="Search site"
          aria-keyshortcuts="Control+k Meta+k"
          render={<Button variant="ghost" className="site-search-trigger" />}
        >
          <Search aria-hidden="true" />
          <span className="hidden xl:inline">Search site</span>
        </SheetTrigger>
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-3 hidden rounded-sm border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground xl:inline"
        >
          {shortcutLabel}
        </kbd>
      </div>
      <PageFinder product={product} close={() => setOpen(false)} />
    </Sheet>
  );
}
