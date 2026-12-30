// Version control systems that do not build on Git.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, said, topLevel, versionIn } from "./common.mjs";

export const subversion = {
  id: "svn",
  name: "Subversion",
  group: "version-control",
  site: "https://subversion.apache.org",
  license: "Apache-2.0",
  facts: {
    reuse: "Stores each new version as the difference from an earlier one",
    compression: "LZ4 by default",
    encryption: "None",
    note: "The project folder also holds a second, unmodified copy of the current version. Its makers call that a cache, and it can be switched off. It is counted separately",
  },
  version: () => versionIn(ask(["svn", "--version", "--quiet"])),
  owns: topLevel(".svn"),
  init: (ctx) => [
    cmd("svnadmin", "create", path.join(ctx.store, "repo")),
    cmd("svn", "checkout", "-q", `file://${ctx.store}/repo`, ctx.project),
  ],
  // Subversion wants to be told about removed files. A list file avoids overlong commands.
  save: (ctx, n) => {
    const gone = path.join(ctx.home, "removed.txt");
    // An @ in a name needs another @ after it, otherwise it is read as a version number.
    fs.writeFileSync(gone, ctx.removed.map((rel) => (rel.includes("@") ? `${rel}@` : rel)).join("\n"));
    return [
      // Without --no-ignore, Subversion silently skips names like *.o and *.so.
      cmd("svn", "add", "-q", "--force", "--no-ignore", "."),
      ...(ctx.removed.length ? [cmd("svn", "delete", "-q", "--force", "--targets", gone)] : []),
      cmd("svn", "commit", "-q", "-m", `v${n}`),
    ];
  },
  revision: (ctx) => ask(["svnlook", "youngest", path.join(ctx.store, "repo")], { env: ctx.env }).trim(),
  status: () => ({ steps: [cmd("svn", "status")], sawChange: said }),
  verify: (ctx) => [cmd("svnadmin", "verify", "-q", path.join(ctx.store, "repo"))],
  // The command for a clean copy of an old version. --force only allows the folder to exist already.
  restore: (ctx, n) => ({ steps: [cmd("svn", "export", "-q", "--force", "-r", ctx.revisions[n], `file://${ctx.store}/repo`, ctx.out)], root: ctx.out }),
  tidy: (ctx) => [cmd("svn", "cleanup", "--vacuum-pristines"), cmd("svnadmin", "pack", "-q", path.join(ctx.store, "repo"))],
  // First what its FAQ says about a crashed client. If the project folder is beyond that, check it out again.
  recover: (ctx) => [cmd("svn", "cleanup"), cmd("rm", "-rf", ".svn"), cmd("svn", "checkout", "-q", "--force", `file://${ctx.store}/repo`, ".")],
  space: (ctx) => ({ store: [path.join(ctx.store, "repo")], caches: [path.join(ctx.project, ".svn")] }),
};

export const mercurial = {
  id: "hg",
  name: "Mercurial",
  group: "version-control",
  site: "https://www.mercurial-scm.org",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "Stores each new version as the difference from an earlier one",
    compression: "zstd",
    encryption: "None",
    note: "Its largefiles add-on, for big binaries, keeps full copies instead, like Git LFS",
  },
  version: () => versionIn(ask(["hg", "--version", "-q"])),
  env: () => ({ HGUSER: "Bench <bench@example.invalid>", HGPLAIN: "1" }),
  owns: topLevel(".hg"),
  init: () => [cmd("hg", "init")],
  save: (_, n) => [cmd("hg", "commit", "-q", "--addremove", "-m", `v${n}`)],
  revision: (ctx) => ask(["hg", "log", "-r", ".", "-T", "{node}"], { cwd: ctx.project, env: ctx.env }).trim(),
  status: () => ({ steps: [cmd("hg", "status")], sawChange: said }),
  verify: () => [cmd("hg", "verify", "-q")],
  restore: (ctx, n) => ({ steps: [cmd("hg", "update", "-q", "--clean", "-r", ctx.revisions[n])] }),
  // The first steps of its page on damaged repositories.
  recover: () => [cmd("hg", "recover"), cmd("hg", "debugrebuildstate", "-r", "tip")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".hg")], caches: ["cache", "wcache"].map((name) => path.join(ctx.project, ".hg", name)) }),
};

