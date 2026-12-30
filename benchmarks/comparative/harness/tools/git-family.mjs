// Git and the tools built on top of it.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, GIT_IDENTITY, isLargeFileType, LARGE_FILE_TYPES, noted, said, script, topLevel, versionIn } from "./common.mjs";

const head = (ctx) => ask(["git", "rev-parse", "HEAD"], { cwd: ctx.project, env: ctx.env }).trim();
const gitStatus = () => ({ steps: [cmd("git", "status", "--porcelain")], sawChange: said });
const gitDir = (ctx) => path.join(ctx.project, ".git");
const installed = (binary) => versionIn(ask([binary, "--version"]));

/**
 * Git names a left-over lock file and says how to remove it. Its guide "How to
 * recover a corrupted blob object" says to move the damaged object away and to
 * write the content again with `git hash-object -w`. When the newest commit
 * itself is gone, its manual points to the log of earlier positions. A power cut
 * can also leave a branch as an empty file, which stops every command until the
 * file is gone. The same log then says where the branch was.
 */
const removeLocks = noted("delete left-over lock files", cmd("find", ".git", "-name", "*.lock", "-delete"));
const removeEmptyFiles = noted("delete empty files", cmd("find", ".git/objects", ".git/refs", "-type", "f", "-empty", "-delete"));
const backToLastGood = script("take the branch back to the last good save", `git cat-file -e "HEAD^{tree}" || for id in $(tac .git/logs/HEAD | cut -d' ' -f2); do
  git cat-file -e "$id^{tree}" && git update-ref HEAD "$id" && break
done`);
const writeContentAgain = script("store the project's files again", "git ls-files -z --cached --others | xargs -0 git hash-object -w >/dev/null");
const gitRepair = [removeLocks, removeEmptyFiles, backToLastGood, writeContentAgain];

export const git = {
  id: "git",
  name: "Git",
  group: "version-control",
  site: "https://git-scm.com",
  license: "GPL-2.0",
  facts: {
    reuse: "Stores every version whole at first. `git gc` later replaces similar versions with differences",
    compression: "zlib",
    encryption: "None",
  },
  version: () => installed("git"),
  env: () => GIT_IDENTITY,
  owns: topLevel(".git"),
  init: () => [cmd("git", "init", "-q", "-b", "main")],
  save: (_, n) => [cmd("git", "add", "-A"), cmd("git", "commit", "-q", "-m", `v${n}`)],
  revision: head,
  status: gitStatus,
  verify: () => [cmd("git", "fsck", "--full")],
  restore: (ctx, n) => ({ steps: [cmd("git", "checkout", "-q", "-f", ctx.revisions[n])] }),
  tidy: () => [cmd("git", "gc", "-q")],
  recover: () => gitRepair,
  space: (ctx) => ({ store: [gitDir(ctx)] }),
};

export const gitLfs = {
  ...git,
  id: "git-lfs",
  name: "Git LFS",
  site: "https://git-lfs.com",
  license: "MIT",
  facts: {
    reuse: "Keeps every version of a large file as a separate full copy",
    compression: "None for large files",
    encryption: "None",
    note: "Files that are not on our list of large types stay in normal Git",
  },
  version: () => installed("git-lfs"),
  owns: topLevel(".git", ".gitattributes"),
  init: () => [
    cmd("git", "init", "-q", "-b", "main"),
    cmd("git", "lfs", "install", "--local"),
    cmd("git", "lfs", "track", ...LARGE_FILE_TYPES.map((type) => `*.${type}`)),
  ],
  // On its own, `git lfs fsck` checks only the current version. Every other tool
  // checks its whole history, so the range is spelled out here. `--dry-run`
  // reports damage without moving the damaged file away.
  verify: ({ revisions: [, first] }) => [
    cmd("git", "fsck", "--full"),
    cmd("git", "lfs", "fsck", "--dry-run", first),
    cmd("git", "lfs", "fsck", "--dry-run", `${first}..HEAD`),
  ],
  // Its own check moves damaged files away. It refuses to write a file again while a damaged one is in its place.
  recover: () => [removeLocks, removeEmptyFiles, backToLastGood, cmd("git", "lfs", "fsck"), writeContentAgain],
};

export const gitAnnex = {
  ...git,
  id: "git-annex",
  name: "git-annex",
  site: "https://git-annex.branchable.com",
  license: "AGPL-3.0",
  facts: {
    reuse: "Keeps every version as a separate full copy, but your working file is a link to it, not a second copy",
    compression: "None for large files",
    encryption: "None",
    note: "It gives you read-only links by default. Here they are turned back into ordinary files, as with every other tool. That copying counts as part of the restore",
  },
  version: () => versionIn(ask(["git-annex", "version", "--raw"])),
  init: () => [
    cmd("git", "init", "-q", "-b", "main"),
    cmd("git", "annex", "init", "-q", "bench"),
    // Same list as Git LFS and DVC get. Everything else goes to plain Git.
    cmd("git", "config", "annex.largefiles", LARGE_FILE_TYPES.map((type) => `include=*.${type}`).join(" or ")),
  ],
  save: (_, n) => [cmd("git", "annex", "add", "-q", "."), cmd("git", "commit", "-q", "-a", "-m", `v${n}`)],
  verify: () => [cmd("git", "fsck", "--full"), cmd("git", "annex", "fsck", "-q", "--all")],
  restore: (ctx, n) => ({ steps: [cmd("git", "checkout", "-q", "-f", ctx.revisions[n]), cmd("git", "annex", "unlock", "-q", ".")] }),
  // Its first repair says when `--force` is needed. Then its page says to check the files too.
  recover: () => [removeLocks, removeEmptyFiles, cmd("git", "annex", "repair"), cmd("git", "annex", "repair", "--force"), cmd("git", "annex", "fsck", "--fast")],
};

