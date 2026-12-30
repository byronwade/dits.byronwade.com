import { useNavigationOverlay } from "@/lib/use-navigation-overlay";
import { Link, useLocation } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Film,
  GitBranch,
  Mail,
  Map,
  Menu,
  Users,
  BookOpenText,
  FlaskConical,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AlphaBanner } from "@/components/alpha-banner";
import { GithubIcon } from "@/components/icons/github-icon";
import { SiteSearch } from "@/components/site-search";
import { SkipLink } from "@/components/skip-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { getProduct, type Product } from "@/lib/products";
import {
  activeDestination,
  destinations,
  installLink,
  type Destination,
  type LinkGroup,
} from "@/lib/navigation";

const icons: Record<string, typeof Film> = {
  "/docs": BookOpenText,
  "/research": FlaskConical,
  "/playground": Terminal,
  "/how-it-works": Film,
  "/docs/why-dits": GitBranch,
  "/benchmarks": ChartNoAxesCombined,
  "/docs/roadmap": Map,
  "/faq": CircleHelp,
  "/community": Users,
  "/about": BookOpen,
  "/contact": Mail,
};

export function Wordmark({ product }: { product: Product }) {
  return (
    <Link
      to={product.home}
      preload={false}
      className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-md text-[1.375rem] leading-none font-semibold tracking-[-0.055em]"
    >
      <img src="/dits-app-icon.svg" alt="" width={34} height={34} />
      <span>Dits</span>
      {product.id === "ai" && (
        <span className="sr-only sm:not-sr-only sm:text-sm sm:font-medium sm:tracking-normal sm:text-muted-foreground">
          {" "}
          AI research
        </span>
      )}
      <span className="sr-only"> homepage</span>
    </Link>
  );
}

