import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/architecture/algorithms")({
  beforeLoad: () => { throw redirect({ to: "/docs/architecture", statusCode: 307 }); },
});
