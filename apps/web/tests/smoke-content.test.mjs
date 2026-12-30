import assert from "node:assert/strict";
import test from "node:test";
import { parse } from "parse5";
import { contentText, elements } from "../scripts/smoke-content.mjs";

test("proposal text decodes entities once and excludes decorative markup", () => {
  const page = parse(`
    <main>
      <a data-href="/study">Unrelated</a>
      <a href="/study" title="A > B">A &amp; <em>B</em> &lt; C? <svg aria-hidden="true"><title>Go</title></svg></a>
    </main>`);
  const links = elements(page, "a", { href: "/study" });
  assert.equal(links.length, 1);
  assert.equal(contentText(links[0]), "A & B < C?");
});

test("only the benchmark readout contributes text, even with embedded data and React comments", () => {
  const page = parse(`
    <section id="benchmarks">
      <script type="application/json">{"value":"999 ms"}</script>
      <style>strong::after { content: "888 ms" }</style>
      <template><strong>777 ms</strong></template>
      <div hidden><strong>200 ms</strong></div>
      <strong>123<!-- --> ms</strong>
    </section>`);
  const [chart] = elements(page, "section", { id: "benchmarks" });
  assert.equal(contentText(chart), "123 ms");
  assert.deepEqual(elements(chart, "strong").map(contentText), ["123 ms"]);
});
