// Two tools that leave text to Git and keep big files next to it: v2, made for video projects, and gat.
import fs from "node:fs";
import path from "node:path";
import { listFiles } from "../files.mjs";
import { ask } from "../measure.mjs";
import { cmd, isLargeFileType, said, topLevel, versionIn } from "./common.mjs";
import { git } from "./git-family.mjs";

const inProject = (ctx, ...names) => names.map((name) => path.join(ctx.project, name));

/** It asks for a title, for the request that led to the version and for at least one change. */
const v2Save = (words) => cmd("v2", "save", "-m", words, "--prompt", words, "--change", words);

/**
 * v2 has no command that says what changed since the last save, none that checks
 * the stored data, and none that cleans up. So these three are left out.
 */
export const v2 = {
  id: "v2",
  name: "v2",
  group: "version-control",
  site: "https://v2.video",
  license: "MIT",
  facts: {
    reuse: "Keeps every version of everything that is not text as a separate full copy",
    compression: "None, except for text",
    encryption: "None",
    note: "Made for videos that are edited with an AI helper. Text goes to Git. It refuses to go back while something is unsaved, so every restore here includes one more save",
  },
  version: () => versionIn(ask(["v2", "--version"])),
  env: git.env,
  owns: topLevel(".git", ".v2", ".v2ignore", ".gitignore", "AGENTS.md", "CLAUDE.md"),
  init: (ctx) => {
    // Its standard list would leave out files without a word: names like *.pem, of which the code
    // project has 13, and folders like build/ and target/. Only v2's own unfinished files stay on it.
    fs.writeFileSync(path.join(ctx.project, ".v2ignore"), "*.v2tmp\n");
    return [
      cmd("v2", "init"),
      // In an empty folder it also writes a README.md to fill in. The projects here bring their own files.
      cmd("rm", "README.md"),
    ];
  },
  save: (_, n) => [v2Save(`v${n}`)],
  // "v2  2026-12-29 12:00:00 UTC  title", the newest version first.
  revision: (ctx) => ask(["v2", "log"], { cwd: ctx.project, env: ctx.env }).split(/\s/, 1)[0],
  // It ends with "unsaved changes would be lost. Save them first" when files are missing or
  // changed, and has no option to go back anyway. So this does what it says.
  restore: (ctx, n) => ({ steps: [v2Save("before going back"), cmd("v2", "restore", ctx.revisions[n])] }),
  // Its own notes only say to run a stopped command again. Its .git folder is an ordinary Git store, so Git's advice applies.
  recover: git.recover,
  space: (ctx) => ({ store: inProject(ctx, ".git", ".v2"), caches: inProject(ctx, ".v2/hashcache") }),
};

/**
 * gat gets the same list of large types as Git LFS. It stops with an error when
 * a pattern fits no file, so only the types that are there are named.
 */
const largeTypes = (project) => {
  const files = listFiles(project, gat.owns).filter(isLargeFileType);
  return [...new Set(files.map((rel) => rel.split(".").pop()))].sort();
};

export const gat = {
  ...git,
  id: "gat",
  name: "gat",
  site: "https://getgat.dev",
  license: "Apache-2.0",
  facts: {
    reuse: "Keeps every version of a large file as a separate full copy",
    compression: "None for large files",
    encryption: "None",
    note: "Files that are not on our list of large types stay in normal Git. Its check does not read the stored large files",
  },
  version: () => versionIn(ask(["gat", "--version"])),
  owns: topLevel(".git", ".gat", "gat.lock", "gat.yaml", ".gatignore", ".gitignore"),
  init: (ctx) => [...git.init(ctx), cmd("gat", "init")],
  save: (ctx, n) => {
    // `gat add` takes in new and changed files. It has to be told which large files are gone.
    const gone = ctx.removed.filter(isLargeFileType);
    const types = largeTypes(ctx.project);
    return [
      // After a save that was cut off they may be off its list already. It says so and ends with 1.
      ...(gone.length ? [{ ...cmd("gat", "rm", ...gone), ok: ctx.retry ? [0, 1] : [0] }] : []),
      ...(types.length ? [cmd("gat", "add", ...types.map((type) => `**/*.${type}`))] : []),
      ...git.save(ctx, n),
    ];
  },
  // Git compares the text files. gat's manual names the trial run for the large ones, because
  // `gat status` does not look at them. The trial run ends with 1 when it finds edited files.
  status: () => ({
    steps: [...git.status().steps, { ...cmd("gat", "sync", "--dry-run"), ok: [0, 1] }],
    sawChange: ({ stderr }, [text]) => said(text) || /Sync preview: (?!no changes)/.test(stderr),
  }),
  // Its check writes what it found but always ends with "success".
  verify: (ctx) => ({
    steps: [...git.verify(ctx), cmd("gat", "system", "inspect")],
    check: ({ steps }) => {
      const { stdout } = steps.at(-1);
      return /state: healthy$/m.test(stdout) ? null : stdout.trim().slice(0, 300);
    },
  }),
  // Its Git hook brings the large files back together with the text files. The second command also
  // replaces large files that were edited, and ends with an error when one could not be brought back.
  restore: (ctx, n) => ({ steps: [...git.restore(ctx, n).steps, cmd("gat", "sync", "--force")] }),
  tidy: (ctx) => [cmd("gat", "gc"), ...git.tidy(ctx)],
  recover: (ctx) => [cmd("gat", "system", "repair"), ...git.recover(ctx)],
  space: (ctx) => ({
    store: inProject(ctx, ".git", ".gat"),
    // What it noted down about files it has already looked at. It makes them again.
    caches: inProject(ctx, ".gat/state", ...["", "-wal", "-shm"].map((end) => `.gat/objects/cache.sqlite3${end}`)),
  }),
};
