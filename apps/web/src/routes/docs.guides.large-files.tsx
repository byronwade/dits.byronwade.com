import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/guides/large-files")({
  beforeLoad: () => { throw redirect({ to: "/docs/concepts", statusCode: 307 }); },
});
