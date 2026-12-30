// Local-only storage. Content IDs and tags stay in the same measured store as the files.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, versionIn } from "./common.mjs";

const ipfs = (...args) => cmd("ipfs", "--offline", ...args);
const store = (ctx) => ({ store: [ctx.store] });

export const kubo = {
  id: "kubo",
  name: "Kubo (IPFS)",
  group: "backup",
  site: "https://docs.ipfs.tech/reference/kubo/cli/",
  license: "MIT or Apache-2.0",
  facts: {
    reuse: "Keeps file data in blocks and shares identical blocks across folder snapshots",
    compression: "None by default",
    encryption: "None",
    note: "Each save pins a folder locally under a version name. No daemon, network or remote pinning service is used",
  },
  version: () => versionIn(ask(["ipfs", "version"])),
  env: (ctx) => ({ IPFS_PATH: path.join(ctx.store, "ipfs") }),
  init: () => [ipfs("init", "--empty-repo")],
  save: (ctx, n) => [ipfs("add", "-r", "--hidden", "--quieter", "--pin-name=v" + n, ctx.project)],
  revision: (ctx, n) => {
    const output = ask(ipfs("pin", "ls", "--type=recursive", "--name=v" + n).argv, { env: ctx.env });
    // --name is a substring filter. An exact match keeps v1 and v10 distinct.
    const pin = output.split("\n").map((line) => line.trim().split(/\s+/)).find(([, , name]) => name === "v" + n);
    if (!pin) throw new Error("no pin for version " + n);
    return pin[0];
  },
  restore: (ctx, n) => {
    const root = path.join(ctx.out, "project");
    return { steps: [ipfs("get", "--progress=false", "-o", root, ctx.revisions[n])], root };
  },
  verify: () => [ipfs("repo", "verify"), ipfs("pin", "verify")],
  tidy: () => [ipfs("repo", "gc")],
  space: store,
};

const kit = (ctx, ...args) => cmd("kit", "--config", ctx.store, "--progress=none", ...args);
const tag = (n) => "local/project:v" + n;
export const kitops = {
  id: "kitops",
  name: "KitOps",
  group: "backup",
  site: "https://kitops.org/",
  license: "Apache-2.0",
  facts: {
    reuse: "Packs the folder as a single code layer per version. Identical layers can be shared",
    compression: "None by default",
    encryption: "None",
    note: "Uses a local ModelKit tag for each version. The model registry and network are not part of the test",
  },
  version: () => versionIn(ask(["kit", "version"])),
  init: (ctx) => {
    // Keep the recipe out of the user's folder, but count it in stored space.
    fs.writeFileSync(path.join(ctx.store, "Kitfile"), "manifestVersion: 1.0.0\npackage:\n  name: folder\ncode:\n  - path: .\n");
    return null;
  },
  save: (ctx, n) => [kit(ctx, "pack", "-f", path.join(ctx.store, "Kitfile"), "-t", tag(n), ctx.project)],
  restore: (ctx, n) => ({ steps: [kit(ctx, "unpack", "--dir", ctx.out, "--filter=code", tag(n))], root: ctx.out }),
  space: store,
};

const tarball = (ctx, n) => path.join(ctx.store, "v" + n + ".tar");
export const tar = {
  id: "tar",
  name: "GNU tar",
  group: "backup",
  reference: true,
  rounds: 1,
  site: "https://www.gnu.org/software/tar/manual/html_node/Incremental-Dumps.html",
  license: "GPL-3.0-or-later",
  facts: {
    reuse: "A full archive followed by incremental archives of changed files",
    compression: "None by default",
    encryption: "None",
    note: "Included as a familiar reference. Restoring a version replays every increment through that version",
  },
  version: () => versionIn(ask(["tar", "--version"])),
  init: () => null,
  save: (ctx, n) => [cmd("tar", "--create", "--listed-incremental=" + path.join(ctx.store, "history.snar"), "-f", tarball(ctx, n), ".")],
  restore: (ctx, n) => ({
    steps: Array.from({ length: n }, (_, i) => cmd("tar", "--extract", "--listed-incremental=/dev/null", "-C", ctx.out, "-f", tarball(ctx, i + 1))),
    root: ctx.out,
  }),
  space: store,
};

const iso = (ctx) => path.join(ctx.store, "history.iso");
const session = (ctx, n, ...args) => cmd("xorriso", "-for_backup", "-load", "volid", "SAVE_" + n, "-indev", iso(ctx), ...args);
export const xorriso = {
  id: "xorriso",
  name: "GNU xorriso",
  group: "backup",
  site: "https://www.gnu.org/software/xorriso/",
  license: "GPL-3.0-or-later",
  facts: {
    reuse: "Appends a session to an ISO image. Unchanged files can point to an earlier session",
    compression: "None by default",
    encryption: "None",
    note: "Uses the backup mode from the manual, including file checksums. Each version has its own volume label",
  },
  version: () => versionIn(ask(["xorriso", "-version"])),
  init: () => null,
  save: (ctx, n) => [cmd("xorriso", "-for_backup", "-dev", iso(ctx), "-volid", "SAVE_" + n, "-update_r", ctx.project, "/files", "-commit")],
  restore: (ctx, n) => ({ steps: [session(ctx, n, "-osirrox", "on", "-extract", "/files", ctx.out)], root: ctx.out }),
  verify: (ctx) => Array.from({ length: ctx.version }, (_, i) => session(ctx, i + 1, "-check_md5_r", "FAILURE", "/files", "--")),
  space: store,
};
