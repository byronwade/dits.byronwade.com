// Two tools that an independent review found missing: an archiver that adds only
// what changed, and a store made for operating systems that takes any folder.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, said, versionIn } from "./common.mjs";

/** dar itself adds ".1.dar" to this name. */
const archive = (ctx, n) => path.join(ctx.store, `v${n}`);
const archives = (ctx, last) => Array.from({ length: last }, (_, i) => archive(ctx, i + 1));
/** The lines of dar's summary that count new or changed files, changed permissions and deleted files. */
const DAR_CHANGES = /^ *(\d+) inode\(s\) (?:saved|with only metadata changed|recorded as deleted from reference backup)$/gm;

export const dar = {
  id: "dar",
  name: "dar",
  group: "backup",
  site: "http://dar.linux.free.fr",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "Saves everything once, then only the files that changed since the save before, each in full",
    compression: "None by default",
    encryption: "None by default",
    note: "It can also store only the differences inside a file, but not by default",
  },
  version: () => versionIn(ask(["dar", "--version"])),
  init: () => null,
  save: (ctx, n) => [
    // -w is the "yes" to "is about to be overwritten, continue ?", which it asks after a save that was cut off.
    cmd("dar", "-c", archive(ctx, n), ...(n > 1 ? ["-A", archive(ctx, n - 1)] : []), "-R", ctx.project, ...(ctx.retry ? ["-w"] : [])),
  ],
  // The manual: "If you want to check for changes since a archive has been made, better use
  // dry-run differential backup." Its compare command (-d) says nothing about new files.
  status: (ctx) => ({
    steps: [cmd("dar", "-c", path.join(ctx.store, "now"), "-A", archive(ctx, ctx.version), "-R", ctx.project, "--dry-run")],
    sawChange: ({ stdout }) => {
      const counts = [...stdout.matchAll(DAR_CHANGES)].map(([, count]) => Number(count));
      return counts.length === 3 ? counts.some((count) => count > 0) : null;
    },
  }),
  // One check covers one archive, so ask for each of them.
  verify: (ctx) => archives(ctx, ctx.version).map((name) => cmd("dar", "-t", name)),
  restore: (ctx, n) => {
    if (n === 1) return { steps: [cmd("dar", "-x", archive(ctx, 1), "-R", ctx.out)], root: ctx.out };
    // The tutorial: "if you want to restore [...] even the whole backup content, just call dar [...] but
    // give it the dar_manager database". With this list of what is where, it reads each file only once.
    // The list is made after the saves, as in the test that dar's author published, so it slows down none of them.
    const list = path.join(ctx.home, `v${n}.dmd`);
    fs.rmSync(list, { force: true });
    return {
      steps: [
        cmd("dar_manager", "-C", list),
        ...archives(ctx, n).map((name) => cmd("dar_manager", "-B", list, "-A", name)),
        // -w, "don't warn", is in the tutorial's example of a full restore too. Otherwise it asks before it
        // sets permissions that changed after a file was saved, and takes no answer for a "no".
        cmd("dar", "-aefd", "-x", list, "-R", ctx.out, "-w"),
      ],
      root: ctx.out,
    };
  },
  // Its FAQ, "What to do when a backup was interrupted?"
  recover: (ctx) => {
    const cutOff = archive(ctx, ctx.version);
    return [
      cmd("dar", "--add-missing-catalogue", `${cutOff}-repaired`, "-A", cutOff),
      cmd("dar", "-t", `${cutOff}-repaired`),
      cmd("rm", `${cutOff}.1.dar`),
    ];
  },
  space: (ctx) => ({ store: [ctx.store] }),
};

const ostreeRepo = (ctx, ...rest) => cmd("ostree", `--repo=${path.join(ctx.store, "repo")}`, ...rest);

export const ostree = {
  id: "ostree",
  name: "OSTree",
  group: "version-control",
  site: "https://ostreedev.github.io/ostree",
  license: "LGPL-2.0-or-later",
  facts: {
    reuse: "Shares files that did not change at all. A changed file is stored in full",
    compression: "None by default",
    encryption: "None",
    note: "Made to deliver operating systems. Its author advises against it as the main store and says that artwork belongs in something like Git LFS. It does not keep the dates of files",
  },
  version: () => versionIn(ask(["ostree", "--version"])),
  init: (ctx) => [ostreeRepo(ctx, "init")],
  save: (ctx) => [ostreeRepo(ctx, "commit", "--branch=bench", ctx.project)],
  revision: (ctx) => ask(["ostree", `--repo=${path.join(ctx.store, "repo")}`, "rev-parse", "bench"], { env: ctx.env }).trim(),
  status: (ctx) => ({ steps: [ostreeRepo(ctx, "diff", "bench", ctx.project)], sawChange: said }),
  // The manual: "You should usually add this option; it only defaults to off for backwards compatibility."
  verify: (ctx) => [ostreeRepo(ctx, "fsck", "--verify-bindings")],
  restore: (ctx, n) => {
    // It wants to create the folder itself.
    const root = path.join(ctx.out, "restored");
    // Without --force-copy the restored files are the stored files themselves, under a second
    // name. Whoever edits one of them then also changes the saved version.
    return { steps: [ostreeRepo(ctx, "checkout", "--force-copy", ctx.revisions[n], root)], root };
  },
  tidy: (ctx) => [ostreeRepo(ctx, "prune")],
  // Its manual describes no repair after a crash, only this for damaged data: "Remove corrupted objects."
  // The next save then stores them again. Otherwise it takes them for already stored.
  recover: (ctx) => [ostreeRepo(ctx, "fsck", "--delete")],
  space: (ctx) => ({ store: [path.join(ctx.store, "repo")] }),
};
