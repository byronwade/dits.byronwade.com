import { toHead } from "@/lib/metadata";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import type { PageMetadata as Metadata } from "@/lib/metadata";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

function DeploymentDesignLayout({ children }: { children: React.ReactNode }) {
  return children;
}

export const Route = createFileRoute("/docs/deployment")({
  head: () => toHead(metadata, "/docs/deployment", { canonical: false }),
  component: () => <DeploymentDesignLayout><Outlet /></DeploymentDesignLayout>,
});
