import { toHead } from "@/lib/metadata";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import type { PageMetadata as Metadata } from "@/lib/metadata";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

function ApiDesignLayout({ children }: { children: React.ReactNode }) {
  return children;
}

export const Route = createFileRoute("/docs/api")({
  head: () => toHead(metadata, "/docs/api", { canonical: false }),
  component: () => <ApiDesignLayout><Outlet /></ApiDesignLayout>,
});
