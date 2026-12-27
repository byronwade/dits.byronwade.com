import { toHead } from "@/lib/metadata";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import type { PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Dits for AI Research — Models, Datasets & Derivation",
  description:
    "A Dits research track exploring exact history and reproducible derivation for model, dataset, and scientific artifacts. Not a separate shipped product.",
  keywords: [
    "model weight versioning",
    "checkpoint deduplication",
    "dataset version control",
    "research data versioning",
    "content-addressed storage",
    "AI infrastructure research",
    "dits for ai",
  ],
  openGraph: {
    type: "website",
    images: [{ url: "/dits-social-preview.png", width: 1280, height: 640, alt: "Dits for AI research" }],
  },
  twitter: { card: "summary_large_image" },
  robots: {
    index: false,
    follow: true,
  },
});

/**
 * AI section layout — wraps the entire `/ai` surface in `.theme-ai`, which
 * retints the shared `--brand` token (and ring/success/glows/gradients) to the
 * indigo AI accent. Every shared component (header dock, cards, CTAs) picks up
 * the accent automatically without per-component branching.
 */
function AiLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className="theme-ai">{children}</div>;
}

export const Route = createFileRoute("/ai")({
  head: () => toHead(metadata, "/ai", { canonical: false }),
  component: () => <AiLayout><Outlet /></AiLayout>,
});
