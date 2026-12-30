import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { aiDocsNavigation, docsNavigation } from "../src/lib/docs-nav.ts";
import {
  activeDestination,
  buildSearchIndex,
  findPages,
  mediaNavigation,
  researchNavigation,
} from "../src/lib/navigation.ts";

const routes = JSON.parse(readFileSync(new URL("./route-contract.json", import.meta.url), "utf8"));
const links = mediaNavigation.flatMap((entry) => entry.items ?? [entry]);
const index = buildSearchIndex(mediaNavigation, docsNavigation);

test("desktop and mobile share direct, unique routes and expose the playground and research", () => {
  for (const href of ["/research", "/docs", "/playground"]) {
    assert.ok(
      mediaNavigation.some((entry) => entry.href === href),
      href,
    );
  }
  assert.equal(new Set(links.map((link) => link.href)).size, links.length);
  for (const href of [
    "/how-it-works",
    "/docs/why-dits",
    "/benchmarks",
    "/community",
    "/contact",
    "/faq",
    "/about",
  ]) {
    assert.ok(
      links.some((link) => link.href === href),
      href,
    );
  }
  for (const link of [...index, ...researchNavigation.flatMap((entry) => entry.items ?? [entry])]) {
    if (link.href.startsWith("/research")) continue;
    assert.equal(routes.find((route) => route.path === link.href)?.status, 200, link.href);
  }
});

test("the most specific segment wins without highlighting similarly named pages", () => {
  assert.equal(activeDestination(links, "/docs/roadmap/")?.href, "/docs/roadmap");
  assert.equal(activeDestination(links, "/docs/cli/files")?.href, "/docs");
  assert.equal(activeDestination(links, "/research/DITS-INV-0001/v/1")?.href, "/research");
  assert.equal(activeDestination(links, "/docs-old"), undefined);
  assert.equal(activeDestination(links, "/"), undefined);
});

test("search resolves commands and subpages, deduplicates routes and handles no matches", () => {
  assert.equal(new Set(index.map((page) => page.href)).size, index.length);
  assert.equal(findPages(index, "  Cli   ReFeRence ")[0].href, "/docs/cli-reference");
  assert.equal(findPages(index, "compare git lfs")[0].href, "/docs/why-dits");
  assert.equal(findPages(index, "install")[0].href, "/download");
  assert.ok(findPages(index, "diff").some((link) => link.href === "/docs/cli/diff"));
  assert.equal(findPages(index, "research findings")[0].href, "/research/findings");
  assert.equal(findPages(index, "no-such-page").length, 0);
  assert.ok(findPages(index, " ").length > 0);
  assert.ok(index.every((entry) => !entry.href.startsWith("/ai")));
});

test("common CLI tasks lead to a working guide", () => {
  for (const [query, href] of [
    ["dits restore", "/docs/cli/files"],
    ["commit", "/docs/cli/files"],
    ["dits fsck", "/docs/cli/maintenance"],
    ["dits tag", "/docs/cli/branches"],
    ["dits stash", "/docs/cli/stash"],
    ["dits inspect-file", "/docs/cli/maintenance"],
    ["fixed blocks", "/research/findings"],
    ["brightness", "/how-it-works"],
    ["storage speed", "/benchmarks"],
    ["dits checkout", "/docs/cli/branches"],
    ["dits init", "/docs/cli/repository"],
    ["quick start", "/docs/getting-started"],
    ["try demo", "/playground"],
  ])
    assert.equal(findPages(index, query)[0]?.href, href, query);
});

test("AI search keeps its section labels and home when navigation is copied", () => {
  const ai = buildSearchIndex([...researchNavigation], aiDocsNavigation, "ai");
  assert.equal(findPages(ai, "overview")[0].href, "/ai");
  assert.equal(findPages(ai, "evidence gaps")[0].section, "AI research");
  assert.equal(findPages(ai, "back to dits")[0].href, "/");
  for (const link of ai.filter((page) => page.href.startsWith("/ai"))) {
    assert.equal(routes.find((route) => route.path === link.href)?.status, 200, link.href);
  }
});
