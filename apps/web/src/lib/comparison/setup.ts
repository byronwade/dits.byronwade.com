import type { AdapterChecksReport } from "../benchmarks-types.ts";

// This log records command names, including aliases like "hg" and "svn".
const names: Record<string, string> = {
  borg: "BorgBackup",
  breezy: "Breezy",
  copies: "Folder copies",
  darcs: "Darcs",
  dits: "Dits (development)",
  "dits-release": "Dits (release)",
  duplicacy: "Duplicacy",
  duplicati: "Duplicati",
  dvc: "DVC",
  fossil: "Fossil",
  fvs2: "FVS2",
  "game-of-trees": "Game of Trees",
  git: "Git",
  "git-lfs": "Git LFS",
  hdiffpatch: "HDiffPatch",
  hg: "Mercurial",
  hugescm: "HugeSCM",
  jj: "Jujutsu",
  kitops: "KitOps",
  kopia: "Kopia",
  kubo: "Kubo (IPFS)",
  layerfs: "LayerFS",
  libra: "Libra",
  lore: "Lore",
  ostree: "OSTree",
  oxen: "Oxen",
  plakar: "Plakar",
  rsync: "rsync snapshots",
  sapling: "Sapling",
  squashfs: "SquashFS",
  svn: "Subversion",
  tar: "GNU tar",
  vykar: "Vykar",
  xorriso: "GNU xorriso",
  "zstd-patch": "zstd patch",
};

interface SetupResult {
  id: string;
  name: string;
  version: string;
  passed: boolean;
  retested: boolean;
}

/** The exit code belongs to the entire batch. Check each result line instead.
 * Only accept a retest of the same version and reconcile it with the archived totals.
 */
export function setupRows(report: AdapterChecksReport): SetupResult[] {
  const rows = new Map<string, SetupResult>();
  for (const batch of report.batches) {
    const expected = new Set(batch.tools);
    for (const match of batch.output.matchAll(/^(ok|FAIL)\s+(\S+)\s+(.+?)\s{2,}\d+ steps\b/gm)) {
      const [, outcome, id, version] = match;
      const prior = rows.get(id);
      if (!expected.delete(id) || (prior && prior.version !== version)) return [];
      rows.set(id, { id, name: names[id] ?? id, version, passed: outcome === "ok", retested: Boolean(prior) });
    }
    if (expected.size) return [];
  }

  const { checked, passed, failed } = report.outcome;
  const results = Array.from(rows.values());
  if (results.length !== checked || results.filter((row) => row.passed).length !== passed ||
    failed.length !== checked - passed || results.some((row) => row.passed === failed.includes(row.id))) return [];
  return results.sort((a, b) => a.name.localeCompare(b.name, "en"));
}
