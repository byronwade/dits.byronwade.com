// Backup tools. Most split files into pieces and store each piece once.
// Many have no "what did I change?" command. Then that test is marked as not
// supported instead of being replaced by something slower.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { at, cmd, noted, script, topLevel, versionIn, waitUntil } from "./common.mjs";

const PASSWORD = "benchmark";
const repo = (ctx) => path.join(ctx.store, "repo");
/** The save made last. Each tool has its own word for the time. */
const newest = (list) => {
  const when = (save) => Date.parse(save.time ?? save.startTime ?? save.created_at);
  return list.toSorted((a, b) => when(a) - when(b)).at(-1);
};

export const restic = {
  id: "restic",
  name: "restic",
  group: "backup",
  site: "https://restic.net",
  license: "BSD-2-Clause",
  facts: {
    reuse: "Splits files into pieces of about 1 MB at natural boundaries and stores each piece once",
    compression: "zstd",
    encryption: "Always on",
    note: "Unpacks every piece again to check it before it is written. Opening the history takes a moment on purpose, to slow down password guessing",
  },
  version: () => versionIn(ask(["restic", "version"])),
  env: (ctx) => ({
    RESTIC_REPOSITORY: repo(ctx),
    RESTIC_PASSWORD: PASSWORD,
    RESTIC_CACHE_DIR: path.join(ctx.home, "restic-cache"),
  }),
  init: () => [cmd("restic", "init", "-q")],
  save: () => [cmd("restic", "backup", "-q", ".")],
  // Its manual describes this trial run as the way to see a list of changes.
  status: () => ({ steps: [cmd("restic", "backup", "--dry-run", "--verbose=2", ".")], sawChange: ({ stdout }) => /^(new|modified) +\//m.test(stdout) }),
  revision: (ctx) => newest(JSON.parse(ask(["restic", "snapshots", "--json"], { cwd: ctx.project, env: ctx.env }))).id,
  verify: () => [cmd("restic", "check", "-q", "--read-data")],
  restore: (ctx, n) => ({ steps: [cmd("restic", "restore", "-q", ctx.revisions[n], "--target", ctx.out)], root: ctx.out }),
  tidy: () => [cmd("restic", "prune", "-q")],
  // The steps of its troubleshooting guide. Its check names the damaged files that the second step has to remove.
  recover: () => [
    cmd("restic", "unlock"),
    script("restic repair packs, for those that its check names", "damaged=$(restic check --read-data 2>&1 | sed -n 's/^restic repair packs //p'); [ -z \"$damaged\" ] || restic repair packs $damaged"),
    cmd("restic", "repair", "index"),
    cmd("restic", "repair", "snapshots", "--forget"),
  ],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, "restic-cache")] }),
};

export const rustic = {
  ...restic,
  id: "rustic",
  name: "rustic",
  site: "https://rustic.cli.rs",
  license: "Apache-2.0 or MIT",
  facts: {
    ...restic.facts,
    note: "Reads and writes restic's format. Checks every piece again before it is written",
  },
  version: () => versionIn(ask(["rustic", "--version"])),
  env: (ctx) => ({
    RUSTIC_REPOSITORY: repo(ctx),
    RUSTIC_PASSWORD: PASSWORD,
    RUSTIC_CACHE_DIR: path.join(ctx.home, "rustic-cache"),
    RUSTIC_NO_PROGRESS: "true",
    RUSTIC_LOG_LEVEL: "warn",
  }),
  init: () => [cmd("rustic", "init")],
  save: () => [cmd("rustic", "backup", ".")],
  // Told to go by size and date, like everybody else. By itself it reads all the files in full.
  status: (ctx) => ({
    steps: [cmd("rustic", "diff", "--metadata", "--no-content", "latest", ctx.project)],
    sawChange: ({ stdout }) => /^[-+MU] +"/m.test(stdout),
  }),
  revision: (ctx) => newest(JSON.parse(ask(["rustic", "snapshots", "--json"], { cwd: ctx.project, env: ctx.env })).flatMap((group) => group.snapshots ?? group[1] ?? group)).id,
  verify: () => [cmd("rustic", "check", "--read-data")],
  restore: (ctx, n) => ({ steps: [cmd("rustic", "restore", ctx.revisions[n], ctx.out)], root: ctx.out }),
  tidy: () => [cmd("rustic", "prune")],
  recover: () => [cmd("rustic", "repair", "index"), cmd("rustic", "repair", "snapshots")],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, "rustic-cache")] }),
};

