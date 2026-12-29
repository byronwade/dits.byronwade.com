// Archive programs whose own manuals describe how to keep several versions of a folder.
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, script, versionIn } from "./common.mjs";

const wim = (ctx) => path.join(ctx.store, "history.wim");
/** Names in one archive must be unique, so saving again after a crash takes a new name. */
const image = (ctx, n) => (ctx.retry ? `v${n}-again` : `v${n}`);

export const wimlib = {
  id: "wimlib",
  name: "wimlib",
  group: "backup",
  site: "https://wimlib.net",
  license: "GPL-3.0-or-later",
  facts: {
    reuse: "Shares files that did not change at all, all in one archive file. A changed file is stored in full",
    compression: "LZX",
    encryption: "None",
    note: "Reads and writes the archives that Windows is installed from. Its author uses it for backups on Linux too",
  },
  version: () => versionIn(ask(["wimlib-imagex", "--version"])),
  init: () => null,
  save: (ctx, n) => [
    n === 1
      ? cmd("wimcapture", ctx.project, wim(ctx), image(ctx, n), "--unix-data")
      // "Designed to be used in incremental backups": skips files whose size and date did not change.
      : cmd("wimappend", ctx.project, wim(ctx), image(ctx, n), "--unix-data", "--update-of=-1"),
  ],
  revision: image,
  verify: (ctx) => [cmd("wimverify", wim(ctx))],
  restore: (ctx, n) => ({ steps: [cmd("wimapply", wim(ctx), ctx.revisions[n], ctx.out, "--unix-data")], root: ctx.out }),
  tidy: (ctx) => [cmd("wimoptimize", wim(ctx))],
  // What its manual recommends after a save that was cut off.
  recover: (ctx) => [cmd("wimoptimize", wim(ctx))],
  space: (ctx) => ({ store: [ctx.store] }),
};

const squash = (ctx) => path.join(ctx.store, "history.sqfs");

export const squashfs = {
  id: "squashfs",
  name: "SquashFS",
  group: "backup",
  site: "https://github.com/plougher/squashfs-tools",
  license: "GPL-2.0-or-later",
  facts: {
    reuse: "Shares files that did not change at all, all in one archive file. A changed file is stored in full",
    compression: "gzip, highest level",
    encryption: "None",
    note: "Made for system images that are only read. Its manual also calls it a \"simple versioning archiving filesystem\"",
  },
  version: () => versionIn(ask(["mksquashfs", "-version"])),
  init: () => null,
  // Adding the same folder again puts it next to the older one, under a new name.
  save: (ctx) => [cmd("mksquashfs", ctx.project, squash(ctx), "-keep-as-directory", "-no-progress")],
  // project, project_1, project_2, ...
  revision: (ctx) => {
    const names = ask(["unsquashfs", "-l", "-max-depth", "1", "-d", "", squash(ctx)], { env: ctx.env }).match(/^\/project(_\d+)?$/gm);
    const number = (name) => Number(name.split("_")[1] ?? 0);
    return names.sort((a, b) => number(a) - number(b)).at(-1).slice(1);
  },
  restore: (ctx, n) => {
    const target = path.join(ctx.out, "restored");
    return { steps: [cmd("unsquashfs", "-no-progress", "-d", target, squash(ctx), ctx.revisions[n])], root: path.join(target, ctx.revisions[n]) };
  },
  // Before it adds something, it writes a file for this case into the home folder.
  recover: (ctx) => [script("mksquashfs -recover", `mksquashfs dummy ${squash(ctx)} -recover ~/squashfs_recovery_*`)],
  space: (ctx) => ({ store: [ctx.store] }),
};