/**
 * DVC tracks the folders and large files you name and leaves the rest to Git,
 * so the harness names what a user would: each top-level folder or file that
 * holds large-file types. Where source code lies next to them in such a folder,
 * it names the folders and files one level down instead.
 */
export const dvc = {
  id: "dvc",
  name: "DVC",
  group: "version-control",
  site: "https://dvc.org",
  license: "Apache-2.0",
  facts: {
    reuse: "Keeps every version of a file as a separate full copy. Unchanged files inside a tracked folder are shared",
    compression: "None for tracked files and folders",
    encryption: "None",
    note: "It tracks the folders and files that hold large types. Everything else goes to Git",
  },
  version: () => installed("dvc"),
  env: (ctx) => ({ ...GIT_IDENTITY, DVC_NO_ANALYTICS: "1", DVC_SITE_CACHE_DIR: path.join(ctx.home, "dvc-site") }),
  owns: (rel) => {
    const top = rel.split("/", 1)[0];
    return [".git", ".dvc", ".dvcignore", ".gitignore"].includes(top) || rel.endsWith(".dvc") || rel.endsWith("/.gitignore");
  },
  init: () => [cmd("git", "init", "-q", "-b", "main"), cmd("dvc", "init", "-q"), cmd("dvc", "config", "core.analytics", "false")],
  save: (ctx, n) => {
    const before = ctx.tracked ?? [];
    ctx.tracked = largeTargets(ctx.project, dvc.owns, before);
    const gone = before.filter((target) => !ctx.tracked.includes(target));
    return [
      ...(gone.length ? [cmd("dvc", "remove", ...gone.map((target) => `${target}.dvc`))] : []),
      // Without -q. DVC would hide its error messages too.
      ...(ctx.tracked.length ? [cmd("dvc", "add", ...ctx.tracked)] : []),
      cmd("git", "add", "-A"),
      cmd("git", "commit", "-q", "-m", `v${n}`),
    ];
  },
  revision: head,
  status: () => ({
    // Each of the two only knows its own files.
    steps: [cmd("git", "status", "--porcelain"), cmd("dvc", "data", "status", "--json")],
    sawChange: (data, [git]) => said(git) || Object.keys(JSON.parse(data.stdout)).length > 0,
  }),
  restore: (ctx, n) => ({ steps: [cmd("git", "checkout", "-q", "-f", ctx.revisions[n]), cmd("dvc", "checkout", "-f")] }),
  // Keeps what any commit needs. Its history is in Git.
  tidy: () => [cmd("dvc", "gc", "-q", "-f", "--all-commits"), cmd("git", "gc", "-q")],
  // Its page on trouble says to delete the left-over lock. The rest are notes on files it has already read.
  // For a damaged file in its cache its makers describe no way out. Issue 11115 asks for one.
  recover: (ctx) => [
    noted("delete its temporary files", cmd("rm", "-rf", ".dvc/tmp/lock", ".dvc/tmp/rwlock", ".dvc/tmp/index", ".dvc/tmp/md5s", ".dvc/tmp/links", path.join(ctx.home, "dvc-site"))),
    ...gitRepair,
  ],
  space: (ctx) => ({
    store: [gitDir(ctx), path.join(ctx.project, ".dvc")],
    caches: [path.join(ctx.project, ".dvc/tmp"), path.join(ctx.home, "dvc-site")],
  }),
};

/** Folders that were named as a whole before stay whole, and the other way round. DVC allows no overlaps. */
export function largeTargets(project, owns, before = []) {
  const isFolder = (rel) => fs.statSync(path.join(project, rel)).isDirectory();
  const inside = (rel) => fs.readdirSync(path.join(project, rel)).map((name) => path.posix.join(rel, name)).filter((child) => !owns(child));
  const holdsLarge = (rel) => (isFolder(rel) ? inside(rel).some(holdsLarge) : isLargeFileType(rel));
  const oneLevelDown = (top) => {
    if (!isFolder(top) || before.includes(top)) return false;
    return before.some((target) => target.startsWith(`${top}/`)) || inside(top).some((child) => isFolder(child) && !holdsLarge(child));
  };
  return inside("").filter(holdsLarge).flatMap((top) => (oneLevelDown(top) ? inside(top).filter(holdsLarge) : [top])).sort();
}