export const breezy = {
  id: "breezy",
  name: "Breezy",
  group: "version-control",
  site: "https://www.breezy-vcs.org",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "Each save keeps a full, compressed copy of every changed file. What they have in common is stored once only after its storage is packed",
    compression: "zlib",
    encryption: "None",
    note: "It normally skips files over 20 MB. That limit is switched off here",
  },
  version: () => versionIn(ask(["brz", "--version"])),
  env: () => ({ BRZ_EMAIL: "Bench <bench@example.invalid>" }),
  owns: topLevel(".bzr", ".bzrignore"),
  init: (ctx) => {
    const settings = path.join(ctx.home, ".config/breezy");
    fs.mkdirSync(settings, { recursive: true });
    fs.writeFileSync(path.join(settings, "breezy.conf"), "[DEFAULT]\nadd.maximum_file_size = 0\n");
    // Its standard list would leave out names like *.o and *.so.
    fs.writeFileSync(path.join(settings, "ignore"), "");
    return [cmd("brz", "init", "-q")];
  },
  save: (_, n) => [cmd("brz", "add", "-q"), cmd("brz", "commit", "-q", "-m", `v${n}`)],
  revision: (ctx) => ask(["brz", "revno"], { cwd: ctx.project, env: ctx.env }).trim(),
  status: () => ({ steps: [cmd("brz", "status")], sawChange: said }),
  // Prints some kinds of damage but still ends with "success".
  verify: () => ({
    steps: [cmd("brz", "check")],
    check: ({ steps: [{ stdout, stderr }] }) =>
      `${stdout}\n${stderr}`.split("\n").find((line) => /mismatch|not present|missing|inconsistent|incorrect|ghost|found error|multiple expected|(unknown|unsupported) key type/i.test(line))?.slice(0, 200) ?? null,
  }),
  restore: (ctx, n) => ({ steps: [cmd("brz", "revert", "-q", "-r", ctx.revisions[n])] }),
  tidy: () => [cmd("brz", "pack", "-q", "--clean-obsolete-packs")],
  recover: () => [cmd("brz", "break-lock", "--force"), cmd("brz", "repair-workingtree"), cmd("brz", "repair-workingtree", "-r", "-1")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".bzr")] }),
};

export const fossil = {
  id: "fossil",
  name: "Fossil",
  group: "version-control",
  site: "https://fossil-scm.org",
  license: "BSD-2-Clause",
  facts: {
    reuse: "Stores older versions as differences from newer ones, inside one database file",
    compression: "zlib",
    encryption: "None",
    note: "Before it says that a save is done, it reads everything back and checks it. That takes time",
  },
  version: () => versionIn(ask(["fossil", "version"])),
  env: () => ({ FOSSIL_USER: "bench" }),
  owns: topLevel(".fslckout", ".fslckout-journal", "_FOSSIL_"),
  init: (ctx) => [
    cmd("fossil", "init", "--admin-user", "bench", path.join(ctx.store, "repo.fossil")),
    cmd("fossil", "open", "--force", path.join(ctx.store, "repo.fossil")),
  ],
  save: (_, n) => [
    cmd("fossil", "addremove", "--dotfiles"),
    cmd("fossil", "commit", "--no-warnings", "--nosign", "--nosync", "-m", `v${n}`),
  ],
  revision: (ctx) => ask(["fossil", "info"], { cwd: ctx.project, env: ctx.env }).match(/^checkout:\s+([0-9a-f]+)/m)[1],
  status: () => ({ steps: [cmd("fossil", "changes", "--differ", "--dotfiles")], sawChange: said }),
  // This command reports damage in its text but still ends with "success".
  verify: () => ({
    steps: [cmd("fossil", "test-integrity")],
    check: ({ steps }) => {
      const { stdout, stderr } = steps[0];
      return /checked:\s+0 errors/.test(stdout) && /integrity-check: ok/.test(stdout) ? null : `${stdout}${stderr}`.trim().slice(-200);
    },
  }),
  restore: (ctx, n) => ({ steps: [cmd("fossil", "checkout", "--force", ctx.revisions[n])] }),
  tidy: (ctx) => [cmd("fossil", "repack", path.join(ctx.store, "repo.fossil"))],
  space: (ctx) => ({ store: [ctx.store, path.join(ctx.project, ".fslckout")] }),
};

