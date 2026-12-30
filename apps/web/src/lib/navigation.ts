import type { DocLink, DocSection } from "./docs-nav";

export type Destination = DocLink & { description?: string };
export type LinkGroup = { title: string; items: Destination[] };
export type Navigation = (Destination | LinkGroup)[];

export const mediaNavigation: Navigation = [
  {
    title: "Product",
    items: [
      {
        title: "How it works",
        href: "/how-it-works",
        description: "From source files to verified history",
      },
      { title: "Why Dits", href: "/docs/why-dits", description: "Where it fits and how to evaluate it" },
      { title: "Benchmarks", href: "/benchmarks", description: "Measurements, methods and raw results" },
      { title: "Roadmap", href: "/docs/roadmap", description: "What ships today and what comes next" },
    ],
  },
  { title: "Docs", href: "/docs" },
  { title: "Playground", href: "/playground" },
  { title: "Research", href: "/research" },
  {
    title: "Resources",
    items: [
      { title: "FAQ", href: "/faq", description: "Common questions about the alpha" },
      { title: "Community", href: "/community", description: "Contribute a test or report a problem" },
      { title: "About Dits", href: "/about", description: "Why we built Dits for large assets" },
      { title: "Contact", href: "/contact", description: "Find the right project channel" },
    ],
  },
];

export const researchNavigation: Navigation = [
  { title: "Research model", href: "/ai/how-it-works" },
  { title: "Evidence gaps", href: "/ai/benchmarks" },
  { title: "Notes", href: "/ai/docs" },
  { title: "FAQ", href: "/ai/faq" },
  { title: "About", href: "/ai/about" },
  { title: "Back to Dits", href: "/" },
];

export const installLink = { title: "Install Dits", href: "/download" };
export const legalLinks = [
  { title: "License", href: "/license" },
  { title: "Privacy", href: "/privacy" },
];

export function destinations(nav: Navigation): Destination[] {
  return nav.flatMap((entry) => ("items" in entry ? entry.items : [entry]));
}

// A deep link can match both Docs and a more specific destination, e.g. Roadmap.
export function activeDestination(links: Destination[], pathname: string) {
  return links.reduce<Destination | undefined>((match, link) => {
    if (pathname !== link.href && !pathname.startsWith(link.href + "/")) return match;
    return !match || link.href.length > match.href.length ? link : match;
  }, undefined);
}

export type PageLink = DocLink & { section: string };

export function buildSearchIndex(
  nav: Navigation,
  docs: DocSection[],
  product: "media" | "ai" = "media",
): PageLink[] {
  const pages = new Map<string, PageLink>();
  function add(section: string, { href, title }: DocLink) {
    if (!pages.has(href)) pages.set(href, { href, title, section });
  }

  add("Dits", installLink);
  add("Docs", { title: "Getting started", href: "/docs/getting-started" });
  add("Docs", { title: "CLI reference", href: "/docs/cli-reference" });
  if (product === "ai") {
    add("AI research", { title: "Overview", href: "/ai" });
  } else {
    add("Dits", { title: "Playground", href: "/playground" });
    add("Product", { title: "Benchmarks", href: "/benchmarks" });
    add("Dits", { title: "Research", href: "/research" });
  }
  for (const entry of nav) {
    if ("items" in entry) entry.items.forEach((item) => add(entry.title, item));
    else add(product === "ai" ? "AI research" : "Dits", entry);
  }
  for (const section of docs) section.items.forEach((item) => add(section.title, item));
  for (const page of ["Findings", "Experiments", "Timeline", "Roadmap"]) {
    add("Research", { title: page, href: "/research/" + page.toLowerCase() });
  }
  add("Dits", { title: "Home", href: "/" });
  legalLinks.forEach((link) => add("Project", link));
  return [...pages.values()];
}

// Command names should find their guide even when the heading is a category.
const aliases: Record<string, string> = {
  "/download": "npm install macos windows linux rust build",
  "/docs/why-dits": "alternatives fit git lfs compare evaluate",
  "/docs/getting-started": "quick start first project tutorial",
  "/docs/cli/repository": "dits init status",
  "/docs/cli/files": "dits add restore commit clean archive",
  "/docs/cli/branches": "dits merge branch checkout switch rebase cherry-pick tag",
  "/docs/cli/history": "dits log show blame reflog bisect",
  "/docs/cli/remotes": "dits sync pull push serve fetch fetch-objects clone remote",
  "/docs/cli/maintenance": "dits fsck gc maintenance config repo-stats inspect-file integrity verify",
  "/docs/cli/diff": "dits diff",
  "/docs/cli/stash": "dits stash",
  "/docs/cli/audit": "dits audit audit-stats audit-export",
  "/docs/cli/locks": "dits lock unlock locks",
  "/docs/cli/storage": "dits freeze freeze-init freeze-status freeze-policy thaw",
  "/docs/cli/video":
    "dits inspect roundtrip segment assemble video-init video-add-clip video-show video-list",
  "/docs/cli/vfs": "dits mount unmount cache-stats",
  "/docs/cli/metadata": "dits meta-scan meta-show meta-list",
  "/docs/cli/dependencies": "dits dep-check dep-graph dep-list",
  "/docs/cli/proxies": "dits proxy-generate proxy-status proxy-list proxy-delete",
  "/benchmarks": "measurement storage speed performance results re-export",
  "/how-it-works": "media byte recipe experiment brightness",
  "/research/findings": "synthetic fastcdc fixed blocks study insertion byte",
  "/research/experiments": "test manifests investigations",
  "/docs/concepts/chunking": "fastcdc deduplicate",
  "/playground": "try demo browser wasm",
};

export function findPages(index: PageLink[], query: string): PageLink[] {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return index.slice(0, 7);
  const terms = normalized.split(" ");
  const matches = index.filter(({ title, href, section }) => {
    const haystack = [title, section, href, aliases[href]].join(" ").toLowerCase();
    return terms.every((word) => haystack.includes(word));
  });
  const score = ({ title, href }: PageLink) => {
    const label = title.toLowerCase();
    if (label === normalized) return 0;
    if (normalized !== "dits" && aliases[href]?.split(" ").includes(normalized.replace(/^dits /, "")))
      return 1;
    if (label.startsWith(normalized)) return 2;
    return 3;
  };
  return matches.sort((a, b) => score(a) - score(b));
}
