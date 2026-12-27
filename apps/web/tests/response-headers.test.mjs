import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyResponseHeaders, securityHeaders } from "../src/lib/response-headers.ts";

test("Worker and static-asset policies preserve the same complete CSP", () => {
  const staticPolicy = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  const result = applyResponseHeaders(new Request("https://example.com/docs"), new Response("<html/>", { headers: { "Content-Type": "text/html", Vary: "Accept" } }));
  for (const [key, value] of Object.entries(securityHeaders)) {
    assert.equal(result.headers.get(key), value);
    assert.ok(staticPolicy.includes(`${key}: ${value}`));
  }
  assert.ok(result.headers.get("Content-Security-Policy").includes("'wasm-unsafe-eval'"));
  assert.ok(result.headers.get("Content-Security-Policy").includes("worker-src 'self' blob:"));
  assert.equal(result.headers.get("Vary"), "Accept");
  assert.match(staticPolicy, /\/assets\/\*\r?\n\s+! Cache-Control\r?\n\s+Cache-Control: public, max-age=31536000, immutable/);
});

test("only successful public HTML may enter shared caches", () => {
  for (const method of ["GET", "HEAD"]) {
    const result = applyResponseHeaders(new Request("https://example.com/docs", { method }), new Response(null, { headers: { "Content-Type": "text/html" } }));
    assert.equal(result.headers.get("Cache-Control"), "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
  }
  for (const [method, status, headers] of [
    ["GET", 404, { "Content-Type": "text/html" }],
    ["GET", 500, { "Content-Type": "text/html" }],
    ["POST", 200, { "Content-Type": "text/html" }],
    ["GET", 200, { "Content-Type": "application/json" }],
    ["GET", 200, { "Content-Type": "text/html", "Set-Cookie": "session=example" }],
    ["GET", 307, { Location: "/docs" }],
  ]) {
    const result = applyResponseHeaders(new Request("https://example.com/", { method }), new Response(null, { status, headers }));
    assert.equal(result.headers.get("Cache-Control"), "no-store");
    assert.equal(result.status, status);
  }
});