/** Archive names must be unique, so saving again after a crash takes a new name. */
const archive = (ctx, n) => (ctx.retry ? `v${n}-again` : `v${n}`);

export const borg = {
  id: "borg",
  name: "BorgBackup",
  group: "backup",
  site: "https://www.borgbackup.org",
  license: "BSD-3-Clause",
  facts: {
    reuse: "Splits files into pieces of about 2 MB at natural boundaries and stores each piece once",
    compression: "LZ4",
    encryption: "On, as its quick start recommends",
    note: "Works on one processor core",
  },
  version: () => versionIn(ask(["borg", "--version"])),
  env: (ctx) => ({
    BORG_REPO: repo(ctx),
    BORG_PASSPHRASE: PASSWORD,
    BORG_BASE_DIR: path.join(ctx.home, "borg"),
    // The test computer has no network card, from which Borg makes its computer id. Its manual
    // asks for a fixed one then. Otherwise it takes its own left-over lock for somebody else's.
    BORG_HOST_ID: "bench@1",
    // The documented answer to the question that "check --repair" asks.
    BORG_CHECK_I_KNOW_WHAT_I_AM_DOING: "YES",
  }),
  init: () => [cmd("borg", "init", "--encryption=repokey")],
  save: (ctx, n) => [cmd("borg", "create", `::${archive(ctx, n)}`, ".")],
  revision: archive,
  verify: () => [cmd("borg", "check", "--verify-data")],
  restore: (ctx, n) => ({ steps: [at(ctx.out, cmd("borg", "extract", `::${ctx.revisions[n]}`))], root: ctx.out }),
  tidy: () => [cmd("borg", "compact")],
  // What its FAQ says about interrupted backups, about power outages and about a damaged cache.
  recover: () => [cmd("borg", "break-lock"), cmd("borg", "check", "--repair"), cmd("borg", "delete", "--cache-only")],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, "borg")] }),
};

export const kopia = {
  id: "kopia",
  name: "Kopia",
  group: "backup",
  site: "https://kopia.io",
  license: "Apache-2.0",
  facts: {
    reuse: "Splits files into pieces of about 4 MB at natural boundaries and stores each piece once",
    compression: "None by default",
    encryption: "Always on",
    note: "Runs its regular clean-up at the end of the first save, which counts as part of it",
  },
  version: () => versionIn(ask(["kopia", "--version"])),
  env: (ctx) => ({
    KOPIA_PASSWORD: PASSWORD,
    KOPIA_CONFIG_PATH: path.join(ctx.home, "kopia/repository.config"),
    KOPIA_CACHE_DIRECTORY: path.join(ctx.home, "kopia-cache"),
    KOPIA_LOG_DIR: path.join(ctx.home, "kopia-logs"),
    KOPIA_CHECK_FOR_UPDATES: "false",
  }),
  init: (ctx) => [cmd("kopia", "repository", "create", "filesystem", "--path", repo(ctx))],
  save: () => [cmd("kopia", "snapshot", "create", "--no-progress", ".")],
  revision: (ctx) => newest(JSON.parse(ask(["kopia", "snapshot", "list", "--json"], { cwd: ctx.project, env: ctx.env }))).id,
  verify: () => [cmd("kopia", "snapshot", "verify", "--verify-files-percent=100")],
  restore: (ctx, n) => ({ steps: [cmd("kopia", "snapshot", "restore", "--no-progress", ctx.revisions[n], ctx.out)], root: ctx.out }),
  tidy: () => [cmd("kopia", "maintenance", "run", "--full")],
  // Its page on consistency: "Look for repository files with zero size and remove them."
  recover: (ctx) => [noted("delete empty files", cmd("find", repo(ctx), "-type", "f", "-empty", "-delete"))],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, "kopia-cache"), path.join(ctx.home, "kopia-logs")] }),
};

