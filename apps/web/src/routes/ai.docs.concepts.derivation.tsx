import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai/docs/concepts/derivation")({
  beforeLoad: () => { throw redirect({ to: "/ai/how-it-works", statusCode: 307 }); },
});
