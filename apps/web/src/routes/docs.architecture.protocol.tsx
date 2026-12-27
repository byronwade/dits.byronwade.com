import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/architecture/protocol")({
  beforeLoad: () => { throw redirect({ to: "/docs/roadmap", statusCode: 307 }); },
});
