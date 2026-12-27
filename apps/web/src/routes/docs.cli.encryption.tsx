import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/cli/encryption")({
  beforeLoad: () => { throw redirect({ to: "/docs/advanced/encryption", statusCode: 308 }); },
});
