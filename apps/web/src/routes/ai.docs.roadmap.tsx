import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai/docs/roadmap")({
  beforeLoad: () => { throw redirect({ to: "/docs/roadmap", statusCode: 307 }); },
});
