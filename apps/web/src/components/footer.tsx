import { Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Wordmark } from "@/components/header";
import { getProduct } from "@/lib/products";
import { legalLinks } from "@/lib/navigation";

const repo = "https://github.com/byronwade/dits.byronwade.com";
const projectLinks = [
  { title: "GitHub", href: repo },
  { title: "Report an issue", href: repo + "/issues/new/choose" },
  { title: "Support guide", href: repo + "/blob/main/SUPPORT.md" },
  { title: "Research agenda", href: repo + "/blob/main/RESEARCH.md" },
];

export function Footer() {
  const product = getProduct(useLocation({ select: (location) => location.pathname }));
  return (
    <footer className="site-footer bg-muted/45">
      <div className="site-width py-12 md:py-16">
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-full lg:col-span-1">
            <Wordmark product={product} />
            <p className="mt-3 max-w-72 text-sm leading-6 text-muted-foreground">
              {product.id === "ai"
                ? "Research on model and dataset history. AI workflows are still proposals."
                : "Open-source, local-first version control for large media, game assets and code."}
            </p>
            <p className="mt-5 font-mono text-xs text-muted-foreground">v0.1.5 alpha · Apache-2.0 / MIT</p>
          </div>
          {[
            {
              title: product.id === "ai" ? "Research" : "Documentation",
              links: product.footer.documentation,
            },
            { title: "Explore", links: product.footer.resources },
            { title: "Project", links: projectLinks },
          ].map(({ title, links }) => (
            <nav aria-label={title + " links"} key={title}>
              <h2 className="mb-2 text-sm font-medium">{title}</h2>
              <ul>
                {links.map(({ title: name, href }) => (
                  <li key={href}>
                    {href.startsWith("https:") ? (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {name}
                        <ArrowUpRight aria-hidden="true" className="size-3.5" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    ) : (
                      <Link to={href} preload={false}>
                        {name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Dits</p>
          <nav aria-label="Legal" className="flex gap-5">
            {[...legalLinks, { title: "Contact", href: "/contact" }].map((item) => (
              <Link key={item.href} to={item.href} preload={false}>
                {item.title}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
