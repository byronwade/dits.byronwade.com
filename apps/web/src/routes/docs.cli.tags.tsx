import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/cli/tags")({
  beforeLoad: () => { throw redirect({ to: "/docs/cli-reference", statusCode: 307 }); },
});
