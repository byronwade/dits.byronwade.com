import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { securityHeaders } from "../src/lib/response-headers.ts";

const base = process.argv[2] ?? "http://127.0.0.1:4173";
const routes = JSON.parse(await readFile(new URL("../tests/route-contract.json", import.meta.url), "utf8"));
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const checkHeaders = (response) => {
  for (const [name, value] of Object.entries(securityHeaders)) assert.equal(response.headers.get(name), value, `${response.url}: ${name}`);
};
assert.equal(routes.length, 107);
let home;
let redirects = 0;
for (const route of routes) {
  const response = await fetch(new URL(route.path, base), { redirect: "manual" });
  assert.equal(response.status, route.status, route.path);
  checkHeaders(response);
  if (route.redirect) {
    assert.equal(new URL(response.headers.get("Location"), base).pathname, route.redirect, route.path);
    const final = await fetch(new URL(route.path, base));
    assert.equal(final.status, 200, `${route.path}: redirect destination`);
    await final.body.cancel();
    redirects++;
  } else {
    const body = await response.text();
    assert.doesNotMatch(body, /\u00c2\u00b7|\u00e2\u20ac[\u201c\u201d]/, `${route.path}: UTF-8 punctuation`);
    if (route.path === "/") home = body;
    assert.match(body, /<html[^>]*lang="en"/, route.path);
    assert.match(body, /id="main-content"/, route.path);
    if (route.title) assert.ok(body.includes(escape(route.title)), `${route.path}: title`);
    if (route.description) assert.ok(body.includes(escape(route.description)), `${route.path}: description`);
    if (route.heading) {
      const heading = body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
      assert.equal(heading, escape(route.heading), `${route.path}: visible page heading`);
    }
    assert.equal([...body.matchAll(/<link[^>]*rel="canonical"[^>]*>/g)].length, 1, `${route.path}: exactly one canonical URL`);
    assert.match(response.headers.get("Cache-Control"), /s-maxage=3600/);
    const jsonLd = [...body.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(jsonLd.length >= 4, `${route.path}: root JSON-LD`);
    for (const [, json] of jsonLd) assert.equal(JSON.parse(json)["@context"], "https://schema.org");
    if (route.path === "/ai" || route.path.startsWith("/ai/") || /^\/docs\/(api|deployment)(\/|$)/.test(route.path)) assert.match(body, /name="robots" content="noindex, follow"/);
  }
  console.log(`${route.status} ${route.path}${route.redirect ? ` -> ${route.redirect}` : ""}`);
}
const missing = await fetch(new URL("/this-route-does-not-exist", base));
assert.equal(missing.status, 404);
checkHeaders(missing);
assert.equal(missing.headers.get("Cache-Control"), "no-store");
await missing.body.cancel();
const assets = [...new Set([...home.matchAll(/(?:src|href)="(\/assets\/[^"?]+\.(?:js|css))"/g)].map((match) => match[1]))];
assert.ok(assets.some((url) => url.endsWith(".js")));
assert.ok(assets.some((url) => url.endsWith(".css")));
const files = await readdir(new URL("../dist/client/assets/", import.meta.url));
const wasm = files.find((file) => file.endsWith(".wasm"));
assert.ok(wasm, "fingerprinted WASM asset");
assets.push(`/assets/${wasm}`);
for (const asset of assets) {
  const response = await fetch(new URL(asset, base));
  assert.equal(response.status, 200, asset);
  checkHeaders(response);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=31536000, immutable", asset);
  if (asset.endsWith(".wasm")) assert.match(response.headers.get("Content-Type"), /application\/wasm/);
  await response.body.cancel();
  console.log(`200 ${asset}`);
}
const publicChecks = [
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
  "/manifest.json",
  "/benchmarks/latest.json",
  "/benchmarks/history.json",
  "/benchmarks/packfile-durability.json",
  "/benchmarks/comparative/adapter-checks.json",
];
if (existsSync(new URL("../public/benchmarks/comparative/latest.json", import.meta.url))) {
  publicChecks.push("/benchmarks/comparative/latest.json", "/benchmarks/comparative/status.json");
}
for (const path of publicChecks) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, 200, path);
  checkHeaders(response);
  await response.body.cancel();
  console.log(`200 ${path}`);
}
console.log(`PASS: ${routes.length} routes (${redirects} preserved redirects), ${assets.length} fingerprinted assets, static metadata, JSON-LD, CSP, cache policy and 404.`);