// Keep destinations as links in the tab order. This is a disclosure in a
// navigation landmark, so it doesn't need a floating menu's focus guards.
function HeaderGroup({
  group,
  active,
  open,
  onOpenChange,
}: {
  group: LinkGroup;
  active?: Destination;
  open: boolean;
  onOpenChange: (title: string | null) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const hover = useRef(false);

  function toggle(next: boolean) {
    window.clearTimeout(timer.current);
    hover.current = false;
    onOpenChange(next ? group.title : null);
  }

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => onOpenChange(null);
    function outside(event: Event) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (root.current?.contains(document.activeElement)) trigger.current?.focus();
      close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    desktop.addEventListener("change", close);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      desktop.removeEventListener("change", close);
    };
  }, [open, onOpenChange]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function navigate(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key } = event;
    if (key !== "ArrowDown" && key !== "ArrowUp" && !(open && (key === "Home" || key === "End"))) return;
    event.preventDefault();
    const links = Array.from(event.currentTarget.querySelectorAll("a"));
    const i = links.findIndex((link) => link === document.activeElement);
    const last = links.length - 1;
    const next =
      key === "Home"
        ? 0
        : key === "End"
          ? last
          : key === "ArrowDown"
            ? (i + 1) % links.length
            : i <= 0
              ? last
              : i - 1;
    toggle(true);
    requestAnimationFrame(() => links[next]?.focus());
  }

  return (
    <Collapsible.Root
      ref={root}
      open={open}
      className="relative"
      onOpenChange={(next) => toggle(next || hover.current)}
      onKeyDown={navigate}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(timer.current);
        if (!open && !root.current?.closest("nav")?.querySelector("a:focus-visible")) {
          timer.current = window.setTimeout(() => {
            hover.current = true;
            onOpenChange(group.title);
          }, 140);
        }
      }}
      onPointerLeave={() => {
        window.clearTimeout(timer.current);
        // Escape can leave focus on the trigger before a new hover. Only
        // focus inside the list should keep a hover-open panel on screen.
        if (open && hover.current && !root.current?.querySelector("a:focus")) {
          timer.current = window.setTimeout(() => onOpenChange(null), 120);
        }
      }}
    >
      <Collapsible.Trigger
        ref={trigger}
        render={<Button variant="ghost" className="site-link group" />}
        data-current={group.items.some((item) => item === active)}
      >
        {group.title}
        <ChevronDown className="size-3.5 opacity-70 group-aria-expanded:rotate-180" aria-hidden="true" />
      </Collapsible.Trigger>
      <Collapsible.Panel
        keepMounted
        className="site-dropdown absolute top-full -left-2 w-80 pt-2"
        inert={!open}
      >
        <ul
          aria-label={group.title}
          className="scrollbar-thin max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl border border-border bg-popover p-2 text-sm text-popover-foreground shadow-float"
        >
          {group.items.map((item) => {
            const Icon = icons[item.href];
            return (
              <li key={item.href}>
                <Link
                  to={item.href}
                  preload={false}
                  activeOptions={{ exact: true }}
                  onClick={() => toggle(false)}
                  aria-current={item === active ? "page" : undefined}
                  className="flex items-center gap-3 rounded-xl p-3 hover:bg-muted focus-visible:bg-muted focus-visible:outline-offset-[-2px] aria-[current=page]:bg-muted"
                >
                  {Icon && (
                    <Icon
                      className="size-[1.125rem] shrink-0 text-muted-foreground"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    <span className="block font-medium">{item.title}</span>
                    <span className="mt-0.5 block text-xs text-foreground/75">{item.description}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

function MobileMenu({ product, active }: { product: Product; active?: Destination }) {
  const [open, setOpen] = useNavigationOverlay();
  const direct = product.nav.filter((entry) => "href" in entry);
  const groups = product.nav.filter((entry) => "items" in entry);

  function mobileLink(item: Destination) {
    const Icon = icons[item.href];
    return (
      <Link
        key={item.href}
        to={item.href}
        preload={false}
        activeOptions={{ exact: true }}
        onClick={() => setOpen(false)}
        aria-current={item === active ? "page" : undefined}
        className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-base font-medium hover:bg-muted aria-[current=page]:bg-muted"
      >
        {Icon && (
          <Icon className="size-[1.125rem] text-muted-foreground" strokeWidth={1.7} aria-hidden="true" />
        )}
        {item.title}
        {item === active && <span className="ml-auto size-2 rounded-full bg-brand" aria-hidden="true" />}
      </Link>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-11 lg:hidden"
            aria-label="Open navigation menu"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        side="right"
        className="site-sheet max-w-full gap-0 overflow-y-auto overscroll-contain px-5 pb-6 data-[side=right]:w-full data-[side=right]:sm:max-w-sm"
      >
        <SheetHeader className="px-2 py-5">
          <SheetTitle className="flex items-center gap-2 pr-10 text-xl font-semibold tracking-tight">
            <img src="/dits-app-icon.svg" width={30} height={30} alt="" />
            {product.name}
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-0.5" aria-label="Mobile navigation">
          <Button
            className="mb-3 h-12 justify-between rounded-xl px-4"
            render={<Link to={installLink.href} preload={false} onClick={() => setOpen(false)} />}
          >
            {installLink.title}
            <ArrowDownToLine aria-hidden="true" />
          </Button>
          {direct.map(mobileLink)}
          {groups.map((group) => (
            <div key={group.title} className="mt-5">
              <h3 className="mb-1 px-3 text-sm font-medium text-muted-foreground">{group.title}</h3>
              {group.items.map(mobileLink)}
            </div>
          ))}
          <a
            href="https://github.com/byronwade/dits.byronwade.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex min-h-12 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <GithubIcon className="size-4" /> GitHub
            <ArrowUpRight className="ml-auto size-4" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function Header() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const pathname = useLocation({ select: (location) => location.pathname });
  const product = getProduct(pathname);
  const active = activeDestination([...destinations(product.nav), installLink], pathname);

  return (
    <>
      <SkipLink href="#main-content">Skip to main content</SkipLink>
      <header className="site-header sticky top-0 z-50 shrink-0 bg-background/95 supports-backdrop-filter:bg-background/85 supports-backdrop-filter:backdrop-blur-xl">
        <div className="site-width flex h-16 items-center justify-between gap-2 lg:gap-5 xl:gap-9">
          <Wordmark product={product} />
          <nav aria-label="Main navigation" className="hidden items-center gap-0.5 lg:flex">
            {product.nav.map((entry) =>
              "items" in entry ? (
                <HeaderGroup
                  key={entry.title}
                  group={entry}
                  active={active}
                  open={expanded === entry.title}
                  onOpenChange={setExpanded}
                />
              ) : (
                <Link
                  key={entry.href}
                  to={entry.href}
                  preload={false}
                  activeOptions={{ exact: true }}
                  aria-current={entry === active ? "page" : undefined}
                  data-current={entry === active}
                  className="site-link"
                >
                  {entry.title}
                </Link>
              ),
            )}
          </nav>
          <div className="ml-auto flex items-center sm:gap-1">
            <SiteSearch product={product} key={pathname} />
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-11 text-muted-foreground hover:text-foreground lg:inline-flex"
              render={
                <a
                  href="https://github.com/byronwade/dits.byronwade.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View Dits on GitHub (opens in a new tab)"
                />
              }
            >
              <GithubIcon className="size-[1.125rem]" />
            </Button>
            <ThemeToggle />
            <Button
              className="site-install sm:ml-2"
              render={<Link to={installLink.href} preload={false} aria-label={installLink.title} />}
            >
              <ArrowDownToLine aria-hidden="true" className="hidden sm:block" />
              <span>
                Install<span className="hidden sm:inline"> Dits</span>
              </span>
            </Button>
            <MobileMenu product={product} active={active} key={"menu-" + pathname} />
          </div>
        </div>
      </header>
      {pathname !== "/" && pathname !== "/download" && <AlphaBanner />}
    </>
  );
}
