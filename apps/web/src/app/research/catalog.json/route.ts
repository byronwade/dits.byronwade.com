import { catalog, canonicalJson } from "@/lib/research/catalog.server";

export function GET() {
  return new Response(canonicalJson(catalog), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
  });
}
