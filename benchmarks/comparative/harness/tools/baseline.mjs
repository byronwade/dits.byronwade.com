// What people do without any special tool, and how small an update could get.
import path from "node:path";
import { ask } from "../measure.mjs";
import { at, cmd, versionIn } from "./common.mjs";

const copy = (ctx, n) => path.join(ctx.store, `v${n}`);

/** "Project final", "Project final 2", ... */
export const plainCopies = {
  id: "copies",
  name: "Folder copies",
  group: "copy",
  rounds: 1,
  site: null,
  license: null,
  facts: {
    reuse: "None. Every version is a complete second copy of the folder",
    compression: "None",
    encryption: "None",
  },
  version: () => versionIn(ask(["cp", "--version"])),
  init: () => null,
  // `--reflink=never`: a real copy, even on file systems that could cheat.
  save: (ctx, n) => [cmd("cp", "-a", "--reflink=never", ".", copy(ctx, n))],
  restore: (ctx, n) => ({ steps: [cmd("cp", "-a", "--reflink=never", `${copy(ctx, n)}/.`, ctx.out)], root: ctx.out }),
  space: (ctx) => ({ store: [ctx.store] }),
};

/** Dated folders that share unchanged files. rsync's manual describes them under --link-dest. */
export const linkedCopies = {
  id: "rsync",
  name: "rsync snapshots",
  group: "backup",
  site: "https://rsync.samba.org",
  license: "GPL-3.0",
  facts: {
    reuse: "Shares files that did not change at all. A changed file is copied in full",
    compression: "None",
    encryption: "None",
    note: "Backup tools such as rsnapshot and Back In Time work this way and use rsync for it, so this row stands for them too",
  },
  version: () => versionIn(ask(["rsync", "--version"])),
  init: () => null,
  save: (ctx, n) => [cmd("rsync", "-a", ...(n > 1 ? [`--link-dest=${copy(ctx, n - 1)}`] : []), "./", `${copy(ctx, n)}/`)],
  restore: (ctx, n) => ({ steps: [cmd("rsync", "-a", `${copy(ctx, n)}/`, `${ctx.out}/`)], root: ctx.out }),
  space: (ctx) => ({ store: [ctx.store] }),
};

/**
 * Patch tools compare two known versions directly. They are not version control:
 * nothing is tracked, checked or named. They show how small an update could be,
 * so they appear as a reference mark and are never ranked. For the same reason
 * they alone run with strong settings.
 *
 * Folders are packed with tar first, because xdelta3 and zstd only know single
 * files, and all three should get the same input.
 */
const patchTool = ({ encode, decode, ...tool }) => ({
  ...tool,
  group: "delta",
  rounds: 1,
  init: () => null,
  save: (ctx, n) => {
    const now = path.join(ctx.home, `v${n}.tar`);
    const pack = cmd("tar", "--sort=name", "--owner=0", "--group=0", "--numeric-owner", "-cf", n === 1 ? path.join(ctx.store, "v1.tar") : now, ".");
    return n === 1 ? [pack] : [pack, cmd(...encode(path.join(ctx.store, "v1.tar"), now, path.join(ctx.store, `v${n}.patch`)))];
  },
  restore: (ctx, n) => {
    const whole = n === 1 ? path.join(ctx.store, "v1.tar") : path.join(ctx.home, "restored.tar");
    return {
      steps: [
        ...(n === 1 ? [] : [cmd(...decode(path.join(ctx.store, "v1.tar"), path.join(ctx.store, `v${n}.patch`), whole))]),
        at(ctx.out, cmd("tar", "-xf", whole)),
      ],
      root: ctx.out,
    };
  },
  space: (ctx) => ({ store: [ctx.store] }),
});

export const xdelta3 = patchTool({
  id: "xdelta3",
  name: "xdelta3",
  site: "https://github.com/jmacd/xdelta",
  license: "Apache-2.0",
  facts: { reuse: "Compares the two versions directly", compression: "LZMA, highest level", encryption: "None" },
  version: () => versionIn(ask(["sh", "-c", "xdelta3 -V 2>&1"])),
  // The window (-B) must cover the whole old file, otherwise xdelta3 misses moved data.
  // -W and -I are the other two settings its manual names for smaller patches.
  encode: (from, to, patch) => ["xdelta3", "-e", "-f", "-9", "-S", "lzma", "-D", "-B", "536870912", "-W", "16777216", "-I", "0", "-s", from, to, patch],
  decode: (from, patch, to) => ["xdelta3", "-d", "-f", "-D", "-R", "-B", "536870912", "-s", from, patch, to],
});

export const zstdPatch = patchTool({
  id: "zstd-patch",
  name: "zstd patch",
  site: "https://facebook.github.io/zstd",
  license: "BSD-3-Clause or GPL-2.0",
  facts: { reuse: "Compares the two versions directly", compression: "zstd, level 19", encryption: "None" },
  version: () => versionIn(ask(["zstd", "--version"])),
  // Its strongest setting, level 22, needed 19 minutes for one of the tests and saved 1 percent.
  encode: (from, to, patch) => ["zstd", "-q", "-f", "-19", "--long=31", `--patch-from=${from}`, to, "-o", patch],
  decode: (from, patch, to) => ["zstd", "-q", "-f", "-d", "--long=31", `--patch-from=${from}`, patch, "-o", to],
});

export const hdiffpatch = patchTool({
  id: "hdiffpatch",
  name: "HDiffPatch",
  site: "https://github.com/sisong/HDiffPatch",
  license: "MIT",
  facts: { reuse: "Compares the two versions directly", compression: "LZMA2, highest level", encryption: "None" },
  version: () => versionIn(ask(["hdiffz", "-v"])),
  encode: (from, to, patch) => ["hdiffz", "-m-6", "-SD", "-d", "-f", "-c-lzma2-9-16m", from, to, patch],
  decode: (from, patch, to) => ["hpatchz", "-f", from, patch, to],
});
