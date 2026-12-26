import { canonicalJson, lookup, staticEditions } from "@/lib/research/catalog.server";

export function generateStaticParams() {
  // Also pre-render negative lookups so a proposal-only catalog remains buildable.
  return staticEditions();
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string; version: string }> }) {
  const { id, version } = await ctx.params;
  const entry = lookup(id, version);
  if (entry?.report.status !== "completed") return new Response(null, { status: 404 });
  return new Response(canonicalJson(entry.report), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${id}-v${version}.json"`,
      "Cache-Control": "no-cache",
    },
  });
}
