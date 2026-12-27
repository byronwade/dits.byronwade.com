import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DocsShell } from "@/components/docs-shell";

function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DocsShell>{children}</DocsShell>;
}

export const Route = createFileRoute("/docs")({
  component: () => <DocsLayout><Outlet /></DocsLayout>,
});