export const oxen = {
  id: "oxen",
  name: "Oxen",
  group: "version-control",
  site: "https://www.oxen.ai",
  license: "Apache-2.0",
  facts: {
    reuse: "Keeps every version of a changed file as a separate full copy. Unchanged files are shared",
    compression: "None",
    encryption: "None",
  },
  version: () => versionIn(ask(["oxen", "--version"])),
  env: (ctx) => ({ OXEN_CONFIG_DIR: path.join(ctx.home, "oxen") }),
  owns: topLevel(".oxen"),
  init: () => [cmd("oxen", "config", "--name", "Bench", "--email", "bench@example.invalid"), cmd("oxen", "init")],
  save: (_, n) => [cmd("oxen", "add", "."), cmd("oxen", "commit", "-m", `v${n}`)],
  revision: (ctx) => ask(["oxen", "log"], { cwd: ctx.project, env: ctx.env }).match(/commit\s+([0-9a-f]+)/i)[1],
  status: () => ({ steps: [cmd("oxen", "status")], sawChange: ({ stdout }) => !/nothing to commit/i.test(stdout) }),
  // The first command looks for missing files, the second one reads every file
  // again. Both report damage in their text but still end with "success".
  verify: () => ({
    steps: [cmd("oxen", "verify"), cmd("oxen", "fsck", "clean", "--dry-run")],
    check: ({ steps: [structure, contents] }) =>
      /No problems found/.test(structure.stdout) && /Corrupted:\s+0\b/.test(contents.stdout) && /Errors:\s+0\b/.test(contents.stdout)
        ? null : `${structure.stdout}${contents.stdout}`.trim().slice(-200),
  }),
  restore: (ctx, n) => ({ steps: [cmd("oxen", "restore", "--source", ctx.revisions[n], ".")] }),
  tidy: () => [cmd("oxen", "prune")],
  recover: () => [cmd("oxen", "fsck", "clean")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".oxen")] }),
};

const lore = (...argv) => cmd("lore", "--offline", "--no-pager", "--non-interactive", ...argv);

/** Epic Games' own version control. Saving works without its server, which is how it runs here. */
export const loreVcs = {
  id: "lore",
  name: "Lore",
  group: "version-control",
  site: "https://epicgames.github.io/lore",
  license: "MIT",
  facts: {
    reuse: "Splits files into pieces of about 64 KB at natural boundaries and stores each piece once",
    compression: "zstd, level 6",
    encryption: "None",
    note: "Its makers call it pre-stable until version 1.0. It is made to work with a server that keeps the safe copy, but can run on its own as it does here. It leaves writing to the disk to the operating system unless told otherwise",
  },
  version: () => versionIn(ask(["lore", "--version"])),
  owns: topLevel(".lore", ".loreignore"),
  init: () => [cmd("lore", "--offline", "--identity", "bench@example.invalid", "repository", "create", "bench")],
  // Without --scan it only looks at files you marked as changed by hand.
  save: (_, n) => [lore("stage", "--scan", "."), lore("commit", `v${n}`)],
  revision: (ctx) => {
    const status = ask(["lore", "--offline", "--no-pager", "status", "--revision-only"], { cwd: ctx.project, env: ctx.env });
    return `main@${status.match(/revision (\d+)/)[1]}`;
  },
  status: () => ({ steps: [lore("status", "--scan")], sawChange: ({ stdout }) => !/no tracked changes/i.test(stdout) }),
  // Warns about damaged pieces but still ends with "success".
  verify: () => ({
    steps: [lore("repository", "verify")],
    check: ({ steps: [{ stdout, stderr }] }) => `${stdout}\n${stderr}`.split("\n").find((line) => /^\[(warn|error)\]/i.test(line))?.slice(0, 200) ?? null,
  }),
  restore: (ctx, n) => ({ steps: [lore("sync", "--reset", ctx.revisions[n])] }),
  tidy: () => [lore("repository", "gc")],
  recover: () => [lore("repository", "verify", "--heal")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".lore")] }),
};