const jujutsuInit = [cmd("jj", "git", "init", "--quiet"), cmd("jj", "config", "set", "--repo", "snapshot.max-new-file-size", "8GiB")];

/**
 * Its manual has no repair, so these are the answers in
 * https://github.com/jj-vcs/jj/issues/4423. Files that are empty were never
 * written, except for the markers in the folders called "heads". The newest
 * operation goes, with every trace of it, until an older one works. When that
 * does not help, one of its contributors made the Jujutsu part anew on top of
 * the Git store, which keeps every version.
 */
const dropLostOperations = `cd .jj/repo
find op_store index store/extra -type f -empty -not -path '*/heads/*' -delete
for head in store/extra/heads/*; do [ -s "store/extra/\${head##*/}" ] || rm -f "$head"; done
rm -f op_heads/heads/*
touch "op_heads/heads/$(ls -t op_store/operations | head -1)"
cd ../..
jj workspace update-stale`;
const dropNewestOperation = `find .jj/repo -name "$(ls -t .jj/repo/op_store/operations | head -1)" -delete
${dropLostOperations}`;
const makeJujutsuAnew = ["rm -rf .jj", ...jujutsuInit.map(({ argv }) => argv.join(" "))].join(" && ");

/** Jujutsu keeps its history in a Git store but does all the work itself. */
export const jujutsu = {
  id: "jj",
  name: "Jujutsu",
  group: "version-control",
  site: "https://www.jj-vcs.dev",
  license: "Apache-2.0",
  facts: {
    reuse: "Uses a Git store: every version whole at first, differences after `jj util gc`",
    compression: "zlib",
    encryption: "None",
    note: "Refuses new files over 1 MiB unless you raise the limit, so the limit is raised here. It has no check of its own, but `git fsck` can check its Git store. Its makers still call it experimental",
  },
  version: () => installed("jj"),
  env: () => ({ ...GIT_IDENTITY, JJ_USER: "Bench", JJ_EMAIL: "bench@example.invalid" }),
  owns: topLevel(".jj", ".git"),
  init: () => jujutsuInit,
  save: (_, n) => [cmd("jj", "commit", "--quiet", "-m", `v${n}`)],
  revision: (ctx) => ask(["jj", "log", "--no-graph", "-r", "@-", "-T", "commit_id"], { cwd: ctx.project, env: ctx.env }).trim(),
  status: () => ({ steps: [cmd("jj", "status")], sawChange: ({ stdout }) => !/no changes/i.test(stdout) }),
  // "new" is how you go back to an older version in Jujutsu.
  restore: (ctx, n) => ({ steps: [cmd("jj", "new", "--quiet", ctx.revisions[n])] }),
  tidy: () => [cmd("jj", "util", "gc", "--expire", "now")],
  // Its .git folder is an ordinary Git store, so Git's advice comes first.
  recover: () => [
    ...gitRepair,
    script("drop the operations that were lost", dropLostOperations),
    script("drop the newest operation", dropNewestOperation),
    script("drop the operation before it", dropNewestOperation),
    script("make the Jujutsu part anew on top of the Git store", makeJujutsuAnew),
  ],
  space: (ctx) => ({ store: [path.join(ctx.project, ".jj"), gitDir(ctx)] }),
};

/** Meta's Sapling. Outside Meta it keeps its history in a Git store. */
export const sapling = {
  id: "sapling",
  name: "Sapling",
  group: "version-control",
  site: "https://sapling-scm.com",
  license: "GPL-2.0",
  facts: {
    reuse: "Uses a Git store: every version whole",
    compression: "zlib",
    encryption: "None",
    note: "It has no check of its own, but `git fsck` can check its Git store",
  },
  version: () => installed("sl"),
  env: () => ({ ...GIT_IDENTITY, SL_AUTOMATION: "1" }),
  owns: topLevel(".sl", ".git"),
  init: () => [cmd("sl", "init", "--git", "."), cmd("sl", "config", "--user", "ui.username", "Bench <bench@example.invalid>")],
  save: (_, n) => [cmd("sl", "commit", "-q", "--addremove", "-m", `v${n}`)],
  revision: (ctx) => ask(["sl", "log", "-r", ".", "-T", "{node}"], { cwd: ctx.project, env: ctx.env }).trim(),
  status: () => ({ steps: [cmd("sl", "status")], sawChange: said }),
  restore: (ctx, n) => ({ steps: [cmd("sl", "goto", "-q", "--clean", ctx.revisions[n])] }),
  // Its own two repairs, and between them Git's advice for the Git store inside.
  recover: () => [
    cmd("sl", "recover"),
    noted("delete left-over lock files", cmd("find", ".sl/store/git", "-name", "*.lock", "-delete")),
    noted("delete empty files", cmd("find", ".sl/store/git/objects", ".sl/store/git/refs", "-type", "f", "-empty", "-delete")),
    script("store the project's files again", "find . -path ./.sl -prune -o -type f -print0 | xargs -0 git --git-dir=.sl/store/git hash-object -w >/dev/null"),
    cmd("sl", "doctor"),
  ],
  space: (ctx) => ({ store: [path.join(ctx.project, ".sl")] }),
};
