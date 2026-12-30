// A real, offline correctness check for CI. Performance has no pass threshold.
// Invoke with: node benchmarks/comparative/test/restore-smoke.mjs <path to dits>
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { differences, emptyWorkingFiles, sha256 } from "../harness/files.mjs";
import { dits } from "../harness/tools/dits.mjs";
import { git } from "../harness/tools/git-family.mjs";

if (!process.argv[2]) throw new Error("supply the compiled Dits executable");
const binary = path.resolve(process.argv[2]);
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "dits-restore-"));
const first = { "read me.txt": "one\n", "media/file.bin": Buffer.alloc(65_537, 42), "old.txt": "removed\n" };
const second = { "read me.txt": "two\n", "media/file.bin": Buffer.concat([Buffer.from("edit"), first["media/file.bin"]]), "added.txt": "new\n" };

try {
  for (const tool of [dits, git]) {
    const root = path.join(workspace, tool.id);
    const ctx = { project: root, home: path.join(workspace, tool.id + "-home"), store: path.join(workspace, tool.id + "-store"), revisions: [] };
    for (const dir of [ctx.project, ctx.home, ctx.store]) fs.mkdirSync(dir);
    const env = {
      ...process.env, HOME: ctx.home, USERPROFILE: ctx.home, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(ctx.home, ".gitconfig"),
      ...tool.env?.(ctx),
    };
    const cli = (argv, extra = {}) => execFileSync(argv[0] === "dits" ? binary : argv[0], argv.slice(1), {
      cwd: root, env: { ...env, ...extra }, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8",
    });
    const run = (steps) => {
      for (const { argv, env: extra } of steps) cli(argv, extra);
    };
    run(tool.init(ctx));
    const snapshots = [];
    for (const [index, files] of [first, second].entries()) {
      ctx.removed = index ? ["old.txt"] : [];
      for (const file of ctx.removed) fs.unlinkSync(path.join(root, file));
      const manifest = Object.entries(files).map(([name, data]) => {
        const target = path.join(root, name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, data);
        return { path: name, bytes: Buffer.byteLength(data), sha256: sha256(target) };
      });
      snapshots.push({ files: manifest });
      run(tool.save(ctx, index + 1));
      const id = tool === git ? cli(["git", "rev-parse", "HEAD"]).trim() : cli(["dits", "log"]).match(/\b[0-9a-f]{64}\b/)?.[0];
      assert.ok(id, tool.name + " did not return a saved version");
      ctx.revisions[index + 1] = id;
    }
    for (const n of [1, 2]) {
      emptyWorkingFiles(root, tool.owns);
      run(tool.restore(ctx, n).steps);
      assert.deepEqual(differences(root, snapshots[n - 1], tool.owns), [], tool.name + " restore " + n);
    }
    console.log(tool.name + " restored both versions exactly, including the deletion");
  }
} finally {
  fs.rmSync(workspace, { recursive: true, force: true });
}
