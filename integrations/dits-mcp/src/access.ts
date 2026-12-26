import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, opendirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, normalize, parse, relative, sep } from "node:path";
import { z } from "zod";

export class Denied extends Error {}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Denied(message);
}

export const alias = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const pin = z.string().regex(/^[a-f0-9]{64}$/);
const configSchema = z.strictObject({
  executable: z.string(), sha256: pin,
  repositories: z.array(z.strictObject({ id: alias, root: z.string(), identity: pin })).min(1).max(16),
  allowCreateRefs: z.boolean(),
});
export type Config = z.infer<typeof configSchema>;
export type Grant = Config["repositories"][number];
const sha = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
const device = /^(?:con|conin\$|conout\$|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i;
const win = process.platform === "win32";

export function safePart(s: string) {
  return s.length > 0 && !/[\x00-\x1f\x7f:<>|?*"\\]/.test(s) &&
    !/[. ]$/.test(s) && !device.test(s);
}

// Reject a link before following its target, including Windows junctions.
// No repository search, PATH lookup or directory ascent from the client's cwd.
function local(path: string, kind: "file" | "dir", createDirs = false) {
  check(isAbsolute(path) && !/^[\\/]{2}/.test(path) && (!win || /^[a-z]:[\\/]/i.test(path)),
    "An absolute local path is required.");
  const full = normalize(path);
  let cursor = parse(full).root;
  const parts = full.slice(cursor.length).split(sep).filter(Boolean);
  check(parts.length && parts.every(safePart), "Unsafe local path.");
  for (const part of parts) {
    cursor = join(cursor, part);
    if (createDirs && !lstatSync(cursor, { throwIfNoEntry: false })) mkdirSync(cursor, { mode: 0o700 });
    check(!lstatSync(cursor).isSymbolicLink(), "Redirected paths are disabled.");
  }
  const st = lstatSync(full, { bigint: true });
  check(kind === "dir" ? st.isDirectory() : st.isFile() && st.nlink === 1n, "Unexpected filesystem entry.");
  return st;
}

export function executable(path: string) {
  try {
    const st = local(path, "file");
    check((win ? /^dits\.exe$/i : /^dits$/).test(basename(path)) && st.size <= 256n * 1024n * 1024n,
      "Select a native Dits executable.");
    return sha(readFileSync(path));
  } catch {
    throw new Denied("Native Dits CLI missing or unsafe. Check the operator configuration.");
  }
}

function identity(root: string) {
  try {
    const st = local(root, "dir");
    const marker = local(join(root, ".dits"), "dir");
    for (const item of ["objects", "refs", "refs/heads", "refs/tags"]) local(join(root, ".dits", item), "dir");
    local(join(root, ".dits", "HEAD"), "file");
    local(join(root, ".dits", "index"), "file");
    return sha([root, st.dev, st.ino, marker.ino, marker.birthtimeNs].join("|"));
  } catch {
    throw new Denied("Expected an enrolled local Dits root with a regular .dits directory.");
  }
}

export function userConfig() {
  return process.env.DITS_MCP_CONFIG ?? join(homedir(), ".config", "dits", "mcp.json");
}

// Invoked explicitly by the operator in a terminal. Never registered as a tool.
export function setup(args: string[]) {
  const allowCreateRefs = args[0] === "--allow-create-refs";
  if (allowCreateRefs) args = args.slice(1);
  const [cli, ...grants] = args;
  check(cli && grants.length, "Usage: setup [--allow-create-refs] ABSOLUTE_CLI name=ABSOLUTE_REPO ...");
  const config = configSchema.parse({
    executable: normalize(cli), sha256: executable(cli), allowCreateRefs,
    repositories: grants.map((grant) => {
      const i = grant.indexOf("=");
      check(i > 0, "Expected name=ABSOLUTE_REPO.");
      const root = normalize(grant.slice(i + 1));
      return { id: grant.slice(0, i), root, identity: identity(root) };
    }),
  });
  unique(config);
  const file = userConfig();
  check(isAbsolute(file) && !/^[\\/]{2}/.test(file), "Use a local absolute configuration file.");
  check(safePart(basename(file)), "Unsafe configuration name.");
  local(dirname(file), "dir", true);
  writeFileSync(file, JSON.stringify(config, null, 2) + "\n", { flag: "wx", mode: 0o600 });
}

function unique(c: Config) {
  check(new Set(c.repositories.map(r => r.id)).size === c.repositories.length, "Ambiguous repository label.");
  const outside = (root: string, candidate: string) => {
    const rel = relative(root, candidate);
    return isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep);
  };
  for (const r of c.repositories) {
    check(outside(r.root, c.executable) && outside(r.root, userConfig()) &&
      c.repositories.every(other => r === other || outside(r.root, other.root)),
      "Keep enrollments separate, with the CLI and configuration outside all repositories.");
  }
}

export function readConfig() {
  try {
    const path = userConfig();
    const st = local(path, "file");
    check(st.size <= 65536n && (win || ((st.mode & 0o077n) === 0n && Number(st.uid) === process.getuid?.())),
      "Only the owner may access this file.");
    const c = configSchema.parse(JSON.parse(readFileSync(path, "utf8")));
    unique(c);
    return c;
  } catch {
    throw new Denied("No safe local configuration. Ask the operator to run setup and restart the client.");
  }
}

export function select(c: Config, id: string): Grant {
  const g = c.repositories.find(r => r.id === id);
  check(g && identity(g.root) === g.identity, "Unknown or replaced repository. Select a current grant.");
  return g;
}

// Paths describe assets, never metadata, options, absolute paths or device names.
export function asset(root: string, relative: string, required = false) {
  const parts = relative.split("/");
  check(relative.length <= 512 && parts.every(p => safePart(p) && !/^[.-]/.test(p)) &&
    !/(?:^|\/)(?:auth|credentials|tokens|secrets)\.json$/i.test(relative) &&
    !/\.(?:pem|key|pfx|p12|token|sqlite3?(?:-wal|-shm)?|db|kdbx)$/i.test(relative), "Unsafe asset path.");
  let p = root;
  for (const [i, part] of parts.entries()) {
    p = join(p, part);
    const st = lstatSync(p, { throwIfNoEntry: false });
    if (!st && !required) break; // deleted or historical path
    check(st && (i === parts.length - 1 ? st.isFile() && st.nlink === 1 : st.isDirectory()),
      "Asset is missing, redirected or not a regular file.");
  }
  return relative;
}

// Walk only the explicitly enrolled metadata, or the working tree for commands
// that read it. Refuse linked entries, special files and external Git stores.
export function guard(root: string, workingTree: boolean) {
  for (const name of [".ditsignore", ".gitignore"]) {
    const st = lstatSync(join(root, name), { throwIfNoEntry: false });
    check(!st || (st.isFile() && st.nlink === 1), "Redirected ignore files are disabled.");
  }
  const todo = [workingTree ? root : join(root, ".dits")];
  let remaining = 150_000;
  while (todo.length) {
    const dir = opendirSync(todo.pop()!);
    try {
      for (let e = dir.readSync(); e; e = dir.readSync()) {
        check(--remaining >= 0, "Repository exceeds local inspection limits.");
        check(!e.isSymbolicLink() && (e.isDirectory() || e.isFile()), "Links and special files are disabled.");
        const child = join(dir.path, e.name);
        if (e.isFile()) check(lstatSync(child).nlink === 1, "Hard links are disabled.");
        if (e.isDirectory()) todo.push(child);
        else if (/(?:^|[\\/])\.dits[\\/]objects[\\/]git[\\/]/i.test(child)) {
          check(!/^(?:alternates|http-alternates|commondir|gitdir)$/i.test(e.name), "External Git stores are disabled.");
          if (/^config$/i.test(e.name)) {
            check(lstatSync(child).size < 65536 && !/include|worktree\s*=/i.test(readFileSync(child, "utf8")),
              "External Git configuration is disabled.");
          }
        }
      }
    } finally {
      dir.closeSync();
    }
  }
}
