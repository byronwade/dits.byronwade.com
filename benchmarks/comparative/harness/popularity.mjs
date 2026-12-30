// How widely each tested tool is used. This only decides who takes part: at
// least 100 stars on GitHub, or part of Debian 13 (PROTOCOL.md). It has no
// influence on any result.
//
// The stars come from GitHub's public list of projects. The versions are the ones
// Debian 13 ("trixie") ships. They only show that Debian carries the tool. The test
// uses the newest release, not this one.
export const READ_ON = "2026-12-29";

/** The GitHub project and its stars, and the version in Debian 13. A tool without either would not be in the test. */
export const POPULARITY = {
  gat: { github: "getgat-dev/gat", stars: 1025 },
  layerfs: { github: "Ephemeral-AI-Lab/layerfs", stars: 3571 },
  kubo: { github: "ipfs/kubo", stars: 17213 },
  kitops: { github: "kitops-ml/kitops", stars: 1499 },
  xorriso: { debian: "1.5.6" },
  v2: { github: "agentnativeinc/v2", stars: 859 },
  hugescm: { github: "antgroup/hugescm", stars: 134 },
  libra: { github: "libra-tools/libra", stars: 104 },
  darcs: { debian: "2.18.4" },
  "game-of-trees": { debian: "0.111" },
  git: { github: "git/git", stars: 65023, debian: "2.47.3" },
  "git-lfs": { github: "git-lfs/git-lfs", stars: 14681, debian: "3.6.1" },
  "git-annex": { debian: "10.20250416" },
  dvc: { github: "treeverse/dvc", stars: 16071 },
  jj: { github: "jj-vcs/jj", stars: 33058 },
  sapling: { github: "facebook/sapling", stars: 7293 },
  svn: { github: "apache/subversion", stars: 658, debian: "1.14.5" },
  hg: { debian: "7.0.1" },
  breezy: { github: "breezy-team/breezy", stars: 198, debian: "3.3.11" },
  fossil: { debian: "2.26" },
  oxen: { github: "Oxen-AI/Oxen", stars: 1222 },
  lore: { github: "EpicGames/lore", stars: 9583 },
  ostree: { github: "ostreedev/ostree", stars: 1726, debian: "2025.2" },
  restic: { github: "restic/restic", stars: 38323, debian: "0.18.0" },
  rustic: { github: "rustic-rs/rustic", stars: 3575 },
  borg: { github: "borgbackup/borg", stars: 14178, debian: "1.4.0" },
  kopia: { github: "kopia/kopia", stars: 15223 },
  vykar: { github: "borgbase/vykar", stars: 812 },
  duplicati: { github: "duplicati/duplicati", stars: 15381 },
  duplicacy: { github: "gilbertchen/duplicacy", stars: 5712 },
  duplicity: { debian: "3.0.4" },
  "rdiff-backup": { github: "rdiff-backup/rdiff-backup", stars: 1274, debian: "2.2.6" },
  bup: { github: "bup/bup", stars: 7380, debian: "0.33.7" },
  desync: { github: "folbricht/desync", stars: 463 },
  plakar: { github: "PlakarKorp/plakar", stars: 2515 },
  zpaqfranz: { github: "fcorbelli/zpaqfranz", stars: 528, debian: "62.2" },
  rsync: { github: "RsyncProject/rsync", stars: 5453, debian: "3.5.0" },
  dar: { github: "Edrusb/DAR", stars: 209, debian: "2.7.17" },
  wimlib: { github: "ebiggers/wimlib", stars: 236, debian: "1.14.4" },
  squashfs: { github: "plougher/squashfs-tools", stars: 948, debian: "4.6.1" },
};

/** Reference marks take no place, so the limit does not apply to them. Dits would miss it. */
export const REFERENCE = {
  tar: { debian: "1.35" },
  dvn: { github: "mgao6767/dvn", stars: 2 },
  fvs2: { github: "fvs-lab/fvs2", stars: 11 },
  furl: { github: "lobsterco/furl", stars: 2 },
  dits: { github: "byronwade/dits.byronwade.com", stars: 4 },
  xdelta3: { github: "jmacd/xdelta", stars: 1419, debian: "3.0.11" },
  "zstd-patch": { github: "facebook/zstd", stars: 28596, debian: "1.5.7" },
  hdiffpatch: { github: "sisong/HDiffPatch", stars: 2185 },
};

export const LIMIT = 100;
export const isReallyUsed = ({ stars = 0, debian }) => stars >= LIMIT || debian !== undefined;