export const bup = {
  id: "bup",
  name: "bup",
  group: "backup",
  site: "https://bup.github.io",
  license: "LGPL-2.0",
  facts: {
    reuse: "Splits files into pieces of about 8 KB at natural boundaries and stores each piece once, in Git's format",
    compression: "zlib, fastest level",
    encryption: "None",
  },
  version: () => versionIn(ask(["bup", "--version"])),
  env: (ctx) => ({
    BUP_DIR: repo(ctx),
    GIT_AUTHOR_NAME: "Bench", GIT_AUTHOR_EMAIL: "bench@example.invalid",
    GIT_COMMITTER_NAME: "Bench", GIT_COMMITTER_EMAIL: "bench@example.invalid",
  }),
  init: () => [cmd("bup", "init")],
  save: (ctx) => [cmd("bup", "index", "."), cmd("bup", "save", "-q", "-n", "bench", "--strip", ".")],
  status: () => ({
    // In one go, because every "bup index" first waits for the next full second.
    steps: [cmd("bup", "index", "-u", "-s", "-m", ".")],
    // It always lists the top folder itself.
    sawChange: ({ stdout }) => stdout.split("\n").some((line) => line.trim() && !line.endsWith(" ./")),
  }),
  // bup names saves after the time they were made, so ask for the newest one.
  revision: (ctx) => ask(["bup", "ls", "/bench"], { env: ctx.env }).split(/\s+/).filter((name) => /^\d{4}-/.test(name)).sort().at(-1),
  verify: () => [cmd("bup", "fsck"), cmd("bup", "validate-object-links")],
  restore: (ctx, n) => ({ steps: [cmd("bup", "restore", "-q", "-C", ctx.out, `/bench/${ctx.revisions[n]}/.`)], root: ctx.out }),
  tidy: () => [cmd("bup", "gc", "--unsafe")],
  // What its own messages say when the list of your files is damaged: "please --clear and reindex".
  recover: () => [cmd("bup", "index", "--clear")],
  // Its design notes: the list of your files is "really just a cache", and bloom and midx files can be made again at will.
  space: (ctx) => {
    const packs = path.join(repo(ctx), "objects/pack");
    const lookUp = fs.readdirSync(packs).filter((name) => /^(bup\.bloom|midx-.*\.midx)$/.test(name)).map((name) => path.join(packs, name));
    return { store: [repo(ctx)], caches: [...["bupindex", "bupindex.meta", "bupindex.hlink"].map((name) => path.join(repo(ctx), name)), ...lookUp] };
  },
};

export const desync = {
  id: "desync",
  name: "desync",
  group: "backup",
  site: "https://github.com/folbricht/desync",
  license: "BSD-3-Clause",
  facts: {
    reuse: "Splits files into pieces of about 64 KB at natural boundaries and stores each piece once, like casync",
    compression: "zstd",
    encryption: "None by default",
    note: "Made to deliver large files and system images. It can keep versions of a folder too, which is how it is used here",
  },
  version: () => versionIn(ask(["desync", "--version"])),
  init: (ctx) => {
    fs.mkdirSync(repo(ctx));
    return null;
  },
  save: (ctx, n) => [cmd("desync", "tar", "--index", "--store", repo(ctx), index(ctx, n), ".")],
  // Names damaged pieces but still ends with "success".
  verify: (ctx) => ({
    steps: [cmd("desync", "verify", "--store", repo(ctx))],
    check: ({ steps: [{ stdout, stderr }] }) => `${stdout}\n${stderr}`.match(/invalid chunk.*|chunk id .* does not match its hash.*/)?.[0] ?? null,
  }),
  restore: (ctx, n) => ({
    steps: [cmd("desync", "untar", "--index", "--store", repo(ctx), index(ctx, n), ctx.out)],
    root: ctx.out,
  }),
  tidy: (ctx) => [cmd("desync", "prune", "--yes", "--store", repo(ctx), ...ctx.revisions.filter(Boolean).map((n) => index(ctx, n)))],
  // Removes the damaged pieces, so that the next save writes them again.
  recover: (ctx) => [cmd("desync", "verify", "--repair", "--store", repo(ctx))],
  space: (ctx) => ({ store: [ctx.store] }),
};
const index = (ctx, n) => path.join(ctx.store, `v${n}.caidx`);

