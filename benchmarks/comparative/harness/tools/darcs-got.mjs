// Darcs and Game of Trees, two version control systems with small, faithful followings.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, noted, said, topLevel, versionIn } from "./common.mjs";

export const darcs = {
  id: "darcs",
  name: "Darcs",
  group: "version-control",
  site: "http://darcs.net",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "Stores the changed lines of a text file. Of a changed film, picture or other binary file it stores the whole old and the whole new content",
    compression: "zlib",
    encryption: "None",
    note: "Does not remember which files are programs, so scripts come back without the permission to run",
  },
  version: () => versionIn(ask(["darcs", "--version"])),
  owns: topLevel("_darcs"),
  init: () => [cmd("darcs", "init")],
  // Without --boring, Darcs skips names like *.o, *.so, tags and core, and does not say so.
  save: (_, n) => [cmd("darcs", "record", "--boring", "-a", "-A", "Bench <bench@example.invalid>", "-m", `v${n}`, "--skip-long-comment")],
  revision: (ctx) => ask(["darcs", "log", "--last", "1"], { cwd: ctx.project, env: ctx.env }).match(/^patch ([0-9a-f]{40})$/m)[1],
  // Ends with 1 when there is nothing new. Real errors end with 2.
  status: () => ({ steps: [{ ...cmd("darcs", "whatsnew", "-s", "--boring"), ok: [0, 1] }], sawChange: ({ exit }) => exit === 0 }),
  verify: () => [cmd("darcs", "check")],
  // Its FAQ on going back to an older version: clone the repository up to that change.
  // The target must not exist yet. The clone is a repository of its own, so its _darcs
  // folder has to go before only your files are left.
  restore: (ctx, n) => {
    const copy = path.join(ctx.out, "copy");
    return { steps: [cmd("darcs", "clone", "-q", "--to-hash", ctx.revisions[n], ".", copy), cmd("rm", "-rf", path.join(copy, "_darcs"))], root: copy };
  },
  tidy: () => [cmd("darcs", "optimize", "clean")],
  // Its FAQ on a command that was cut off: remove the left-over lock file, then check and repair.
  recover: () => [cmd("rm", "-f", "_darcs/lock"), cmd("darcs", "repair")],
  // The folder in the home directory only holds second names (hard links) of the same files.
  space: (ctx) => ({ store: [path.join(ctx.project, "_darcs")], caches: [path.join(ctx.home, ".cache/darcs")] }),
};

const gotStore = (ctx) => path.join(ctx.store, "repo.git");

/** Version control from the OpenBSD world. It has its own commands, but keeps its history in a Git store. */
export const gameOfTrees = {
  id: "game-of-trees",
  name: "Game of Trees",
  group: "version-control",
  site: "https://gameoftrees.org",
  license: "ISC",
  facts: {
    reuse: "Uses a Git store: every version whole at first, differences after `gotadmin cleanup`",
    compression: "zlib",
    encryption: "None",
    note: "When it brings files back, it waits after each single one until it is safely on the disk. With thousands of files that takes long",
  },
  version: () => versionIn(ask(["got", "--version"])),
  env: () => ({ GOT_AUTHOR: "Bench <bench@example.invalid>" }),
  owns: topLevel(".got"),
  init: (ctx) => [cmd("gotadmin", "init", gotStore(ctx))],
  save: (ctx, n) => {
    if (n === 1) {
      return [
        cmd("got", "import", "-r", gotStore(ctx), "-m", "v1", "."),
        // Turns the project folder itself into a work tree. -E only allows it to have files in it.
        cmd("got", "checkout", "-q", "-E", gotStore(ctx), "."),
        // "sync timestamps" in its manual. Without it, every later status reads all files again.
        cmd("got", "update", "-q"),
      ];
    }
    // It has no command for "everything as it is now", you name what is gone and what is new.
    // `got add -R .` stops at the first missing file, so the missing ones come first, and
    // the new ones are those its own status shows. A list file avoids overlong commands.
    const gone = path.join(ctx.home, "removed.txt");
    fs.writeFileSync(gone, ctx.removed.map((rel) => `${rel}\n`).join(""));
    return [
      ...(ctx.removed.length ? [cmd("xargs", "-d", "\\n", "-a", gone, "got", "remove", "-f")] : []),
      cmd("bash", "-o", "pipefail", "-c", "got status -s '?' | cut -c4- | xargs -r -d '\\n' got add"),
      cmd("got", "commit", "-m", `v${n}`),
    ];
  },
  revision: (ctx) => ask(["got", "ref", "-l", "refs/heads/main"], { cwd: ctx.project, env: ctx.env }).match(/: ([0-9a-f]{40,64})$/m)[1],
  status: () => ({ steps: [cmd("got", "status")], sawChange: said }),
  restore: (ctx, n) => ({ steps: [cmd("got", "update", "-q", "-c", ctx.revisions[n])] }),
  // Without -a it keeps everything that is only a few minutes old, on top of the new, packed copy.
  tidy: (ctx) => [cmd("gotadmin", "cleanup", "-q", "-a", "-r", gotStore(ctx))],
  recover: (ctx) => [
    // What Git says about its own store after a crash: delete left-over lock files and empty objects.
    noted("remove abandoned lock files", cmd("find", gotStore(ctx), "-name", "*.lock", "-delete")),
    noted("remove empty objects", cmd("find", path.join(gotStore(ctx), "objects"), "-type", "f", "-empty", "-delete")),
    // got-worktree(5): "A corrupt or missing file index can be recreated on demand as follows".
    noted("set the damaged index aside", cmd("mv", ".got/file-index", ".got/file-index.bad")),
    cmd("got", "update"),
    noted("refresh working file timestamps", cmd("find", ".", "-type", "f", "-exec", "touch", "{}", "+")),
    cmd("got", "update"),
  ],
  // .got only remembers which files are checked out. A new `got checkout` makes it again.
  space: (ctx) => ({ store: [gotStore(ctx)], caches: [path.join(ctx.project, ".got")] }),
};
