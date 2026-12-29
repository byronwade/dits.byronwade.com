// Three young tools that work the way Dits does: they split files into pieces
// and store each piece once. Hardly anybody uses them yet, so they are shown as
// reference marks and take no place. Otherwise they are treated like everybody else.
import fs from "node:fs";
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, noted, said, topLevel, versionIn } from "./common.mjs";

export const dvn = {
  id: "dvn",
  name: "dvn",
  group: "version-control",
  reference: true,
  rounds: 1,
  site: "https://mgao6767.github.io/dvn/",
  license: "MIT",
  facts: {
    reuse: "Splits files into pieces of about 256 KB (64 KB to 1 MB) at natural boundaries and stores each piece once. A piece that changed only in part is stored as the difference from an older one",
    compression: "zstd, level 3",
    encryption: "None",
    note: "Made for tables with research data. Its makers call it young and do not recommend it for program code or video. Every save reads all your files again",
  },
  version: () => versionIn(ask(["dvn", "--version"])),
  // dvn asks Linux what kind of disk it is on. This virtual one calls itself a spinning disk, although it lies on an
  // SSD, and then big files take longer. Its manual says to set this in virtual machines that do not tell.
  env: () => ({ DVN_DRIVE: "ssd" }),
  owns: topLevel(".dvn"),
  init: () => [cmd("dvn", "init")],
  save: (_, n) => [cmd("dvn", "add", "-A"), cmd("dvn", "commit", "-m", `v${n}`)],
  revision: (ctx) => ask(["dvn", "log", "-n", "1"], { cwd: ctx.project, env: ctx.env }).match(/^commit ([0-9a-f]{8,})/m)[1],
  status: () => ({ steps: [cmd("dvn", "status", "-s")], sawChange: said }),
  verify: () => [cmd("dvn", "fsck")],
  // "dvn checkout VERSION --into FOLDER" does the same in another folder, but much slower with thousands of files.
  restore: (ctx, n) => ({ steps: [cmd("dvn", "restore", "--source", ctx.revisions[n], ".")] }),
  tidy: () => [cmd("dvn", "gc")],
  // The first is its command for "after an interruption", the second its repair for damaged data.
  recover: () => [cmd("dvn", "recover"), cmd("dvn", "fsck", "--repair")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".dvn")] }),
};

export const fvs2 = {
  id: "fvs2",
  name: "FVS2",
  group: "version-control",
  reference: true,
  rounds: 1,
  site: "https://github.com/fvs-lab/fvs2",
  license: "MIT",
  facts: {
    reuse: "Splits files into pieces of about 16 KB (4 to 64 KB, smaller for text) at natural boundaries and stores each piece once",
    compression: "zstd, unless a piece does not get smaller",
    encryption: "None",
    note: "Keeps every piece in a file of its own until you run its clean-up. To see what changed, it reads all your files again",
  },
  /** It has no command for this. But Go writes the version of the release into every program it builds. */
  version: () => {
    ask(["fvs2", "--help"]);
    return fs.readFileSync(ask(["which", "fvs2"]).trim(), "latin1").match(/\tgithub\.com\/fvs-lab\/fvs2\tv(\d+(?:\.\d+)+)/)[1];
  },
  owns: topLevel(".fvs2"),
  init: () => [cmd("fvs2", "init")],
  save: (_, n) => [cmd("fvs2", "commit", "-m", `v${n}`)],
  revision: (ctx) => ask(["fvs2", "status"], { cwd: ctx.project, env: ctx.env }).match(/^head_commit=([0-9a-f]+)$/m)[1],
  // Without --check-dirty it does not look at your files and always says that nothing changed.
  status: () => ({ steps: [cmd("fvs2", "status", "--check-dirty")], sawChange: ({ stdout }) => !/^dirty=false$/m.test(stdout) }),
  // Without --full it only looks whether the pieces are there, not whether they are intact.
  verify: () => [cmd("fvs2", "fsck", "--full")],
  restore: (ctx, n) => ({ steps: [cmd("fvs2", "restore", "-s", ctx.revisions[n], "--to", ctx.out)], root: ctx.out }),
  tidy: () => [cmd("fvs2", "gc"), cmd("fvs2", "pack")],
  // Its format description says that a crash leaves nothing worse than unused pieces, which this removes.
  recover: () => [cmd("fvs2", "gc")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".fvs2")] }),
};

export const furl = {
  id: "furl",
  name: "furl",
  group: "version-control",
  reference: true,
  rounds: 1,
  site: "https://furl.sh",
  license: "Apache-2.0",
  facts: {
    reuse: "Splits files into pieces of about 256 KB (16 KB to 1 MB) at natural boundaries and stores each piece once",
    compression: "zstd, unless a piece does not get smaller",
    encryption: "None by default",
    note: "Made to share projects through cloud storage. Saving works without it, which is how it runs here",
  },
  version: () => versionIn(ask(["furl", "version"])),
  owns: topLevel(".furl"),
  init: () => [cmd("furl", "init")],
  save: (_, n) => [cmd("furl", "commit", `v${n}`)],
  // Not "furl log main". After a power cut the branch can have the new version while this still names the older
  // one. Then it must be saved again, as "furl status" says too. Otherwise the next save drops it from the history.
  revision: (ctx) => JSON.parse(ask(["furl", "log", "-n", "1", "--json"], { cwd: ctx.project, env: ctx.env }))[0].hash,
  status: () => ({ steps: [cmd("furl", "status")], sawChange: ({ stdout }) => !/; clean$/m.test(stdout) }),
  // Without --deep it only looks whether everything is there, not whether it is intact.
  verify: () => [cmd("furl", "check", "--deep")],
  restore: (ctx, n) => ({ steps: [cmd("furl", "restore", "--from", ctx.revisions[n], ".")] }),
  // By itself it keeps what is not needed for a day, and asks before it deletes anything.
  tidy: () => [cmd("furl", "clean", "--older-than", "0s", "--yes")],
  // Its manual: deleting this folder "is always safe and expected to recover".
  recover: () => [noted("clear its cache", cmd("rm", "-rf", ".furl/state"))],
  space: (ctx) => ({ store: [path.join(ctx.project, ".furl")], caches: ["cache", "state"].map((name) => path.join(ctx.project, ".furl", name)) }),
};
