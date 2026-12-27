import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/benchmarks")({
  beforeLoad: () => { throw redirect({ to: "/benchmarks", statusCode: 307 }); },
});