export const plakar = {
  id: "plakar",
  name: "Plakar",
  group: "backup",
  site: "https://www.plakar.io",
  license: "ISC",
  facts: {
    reuse: "Splits files into pieces of about 1 MB at natural boundaries and stores each piece once",
    compression: "LZ4",
    encryption: "On by default",
    note: "Adds up to 1 MB of random filler to every pack file it writes, so small changes look bigger than they are",
  },
  version: () => versionIn(ask(["sh", "-c", "plakar version 2>&1"])),
  env: () => ({ PLAKAR_PASSPHRASE: PASSWORD }),
  // The first command switches off its look for updates, as it says itself.
  init: (ctx) => [cmd("plakar", "-disable-security-check"), cmd("plakar", "-quiet", "at", repo(ctx), "create")],
  save: (ctx) => [cmd("plakar", "-quiet", "at", repo(ctx), "backup", "-no-progress", ".")],
  revision: (ctx) => {
    const list = ask(["plakar", "at", repo(ctx), "ls"], { cwd: ctx.project, env: ctx.env });
    return list.split("\n").filter((line) => /^\d{4}-/.test(line)).sort().at(-1).split(/\s+/)[1];
  },
  verify: (ctx) => [cmd("plakar", "-quiet", "at", repo(ctx), "check")],
  restore: (ctx, n) => ({ steps: [cmd("plakar", "-quiet", "at", repo(ctx), "restore", "-to", ctx.out, `${ctx.revisions[n]}:${ctx.project}`)], root: ctx.out }),
  tidy: (ctx) => [cmd("plakar", "-quiet", "at", repo(ctx), "maintenance")],
  // Only its list of new features names this command. There is no manual page for it yet.
  recover: (ctx) => [cmd("plakar", "-quiet", "at", repo(ctx), "repair", "-apply")],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, ".cache/plakar")] }),
};

const zpaq = (ctx) => path.join(ctx.store, "history.zpaq");
export const zpaqfranz = {
  id: "zpaqfranz",
  name: "zpaqfranz",
  group: "backup",
  site: "https://github.com/fcorbelli/zpaqfranz",
  license: "MIT",
  facts: {
    reuse: "Splits files into pieces of about 64 KB at natural boundaries and stores each piece once, all in one archive file",
    compression: "zstd",
    encryption: "None by default",
    note: "To see what changed it reads all your files in full. It has no way to go by date",
  },
  version: () => versionIn(ask(["sh", "-c", "zpaqfranz h 2>&1"])),
  init: () => null,
  save: (ctx) => [cmd("zpaqfranz", "a", zpaq(ctx), ".")],
  // Its quick start: "is the backup equal to the disk?" With -ssd it reads many files at once. Ends with 2 when they differ.
  status: (ctx) => ({
    steps: [{ ...cmd("zpaqfranz", "t", zpaq(ctx), ".", "-ssd"), ok: [0, 2] }],
    sawChange: ({ exit, stdout, stderr }) => (exit === 0 ? false : /(DIFFERENT|NOT FOUND|IN EXCESS) +:/.test(stdout + stderr) || null),
  }),
  verify: (ctx) => [cmd("zpaqfranz", "t", zpaq(ctx), "-all")],
  restore: (ctx, n) => ({ steps: [at(ctx.out, cmd("zpaqfranz", "x", zpaq(ctx), "-until", n))], root: ctx.out }),
  // Its help: "trim" cuts off a save that was not finished. Where that is not enough, its maker says to "crop"
  // back to the last good version (https://github.com/fcorbelli/zpaqfranz/issues/216).
  recover: (ctx) => [
    cmd("zpaqfranz", "trim", zpaq(ctx), "-kill"),
    script("go back to the last good version", 'zpaqfranz crop "$1" -to "$2" -until 1 -kill && mv "$2" "$1"', zpaq(ctx), path.join(ctx.store, "good.zpaq")),
  ],
  space: (ctx) => ({ store: [ctx.store] }),
};

