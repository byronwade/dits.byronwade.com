import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/architecture/data-structures")({
  beforeLoad: () => { throw redirect({ to: "/docs/architecture", statusCode: 307 }); },
});
