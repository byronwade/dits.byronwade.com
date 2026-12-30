import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd } from "./common.mjs";

const PROJECT = "bench/film";
const BRANCH = "work"; // "main" can neither be mounted nor written to

const common = {
  group: "version-control",
  site: "https://layerfs.ai",
  license: "MIT",
  facts: {
    reuse: "Splits files into pieces and stores each piece once",
    compression: "On by default",
    encryption: "None",
  },
  version: () => ask(["layerfs", "--version"]).match(/\d+\.\d+\.\d+/)[0],
  // Both are in the first example of its README. It wants a name for whoever calls it.
  env: (ctx) => ({ LAYERFS_ROOT: path.join(ctx.store, "layerfs"), LAYERFS_CALLER: "bench" }),
  space: (ctx) => ({ store: [path.join(ctx.store, "layerfs")] }),
};

/** The report says "ok" or "error" in its first line. The exit code is 0 either way. */
const verifyWith = (step) => ({
  steps: [step],
  check: ({ steps }) => (/^bench\s+sqlite\s+ok\s*$/m.test(steps.at(-1).stdout) ? null : `reported damage: ${steps.at(-1).stdout.trim().slice(-300)}`),
});

/** LayerFS refuses to mount for root, and the harness runs as root. */
const user = (...argv) => cmd("setpriv", "--reuid=1000", "--regid=1000", "--clear-groups", ...argv);
const theirs = (...folders) => cmd("install", "-d", "-o", "1000", "-g", "1000", ...folders);
const headOf = (ctx) => JSON.parse(ask(user("layerfs", "branch", "get", PROJECT, BRANCH, "--json").argv, { env: ctx.env })).commit;
const asUser = {
  ...common,
  verify: () => verifyWith(user("layerfs", "store", "verify", "bench")),
  // The export works in a temporary folder next to its destination, so that place has to be the user's too.
  restore: (ctx, n) => ({
    steps: [theirs(ctx.out), user("layerfs", "project", "export", PROJECT, path.join(ctx.out, "film"), "--branch", BRANCH, "--at", ctx.revisions[n])],
    root: path.join(ctx.out, "film"),
  }),
  tidy: () => [user("layerfs", "store", "compact", "bench")],
  revision: headOf,
};
// LayerFS only edits a mounted branch. Charge the mount, sync and unmount
// to every subsequent save so it still starts with the same ordinary folder.
export const layerfs = {
  ...asUser,
  id: "layerfs",
  name: "LayerFS",
  facts: {
    ...common.facts,
    note: "Imports the first folder. Later saves include mounting a branch, copying changes with rsync and unmounting. Exports return ordinary files",
  },
  init: (ctx) => [
    cmd("chown", "-R", "1000:1000", ctx.home, ctx.store),
    theirs(path.join(ctx.store, "mounted")),
    user("layerfs", "home", "init"),
    user("layerfs", "store", "create", "bench"),
  ],
  save: (ctx, n) => n === 1 ? [
    user("layerfs", "project", "init", PROJECT, ctx.project),
    user("layerfs", "branch", "fork", PROJECT, BRANCH, "main"),
  ] : [user("sh", "-ec", [
    'layerfs workspace mount bench/film work --host --path "$2" --name film',
    'trap "layerfs workspace unmount host:film" EXIT',
    'rsync -a --delete "$1/" "$2/"',
    'layerfs workspace commit host:film -m "$3"',
  ].join("\n"), "sh", ctx.project, path.join(ctx.store, "mounted"), "v" + n)],
};
