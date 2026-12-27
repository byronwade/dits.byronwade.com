import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/guides/backup-recovery")({
  beforeLoad: () => { throw redirect({ to: "/docs/roadmap", statusCode: 307 }); },
});
