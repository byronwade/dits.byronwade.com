import { mkdtempSync, copyFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { has, sh, DITS } from "./contract.mjs";
import { dirSizeBytes, timed, pct } from "../metrics.mjs";

export const tool = "dits-generic", tier = "dits-generic";
export const available = () => has(DITS);

function storeSizes(repo) {
  const root = path.join(repo, ".dits");
  return { repository_bytes: dirSizeBytes(root), index_bytes: statSync(path.join(root, "index")).size };
}

// The staging index is rewritten at each commit. Count increases in its
// footprint, but never offset additions to history with freed staging space.
export function repositoryGrowth(before, after) {
  for (const { repository_bytes: total, index_bytes: index } of [before, after]) {
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(index) || index < 0 || total < index) {
      throw new Error("invalid Dits store size");
    }
  }
  const indexDelta = after.index_bytes - before.index_bytes;
  const historyDelta = (after.repository_bytes - after.index_bytes)
    - (before.repository_bytes - before.index_bytes);
  if (historyDelta < 0) throw new Error("Dits repository shrank outside the index");
  return { stored_bytes: historyDelta + Math.max(0, indexDelta), store_sizes: { before, after } };
}

export async function run({ v1, v2 }) {
  const repo = mkdtempSync(path.join(tmpdir(), "ditsg-"));
  const d = (...a) => sh(DITS, a, { cwd: repo });
  d("init");
  copyFileSync(v1, path.join(repo, "asset.bin")); d("add", "asset.bin"); d("commit", "-m", "v1");
  const before = storeSizes(repo);
  const { ms } = await timed(async () => {
    copyFileSync(v2, path.join(repo, "asset.bin")); d("add", "asset.bin"); d("commit", "-m", "v2");
  });
  const growth = repositoryGrowth(before, storeSizes(repo));
  return { ...growth, wire_bytes: growth.stored_bytes, wall_ms: ms,
    peak_rss_bytes: null, restore_ms: null, dedup_pct: pct(statSync(v2).size, growth.stored_bytes) };
}
