import { createFileRoute, notFound } from "@tanstack/react-router";
import { lookup } from "@/lib/research/catalog";
import { toHead } from "@/lib/metadata";
import { ReportPage, reportMetadata } from "@/components/research/report";

export const Route = createFileRoute("/research/$id/v/$version")({
  loader: ({ params }) => {
    if (!lookup(params.id, params.version)) throw notFound();
    return { id: params.id, version: params.version };
  },
  head: ({ params }) =>
    toHead(reportMetadata(params.id, params.version), `/research/${params.id}/v/${params.version}`),
  component: function ResearchReportVersionRoute() {
    const { id, version } = Route.useLoaderData();
    return <ReportPage id={id} version={version} />;
  },
});