/** Published by BorgBase, a hosting company for BorgBackup. */
export const vykar = {
  id: "vykar",
  name: "Vykar",
  group: "backup",
  site: "https://github.com/borgbase/vykar",
  license: "GPL-3.0",
  facts: {
    reuse: "Splits files into pieces of about 2 MB at natural boundaries and stores each piece once",
    compression: "zstd, unless a piece does not get smaller",
    encryption: "Always on",
  },
  version: () => versionIn(ask(["vykar", "--version"])),
  env: (ctx) => ({ VYKAR_CONFIG: path.join(ctx.home, "vykar.yaml"), VYKAR_PASSPHRASE: PASSWORD }),
  init: (ctx) => {
    const settings = `repositories:\n  - label: bench\n    url: ${repo(ctx)}\ncache_dir: ${path.join(ctx.home, "vykar-cache")}\n`;
    fs.writeFileSync(path.join(ctx.home, "vykar.yaml"), settings);
    return [cmd("vykar", "init")];
  },
  save: () => [cmd("vykar", "backup", ".")],
  revision: (ctx) => {
    const { snapshots } = find(JSON.parse(ask(["vykar", "list", "--json"], { cwd: ctx.project, env: ctx.env })), "snapshots");
    return newest(snapshots).name;
  },
  verify: () => [cmd("vykar", "check", "--verify-data")],
  restore: (ctx, n) => ({ steps: [cmd("vykar", "restore", ctx.revisions[n], ctx.out)], root: ctx.out }),
  tidy: () => [cmd("vykar", "compact")],
  recover: () => [cmd("vykar", "check", "--repair", "--yes")],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, "vykar-cache")] }),
};

const duplicatiFiles = (ctx) => ["file://" + repo(ctx), [`--passphrase=${PASSWORD}`, `--dbpath=${path.join(ctx.home, "duplicati.sqlite")}`]];
export const duplicati = {
  id: "duplicati",
  name: "Duplicati",
  group: "backup",
  site: "https://duplicati.com",
  license: "MIT, except its modules for companies",
  facts: {
    reuse: "Cuts files into equal pieces of 1 MB and stores each piece once",
    compression: "Deflate, highest level. Files that are compressed already are stored as they are",
    encryption: "On by default",
    note: "After every save it reads part of the backup again to check it. Its trial run names new and changed files, but not deleted ones",
  },
  version: () => ask(["duplicati-cli", "help"]).match(/Version:\s+(\d+(?:\.\d+)+)/)[1],
  env: (ctx) => ({
    DUPLICATI_HOME: path.join(ctx.home, "duplicati"),
    USAGEREPORTER_Duplicati_LEVEL: "none",
    AUTOUPDATER_Duplicati_SKIP_UPDATE: "1",
  }),
  init: () => null,
  save: (ctx) => {
    const [target, options] = duplicatiFiles(ctx);
    return [cmd("duplicati-cli", "backup", target, ctx.project, ...options)];
  },
  // The list file of a save is named after the second it was made.
  revision: (ctx) => {
    const last = fs.readdirSync(repo(ctx)).map((name) => name.match(/^duplicati-(\d{8}T\d{6})Z\.dlist/)?.[1]).filter(Boolean).sort().at(-1);
    const time = last.replace(/(....)(..)(..)T(..)(..)(..)/, "$1-$2-$3T$4:$5:$6Z");
    waitUntil(Date.parse(time) + 1100);
    return time;
  },
  // A trial run. It ends with 1, because nothing was uploaded. Its number of deleted files is no help:
  // when nothing was deleted, version 2.4.1.2 gives the number of all files.
  status: (ctx) => {
    const [target, options] = duplicatiFiles(ctx);
    return {
      steps: [{ ...cmd("duplicati-cli", "backup", target, ctx.project, "--dry-run", "--console-log-level=Verbose", ...options), ok: [0, 1] }],
      sawChange: ({ stdout }) => (/^ *Files changed: \d/m.test(stdout) ? /Would add (new|changed) file/.test(stdout) : null),
    };
  },
  verify: (ctx) => {
    const [target, options] = duplicatiFiles(ctx);
    return [cmd("duplicati-cli", "test", target, "all", "--full-remote-verification=true", ...options)];
  },
  restore: (ctx, n) => {
    const [target, options] = duplicatiFiles(ctx);
    return { steps: [cmd("duplicati-cli", "restore", target, "*", `--time=${ctx.revisions[n]}`, `--restore-path=${ctx.out}`, ...options)], root: ctx.out };
  },
  tidy: (ctx) => {
    const [target, options] = duplicatiFiles(ctx);
    return [cmd("duplicati-cli", "compact", target, ...options)];
  },
  recover: (ctx) => {
    const [target, options] = duplicatiFiles(ctx);
    const repair = cmd("duplicati-cli", "repair", target, ...options);
    const database = path.join(ctx.home, "duplicati.sqlite");
    // Its messages name the second and the third step, its page on the local database the last two.
    return [
      noted("duplicati-cli repair", repair),
      noted("duplicati-cli repair --rebuild-missing-dblock-files=true", cmd("duplicati-cli", "repair", target, "--rebuild-missing-dblock-files=true", ...options)),
      noted("duplicati-cli purge-broken-files", cmd("duplicati-cli", "purge-broken-files", target, ...options)),
      noted("delete its local database", cmd("rm", "-f", database, `${database}-wal`, `${database}-shm`)),
      noted("duplicati-cli repair again", repair),
    ];
  },
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, "duplicati.sqlite"), path.join(ctx.home, "duplicati")] }),
};

