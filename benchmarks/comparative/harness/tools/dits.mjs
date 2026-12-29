// Dits, treated like every other tool: default settings, public commands only.
// The experimental frame-level commands are not used, because they do not
// promise to give the exact original file back.
import path from "node:path";
import { ask } from "../measure.mjs";
import { cmd, topLevel } from "./common.mjs";

const build = ({ program, label, checkout = ["checkout"], ...about }) => ({
  group: "version-control",
  site: "https://dits.byronwade.com",
  license: "Apache-2.0 or MIT",
  /** Both programs call themselves 0.1.5, so the run also stores their checksums. */
  program,
  version: () => {
    ask([program, "--version"]);
    return label;
  },
  env: () => ({ DITS_AUTHOR_NAME: "Bench", DITS_AUTHOR_EMAIL: "bench@example.invalid" }),
  owns: topLevel(".dits", ".ditsignore"),
  init: () => [cmd(program, "init")],
  save: (_, n) => [cmd(program, "add", "."), cmd(program, "commit", "-m", `v${n}`)],
  revision: (ctx) => ask([program, "log"], { cwd: ctx.project, env: ctx.env }).match(/\b[0-9a-f]{64}\b/)[0],
  status: () => ({ steps: [cmd(program, "status")], sawChange: ({ stdout }) => !/nothing to commit|working tree clean/i.test(stdout) }),
  verify: () => [cmd(program, "fsck")],
  restore: (ctx, n) => ({ steps: [cmd(program, ...checkout, ctx.revisions[n])] }),
  // No `tidy`: "dits maintenance run" exists, but only prints a report and removes or packs nothing yet.
  space: (ctx) => ({ store: [path.join(ctx.project, ".dits")] }),
  ...about,
});

const PIECES = "Splits files into pieces of about 64 KB (16 to 256 KB) at natural boundaries";

/** The code in this repository, built with the settings of the official release. */
export const dits = build({
  id: "dits",
  name: "Dits",
  tag: "unreleased",
  program: "dits",
  // Like `git checkout -f`: the chosen version wins over whatever is in the folder. 0.1.7 has no such option.
  checkout: ["checkout", "--force"],
  label: `newest code (${(process.env.BENCH_COMMIT ?? "unknown").slice(0, 8)})`,
  facts: {
    reuse: `${PIECES}. An edited file is stored as the difference from the version before, when that is smaller`,
    compression: "zlib for text files, at its fastest level. A simple method for edits that keep the size of a file. None for the rest",
    encryption: "None by default",
    note: "Not released yet. Storing differences is still marked as experimental in its own documents, but it is always on. It looks for every byte that stayed the same in files of up to 64 MiB, and in bigger ones only for long parts. Knows MP4 and MOV files and keeps their index apart from the footage. Text files go into a built-in Git store",
  },
});

/**
 * What people get when they download Dits today. Every rival runs as released,
 * so this one is shown next to the newest code. It takes no place in the
 * ranking, because one product should not fill two places.
 */
export const ditsRelease = build({
  id: "dits-release",
  name: "Dits 0.1.7",
  program: "dits-0.1.7",
  reference: true,
  rounds: 1,
  label: "0.1.7",
  facts: {
    reuse: `${PIECES} and stores each piece once`,
    compression: "zlib for text files, at its fastest level. None for the rest",
    encryption: "None by default",
    note: "The version you can download today, released in June 2026. It cannot record that a file was deleted, so tests in which a file goes away fail. Text files go into a built-in Git store",
  },
});
