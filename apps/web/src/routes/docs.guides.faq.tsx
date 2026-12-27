import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/guides/faq")({
  beforeLoad: () => { throw redirect({ to: "/faq", statusCode: 307 }); },
});
