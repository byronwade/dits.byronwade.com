// Read server-rendered content from parse5's tree without executing page scripts.
const excluded = new Set(["head", "script", "style", "template", "noscript"]);

function* contentNodes(node) {
  if (excluded.has(node.tagName)) return;
  if (node.attrs?.some(({ name, value }) => name === "hidden" || (name === "aria-hidden" && value === "true"))) return;
  yield node;
  for (const child of node.childNodes ?? []) yield* contentNodes(child);
}

export function elements(root, tag, attributes = {}) {
  const required = Object.entries(attributes);
  return [...contentNodes(root)].filter((node) =>
    node.tagName === tag &&
    required.every(([name, value]) => node.attrs.some((attr) => attr.name === name && attr.value === value)),
  );
}

export function contentText(root) {
  return Array.from(contentNodes(root), (node) => node.nodeName === "#text" ? node.value : "").join("").trim();
}
