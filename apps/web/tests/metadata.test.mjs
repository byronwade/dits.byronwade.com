import test from "node:test";
import assert from "node:assert/strict";
import { toHead } from "../src/lib/metadata.ts";
import { generateMetadata, generateFAQSchema, generateBreadcrumbSchema } from "../src/lib/seo.ts";
import { safeJsonLd } from "../src/lib/safe-json-ld.ts";

const meta = (head, key) => head.meta.find((entry) => entry.name === key || entry.property === key)?.content;

test("plain and generated page metadata preserve titles, social previews and canonical URLs", () => {
  const head = toHead(generateMetadata({ title: "Example", description: "Page description", canonical: "https://dits.byronwade.com/docs/example" }), "/docs/example");
  assert.equal(head.meta[0].title, "Example | Dits");
  assert.equal(meta(head, "description"), "Page description");
  assert.equal(meta(head, "og:title"), "Example | Dits");
  assert.equal(meta(head, "twitter:image"), "https://dits.byronwade.com/dits-social-preview.png");
  assert.deepEqual(head.links, [{ rel: "canonical", href: "https://dits.byronwade.com/docs/example" }]);
  const plain = toHead({ title: "Example | Dits", description: "Plain metadata" }, "/docs/example");
  assert.equal(plain.meta[0].title, "Example | Dits");
  assert.equal(meta(plain, "description"), "Plain metadata");
  assert.deepEqual(toHead({ robots: { index: false } }, "/ai", { canonical: false }).links, []);
});

test("research and design archives remain noindex on direct and client navigation", () => {
  for (const path of ["/ai", "/ai/about", "/ai/docs", "/docs/api/rest", "/docs/deployment", "/docs/deployment/cloud"]) {
    const head = toHead(generateMetadata({ title: "Research", description: "Design" }), path);
    assert.equal(meta(head, "robots"), "noindex, follow");
    assert.match(meta(head, "googlebot"), /^noindex, follow/);
  }
  assert.equal(meta(toHead({}, "/docs"), "robots"), "index, follow");
  assert.equal(meta(toHead({ robots: { index: false, follow: false } }, "/private"), "robots"), "noindex, nofollow");
});

test("JSON-LD remains valid JSON and cannot close its script element", () => {
  const hostileText = "Example </script><script>alert('x')</script>";
  const schema = generateFAQSchema([{ question: hostileText, answer: "Visible answer" }]);
  const serialized = safeJsonLd(schema);
  assert.ok(!serialized.includes("<"));
  assert.deepEqual(JSON.parse(serialized), schema);
  assert.equal(schema.mainEntity[0].acceptedAnswer.text, "Visible answer");
  const breadcrumbs = generateBreadcrumbSchema([{ name: "Docs", url: "/docs" }]);
  assert.equal(breadcrumbs.itemListElement[0].item, "https://dits.byronwade.com/docs");
});
