// Every tool in the comparison. Order here has no meaning: runs are shuffled
// and results are always sorted by the measured value.
import { dar, ostree } from "./added-archivers.mjs";
import { squashfs, wimlib } from "./archives.mjs";
import { hdiffpatch, linkedCopies, plainCopies, xdelta3, zstdPatch } from "./baseline.mjs";
import {
  borg, bup, desync, duplicacy, duplicati, duplicity, kopia, plakar, rdiffBackup, restic, rustic, vykar, zpaqfranz,
} from "./backup.mjs";
import { breezy, fossil, loreVcs, mercurial, oxen, subversion } from "./classic.mjs";
import { dits, ditsRelease } from "./dits.mjs";
import { dvc, git, gitAnnex, gitLfs, jujutsu, sapling } from "./git-family.mjs";

import { gat, v2 } from "./media-git.mjs";
import { darcs, gameOfTrees } from "./darcs-got.mjs";
import { hugescm, libra } from "./large-projects.mjs";
import { dvn, fvs2, furl } from "./chunk-stores.mjs";

import { layerfs } from "./layerfs.mjs";
import { kubo, kitops, xorriso, tar } from "./local-stores.mjs";

export const TOOLS = [
  dits, ditsRelease,
  git, gitLfs, gitAnnex, dvc, jujutsu, sapling,
  gat, v2, hugescm, libra, darcs, gameOfTrees,
  subversion, mercurial, breezy, fossil, oxen, loreVcs, ostree,
  restic, rustic, borg, kopia, vykar, duplicati, duplicacy, duplicity, rdiffBackup, bup, desync, plakar, zpaqfranz,
  linkedCopies, dar, wimlib, squashfs,
  layerfs, kubo, kitops, xorriso, tar,
  dvn, fvs2, furl, plainCopies,
  xdelta3, zstdPatch, hdiffpatch,
];

export const toolById = (id) => {
  const tool = TOOLS.find((t) => t.id === id);
  if (!tool) throw new Error(`unknown tool ${id}. Known: ${TOOLS.map((t) => t.id).join(", ")}`);
  return tool;
};