export const duplicacy = {
  id: "duplicacy",
  name: "Duplicacy",
  group: "backup",
  site: "https://duplicacy.com",
  license: "Source available. Free for personal use, a paid licence for companies",
  facts: {
    reuse: "Splits files into pieces of about 4 MB at natural boundaries and stores each piece once",
    compression: "LZ4",
    encryption: "None by default",
    note: "Works on one piece at a time unless told to use more threads",
  },
  version: () => ask(["duplicacy", "-h"]).match(/VERSION:\s+(\d+(?:\.\d+)+)/)[1],
  owns: topLevel(".duplicacy"),
  init: (ctx) => [cmd("duplicacy", "init", "bench", repo(ctx))],
  save: () => [cmd("duplicacy", "backup")],
  revision: (ctx) => Math.max(...fs.readdirSync(path.join(repo(ctx), "snapshots/bench")).map(Number).filter(Number.isInteger)),
  status: () => ({ steps: [cmd("duplicacy", "diff")], sawChange: ({ stdout }) => /^[*+-] /m.test(stdout) }),
  verify: () => [cmd("duplicacy", "check", "-chunks")],
  restore: (ctx, n) => ({ steps: [cmd("duplicacy", "restore", "-r", ctx.revisions[n], "-overwrite")] }),
  tidy: () => [cmd("duplicacy", "prune", "-exhaustive", "-exclusive")],
  // Its maker's guide "Fix missing chunks": clear the cache, check, remove the save that lacks something, clean up.
  recover: (ctx) => [
    noted("clear its cache", cmd("rm", "-rf", ".duplicacy/cache")),
    cmd("duplicacy", "check", "-a"),
    script("remove the newest save", `newest=$(ls -v "$1" | tail -1); [ "$newest" = 1 ] || rm -f "$1/$newest"`, path.join(repo(ctx), "snapshots/bench")),
    cmd("duplicacy", "prune", "-exhaustive", "-exclusive"),
  ],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.project, ".duplicacy")] }),
};

