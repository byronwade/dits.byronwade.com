// Two version control programs that look like Git and have their own storage.
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, GIT_IDENTITY, LARGE_FILE_TYPES, said, topLevel, versionIn } from "./common.mjs";

/** Ant Group's HugeSCM. Made to work with a server, but every command used here also works without one. */
export const hugescm = {
  id: "hugescm",
  name: "HugeSCM",
  group: "version-control",
  site: "https://github.com/antgroup/hugescm",
  license: "Apache-2.0",
  facts: {
    reuse: "Keeps every version of a file as a separate full copy. Files of 1 GB and more are cut into pieces of 1 GB",
    compression: "zstd for text, none for everything else",
    encryption: "None",
    note: "Made for a company server. Here it runs without one. It has no command that checks the stored files",
  },
  version: () => versionIn(ask(["zeta", "version"])),
  // It does not save without a name. The last line stops it from ever asking for a password.
  env: () => ({
    ZETA_AUTHOR_NAME: "Bench",
    ZETA_AUTHOR_EMAIL: "bench@example.invalid",
    ZETA_COMMITTER_NAME: "Bench",
    ZETA_COMMITTER_EMAIL: "bench@example.invalid",
    ZETA_TERMINAL_PROMPT: "false",
  }),
  owns: topLevel(".zeta"),
  init: () => [cmd("zeta", "init", ".")],
  save: (_, n) => [cmd("zeta", "add", "-A"), cmd("zeta", "commit", "-m", `v${n}`)],
  revision: (ctx) => JSON.parse(ask(["zeta", "log", "--json", "--limit", "1"], { cwd: ctx.project, env: ctx.env }))[0].hash,
  status: () => ({ steps: [cmd("zeta", "status", "--short")], sawChange: said }),
  // --force: without it, it refuses to go back while files are missing or changed.
  // --no-merge: merging is on by default, and version 0.30.0 then turns --force down
  // with "force and merge cannot be used together".
  restore: (ctx, n) => ({ steps: [cmd("zeta", "switch", "--detach", "--force", "--no-merge", ctx.revisions[n])] }),
  tidy: () => [cmd("zeta", "gc", "--quiet")],
  // No recover: its documentation says nothing about crashes, left-over locks or damage.
  space: (ctx) => ({ store: [path.join(ctx.project, ".zeta")] }),
};

/** A Git-compatible program in Rust. History in a database, contents in Git's format, large files in its own built-in LFS. */
export const libra = {
  id: "libra",
  name: "Libra",
  group: "version-control",
  site: "https://libra.tools",
  license: "MIT",
  facts: {
    reuse: "Keeps every version of a large file as a separate full copy",
    compression: "None for large files",
    encryption: "None",
    note: "Files that are not on our list of large types are stored as in Git",
  },
  version: () => versionIn(ask(["libra", "--version"])),
  // It reads Git's variables for the name, and does not save without one.
  env: () => GIT_IDENTITY,
  owns: topLevel(".libra", ".libra_attributes"),
  init: () => [
    cmd("libra", "init", "-q"),
    // Its manual recommends this for media and other large files. Same list as Git LFS, git-annex and DVC get.
    cmd("libra", "lfs", "track", ...LARGE_FILE_TYPES.map((type) => `*.${type}`)),
  ],
  save: (_, n) => [cmd("libra", "add", "-A"), cmd("libra", "commit", "-q", "-m", `v${n}`)],
  revision: (ctx) => ask(["libra", "rev-parse", "HEAD"], { cwd: ctx.project, env: ctx.env }).trim(),
  status: () => ({ steps: [cmd("libra", "status", "--porcelain")], sawChange: said }),
  verify: () => [cmd("libra", "fsck")],
  // --force: without it, it refuses to go back while files are missing or changed.
  restore: (ctx, n) => ({ steps: [cmd("libra", "switch", "-q", "--force", "--detach", ctx.revisions[n])] }),
  tidy: () => [cmd("libra", "gc", "--quiet")],
  // "Recovers interrupted operations". Its manual also says never to delete its lock files by hand.
  recover: () => [cmd("libra", "op", "doctor", "--fix")],
  space: (ctx) => ({ store: [path.join(ctx.project, ".libra")] }),
};
