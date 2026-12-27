import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/guides/workflows")({
  beforeLoad: () => { throw redirect({ to: "/docs/getting-started", statusCode: 307 }); },
});