export const duplicity = {
  id: "duplicity",
  name: "duplicity",
  group: "backup",
  site: "https://duplicity.us",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "Saves everything once, then only the differences from the save before",
    compression: "gzip",
    encryption: "On by default, with GnuPG",
    note: "Its check rebuilds the newest version and reads every stored change on the way",
  },
  version: () => versionIn(ask(["duplicity", "--version"])),
  env: () => ({ PASSPHRASE: PASSWORD }),
  init: () => null,
  save: (ctx) => [cmd("duplicity", "backup", ".", `file://${repo(ctx)}`)],
  // A trial run that lists what the next save would add (A), change (M) and mark as deleted (D).
  status: (ctx) => ({
    steps: [cmd("duplicity", "backup", "--dry-run", "--verbosity", "info", ".", `file://${repo(ctx)}`)],
    sawChange: ({ stdout }) => (/Backup Statistics/.test(stdout) ? /^[AMD] (?!\.$)/m.test(stdout) : null),
  }),
  // Its files are named after the second of the save: duplicity-inc.<before>.to.<now>.manifest.gpg
  revision: (ctx) => {
    const last = fs.readdirSync(repo(ctx)).map((name) => name.match(/^duplicity-(?:full|inc)\..*?(\d{8}T\d{6}Z)\.manifest/)?.[1]).filter(Boolean).sort().at(-1);
    waitUntil(Date.parse(last.replace(/(....)(..)(..)T(..)(..)(..)Z/, "$1-$2-$3T$4:$5:$6Z")) + 1100);
    return last;
  },
  verify: (ctx) => [cmd("duplicity", "verify", `file://${repo(ctx)}`, ctx.project)],
  restore: (ctx, n) => ({ steps: [cmd("duplicity", "restore", "--time", ctx.revisions[n], `file://${repo(ctx)}`, ctx.out)], root: ctx.out }),
  recover: (ctx) => [cmd("duplicity", "cleanup", "--force", `file://${repo(ctx)}`)],
  space: (ctx) => ({ store: [repo(ctx)], caches: [path.join(ctx.home, ".cache/duplicity")] }),
};

const saveTimes = (ctx) =>
  ask(["rdiff-backup", "--parsable-output", "list", "increments", repo(ctx)], { env: ctx.env }).match(/^\d+/gm).map(Number).sort((a, b) => a - b);
export const rdiffBackup = {
  id: "rdiff-backup",
  name: "rdiff-backup",
  group: "backup",
  site: "https://rdiff-backup.net",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "The newest version is a plain copy of your folder. Older ones are stored as differences from it",
    compression: "gzip, for the differences only, and not for film, sound, picture and archive files",
    encryption: "None",
  },
  version: () => versionIn(ask(["rdiff-backup", "--version"])),
  init: () => null,
  save: (ctx) => [cmd("rdiff-backup", "backup", ".", repo(ctx))],
  revision: (ctx) => {
    const last = saveTimes(ctx).at(-1);
    waitUntil(last * 1000 + 1100);
    return last;
  },
  // Ends with 1 when it finds changes.
  status: (ctx) => ({
    steps: [{ ...cmd("rdiff-backup", "compare", ".", repo(ctx)), ok: [0, 1] }],
    sawChange: ({ stdout, stderr }) => (/No changes found/.test(stdout + stderr) ? false : /^(changed|new|deleted): /m.test(stdout) || null),
  }),
  // One check covers one version, so ask for each of them.
  verify: (ctx) => ctx.revisions.filter(Boolean).map((time) => cmd("rdiff-backup", "verify", "--at", time, repo(ctx))),
  restore: (ctx, n) => ({ steps: [cmd("rdiff-backup", "restore", "--at", ctx.revisions[n], repo(ctx), ctx.out)], root: ctx.out }),
  recover: (ctx) => [cmd("rdiff-backup", "regress", repo(ctx))],
  space: (ctx) => ({ store: [repo(ctx)] }),
};

/** The first object that has this key, however deep it is. */
function find(value, key) {
  if (value === null || typeof value !== "object") return null;
  if (key in value) return value;
  for (const inner of Object.values(value)) {
    const hit = find(inner, key);
    if (hit) return hit;
  }
  return null;
}
