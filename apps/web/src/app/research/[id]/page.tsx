import { all } from "@/lib/research/catalog.server";
import { ReportPage, reportMetadata } from "../report";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return all.map(e => ({ id: e.report.id }));
}

export async function generateMetadata({ params }: Props) {
  const args = await params;
  return reportMetadata(args.id);
}

export default async function Report({ params }: Props) {
  return <ReportPage {...await params} />;
}
