import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { ContourArt, type Contour } from "@/components/contour-art";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MarketingPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className={cn("marketing min-w-0 flex-1 focus:outline-none", className)}
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function PageIntro({
  label,
  title,
  children,
  className,
  art,
}: {
  label: string;
  art?: Contour;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("site-width page-intro", art && "illustrated-intro", className)}>
      <div>
        <p className="section-label">{label}</p>
        <h1 className="display-title">{title}</h1>
        <p className="page-lede">{children}</p>
      </div>
      {art && <ContourArt shape={art} />}
    </div>
  );
}

export function TextLink({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link to={to} preload={false} className={cn("text-link", className)}>
      {children}
      <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

export function NextStep({
  title,
  children,
  to,
  action,
  other,
}: {
  title: string;
  children?: ReactNode;
  to: string;
  action: string;
  other?: { to: string; title: string };
}) {
  return (
    <section className="site-width next-step">
      <div>
        <h2 className="section-title">{title}</h2>
        {children && <p className="mt-4 max-w-xl leading-7 text-muted-foreground">{children}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button className="action-button" render={<Link to={to} preload={false} />}>
          {action}
          <ArrowRight data-icon="inline-end" />
        </Button>
        {other && <TextLink to={other.to}>{other.title}</TextLink>}
      </div>
    </section>
  );
}

export function StoryList({
  entries,
}: {
  entries: ReadonlyArray<{ title: string; description: ReactNode; status?: string }>;
}) {
  return (
    <dl className="story-list">
      {entries.map((entry) => (
        <div key={entry.title}>
          <dt>
            {entry.status && (
              <span className="mb-2 block text-sm font-medium text-muted-foreground">{entry.status}</span>
            )}
            {entry.title}
          </dt>
          <dd>{entry.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ChannelList({
  links,
}: {
  links: ReadonlyArray<{ title: string; description: string; href: string; label: string }>;
}) {
  return (
    <ul className="channel-list">
      {links.map((item) => (
        <li key={item.href}>
          <div>
            <h2 className="text-2xl font-medium tracking-tight">{item.title}</h2>
            <p className="mt-2 max-w-xl text-base leading-7 text-muted-foreground">{item.description}</p>
          </div>
          <a href={item.href} target="_blank" rel="noopener noreferrer" className="text-link w-fit">
            {item.label}
            <ArrowUpRight className="size-4" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
