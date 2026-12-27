import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai/docs/workflows/checkpoints")({
  beforeLoad: () => { throw redirect({ to: "/ai/docs", statusCode: 307 }); },
});
