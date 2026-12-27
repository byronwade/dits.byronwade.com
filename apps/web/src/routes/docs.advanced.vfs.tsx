import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/advanced/vfs")({
  beforeLoad: () => { throw redirect({ to: "/docs/roadmap", statusCode: 307 }); },
});
