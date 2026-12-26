import { staticEditions } from "@/lib/research/catalog.server";
import { ReportPage, reportMetadata } from "../../../report";

type Props = { params: Promise<{ id: string; version: string }> };

export function generateStaticParams() {
  return staticEditions();
}

export async function generateMetadata({ params }: Props) {
  const args = await params;
  return reportMetadata(args.id, args.version);
}

export default async function Report({ params }: Props) {
  return <ReportPage {...await params} />;
}
