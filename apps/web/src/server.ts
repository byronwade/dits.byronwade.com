import startEntry from "@tanstack/react-start/server-entry";
import { applyResponseHeaders } from "@/lib/response-headers";
import { canonicalJson, catalog, lookup } from "@/lib/research/catalog.server";

const manifestPattern = /^\/research\/(DITS-INV-\d{4})\/v\/(\d+)\/manifest\.json$/;

export default {
  async fetch(request: Request, env: unknown, ctx: unknown): Promise<Response> {
    if (request.method === "GET" || request.method === "HEAD") {
      const { pathname } = new URL(request.url);
      if (pathname === "/research/catalog.json") {
        return applyResponseHeaders(
          request,
          new Response(request.method === "HEAD" ? null : canonicalJson(catalog), {
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }),
        );
      }
      const match = manifestPattern.exec(pathname);
      if (match) {
        const [, id, version] = match;
        const entry = lookup(id, version);
        if (entry?.report.status !== "completed") {
          return applyResponseHeaders(request, new Response(null, { status: 404 }));
        }
        return applyResponseHeaders(
          request,
          new Response(request.method === "HEAD" ? null : canonicalJson(entry.report), {
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Content-Disposition": `attachment; filename="${id}-v${version}.json"`,
            },
          }),
        );
      }
    }
    return (startEntry as { fetch: (req: Request, e: unknown, c: unknown) => Promise<Response> }).fetch(
      request,
      env,
      ctx,
    );
  },
};
