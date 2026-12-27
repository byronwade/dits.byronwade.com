import { createFileRoute, notFound } from "@tanstack/react-router";
import { lookup } from "@/lib/research/catalog";
import { toHead } from "@/lib/metadata";
import { ReportPage, reportMetadata } from "@/components/research/report";

export const Route = createFileRoute("/research/$id/")({
  loader: ({ params }) => {
    if (!lookup(params.id)) throw notFound();
    return { id: params.id };
  },
  head: ({ params }) => toHead(reportMetadata(params.id), `/research/${params.id}`),
  component: function ResearchReportRoute() {
    const { id } = Route.useLoaderData();
    return <ReportPage id={id} />;
  },
});
