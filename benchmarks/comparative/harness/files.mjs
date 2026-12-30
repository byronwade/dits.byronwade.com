// File helpers for the harness. Everything here runs outside the stopwatch.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Relative paths of every file below `root`, sorted. `belongsToTool` hides the
 * bookkeeping a tool keeps next to your files (`.git`, `clip.mp4.dvc`, ...).
 */
export function listFiles(root, belongsToTool = () => false) {
  const out = [];
  const walk = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (belongsToTool(rel)) continue;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
      else out.push(rel);
    }
  };
  if (fs.existsSync(root)) walk(root, "");
  return out.sort();
}

/** SHA-256 of a file's content. Follows links, because that is what a reader of the file gets. */
export function sha256(file) {
  const hash = createHash("sha256");
  const fd = fs.openSync(file, "r");
  try {
    const buffer = Buffer.allocUnsafe(1 << 20);
    for (let n; (n = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0; ) hash.update(buffer.subarray(0, n));
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

const ROOT = path.resolve(import.meta.dirname, "..");
const checksumOf = (files) => {
  const hash = createHash("sha256");
  for (const rel of files) hash.update(`${rel}\0${sha256(path.join(ROOT, rel))}\n`);
  return hash.digest("hex");
};

/** One fingerprint for everything that decides how the numbers come about: rules, tests, tools, stopwatch and scoring. */
export const fingerprint = () => checksumOf(
  listFiles(ROOT, (rel) => /^(runs|results|test|node_modules|media|archive)(\/|$)/.test(rel))
    .filter((rel) => /\.(mjs|c|sh|txt|Dockerfile)$|Dockerfile$|PROTOCOL\.md$/.test(rel)));

/** The same for what the test files are made with. Files that other code has made must not be used. */
export const recipe = () => checksumOf(["corpus/build.mjs", "corpus/changed.mjs", "corpus/scenarios.mjs", "corpus/sources.txt"]);

/** Replace a file in one go, so that nobody ever reads half of it. */
export function replaceFile(file, content) {
  fs.writeFileSync(`${file}.part`, content);
  fs.renameSync(`${file}.part`, file);
}

/**
 * Compare a folder with a version's manifest, byte for byte.
 * Returns the first few differences; an empty list means an exact restore.
 */
export function differences(root, manifest, belongsToTool) {
  const problems = [];
  const expected = new Map(manifest.files.map((f) => [f.path, f]));
  for (const rel of listFiles(root, belongsToTool)) {
    if (!expected.has(rel)) problems.push(`unexpected ${rel}`);
  }
  for (const [rel, want] of expected) {
    const file = path.join(root, rel);
    let stat;
    try {
      stat = fs.statSync(file);
    } catch {
      problems.push(`missing ${rel}`);
      continue;
    }
    if (stat.size !== want.bytes) problems.push(`size ${rel}: ${stat.size} != ${want.bytes}`);
    else if (sha256(file) !== want.sha256) problems.push(`content ${rel}`);
  }
  return problems.length > 6 ? [...problems.slice(0, 6), `and ${problems.length - 6} more`] : problems;
}

/**
 * Disk space really used below the given paths: allocated blocks, folders
 * included, each hard-linked file counted once. `logical` is the plain sum of
 * file lengths. `exclude` holds absolute paths to leave out (caches).
 */
export function diskUsage(roots, exclude = []) {
  const skip = new Set(exclude.map((p) => path.resolve(p)));
  const seen = new Set();
  const total = { allocated: 0, logical: 0, files: 0 };
  const visit = (target) => {
    if (skip.has(path.resolve(target))) return;
    let stat;
    try {
      stat = fs.lstatSync(target, { bigint: true });
    } catch {
      return;
    }
    const id = `${stat.dev}:${stat.ino}`;
    if (seen.has(id)) return;
    seen.add(id);
    total.allocated += Number(stat.blocks) * 512;
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(target)) visit(path.join(target, name));
    } else {
      total.logical += Number(stat.size);
      total.files += 1;
    }
  };
  for (const root of roots) visit(root);
  return total;
}

/** Delete your files from the project folder, but not the tool's own bookkeeping. */
export function emptyWorkingFiles(root, belongsToTool = () => false) {
  for (const name of fs.readdirSync(root)) {
    if (!belongsToTool(name)) removeTree(path.join(root, name));
  }
}

/** rm -rf that also copes with the read-only folders git-annex creates. */
export function removeTree(target) {
  try {
    fs.rmSync(target, { recursive: true, force: true, maxRetries: 2 });
  } catch {
    const unlock = (dir) => {
      const stat = fs.lstatSync(dir);
      if (!stat.isDirectory()) return;
      fs.chmodSync(dir, 0o755);
      for (const name of fs.readdirSync(dir)) unlock(path.join(dir, name));
    };
    unlock(target);
    fs.rmSync(target, { recursive: true, force: true });
  }
}

/**
 * Turn the project folder into `next`, the way an editing app would: changed
 * files are replaced, removed files are deleted, untouched files are left
 * alone. Modification times are fixed points in the past so that no tool sees
 * an ambiguous "changed this very second" timestamp.
 */
export function applyVersion(root, corpusDir, next, previous, modifiedAt) {
  const before = new Map((previous?.files ?? []).map((f) => [f.path, f.sha256]));
  const wanted = new Set(next.files.map((f) => f.path));
  for (const rel of before.keys()) {
    if (!wanted.has(rel)) {
      fs.rmSync(path.join(root, rel), { force: true });
      pruneEmpty(root, path.dirname(rel));
    }
  }
  for (const file of next.files) {
    if (before.get(file.path) === file.sha256) continue;
    const target = path.join(root, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.rmSync(target, { force: true });
    fs.copyFileSync(path.join(corpusDir, next.dir, file.path), target);
    fs.chmodSync(target, file.executable ? 0o755 : 0o644);
    fs.utimesSync(target, modifiedAt, modifiedAt);
  }
}

function pruneEmpty(root, rel) {
  while (rel && rel !== ".") {
    const dir = path.join(root, rel);
    if (fs.existsSync(dir) && fs.readdirSync(dir).length) return;
    fs.rmSync(dir, { recursive: true, force: true });
    rel = path.dirname(rel);
  }
}
