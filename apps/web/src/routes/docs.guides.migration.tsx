import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/guides/migration")({
  beforeLoad: () => { throw redirect({ to: "/docs/why-dits", statusCode: 307 }); },
});
