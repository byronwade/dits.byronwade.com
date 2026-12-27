import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai/docs/installation")({
  beforeLoad: () => { throw redirect({ to: "/docs/installation", statusCode: 307 }); },
});
