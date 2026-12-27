import { after, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync,
  renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const windows = process.platform === "win32";
const cli = resolve(process.env.DITS_TEST_CLI || "../../target/dits-mcp-install/bin/" + (windows ? "dits.exe" : "dits"));
const archive = resolve(process.env.DITS_TEST_ZIP || "../../dist/dits-chatgpt-plugin.zip");
const standalone = resolve(process.env.DITS_TEST_MCP_ZIP || join(dirname(archive), "dits-mcp-0.1.0.zip"));
const target = realpathSync(resolve("../../target"));
const scratch = mkdtempSync(join(target, "desktop-test-"));
const plugin = join(scratch, "clean installation");
const config = join(scratch, "private configuration.json");
const env = { DITS_MCP_CONFIG: config, DITS_TEST_SECRET: "fixture-only" };
const opts = { windowsHide: true, stdio: "pipe", encoding: "utf8", timeout: 30000 };
after(() => {
  if (dirname(realpathSync(scratch)) === target && basename(scratch).startsWith("desktop-test-"))
    rmSync(scratch, { recursive: true, maxRetries: 3 });
});
execFileSync("python", ["-I", "-m", "zipfile", "-e", archive, plugin], opts);
const launch = JSON.parse(readFileSync(join(plugin, "mcp.json"))).mcpServers.dits;
assert.equal(launch.command, "node");
assert.equal(launch.type, "stdio");
const bundle = join(plugin, "server/dist/dits-mcp.cjs");
const args = launch.args.map(a => a.replace("${PLUGIN_ROOT}", plugin));
assert.deepEqual(args.map(a => resolve(a)), [bundle]);

function run(cwd, ...cmd) {
  return execFileSync(cli, ["--no-telemetry", ...cmd], { ...opts, cwd, env: {
    SystemRoot: process.env.SystemRoot, USERNAME: "fixture", USER: "fixture",
    HOME: scratch, USERPROFILE: scratch, NO_COLOR: "1",
  } }).trim();
}
function atom(type, payload) {
  const h = Buffer.alloc(8);
  h.writeUInt32BE(8 + payload.length);
  h.write(type, 4);
  return Buffer.concat([h, payload]);
}
function fixture(name, initial) {
  const dir = join(scratch, name);
  mkdirSync(dir);
  run(dir, "init");
  writeFileSync(join(dir, "notes.txt"), "First cut\n");
  writeFileSync(join(dir, "clip.mp4"), Buffer.concat([
    atom("ftyp", Buffer.from("isom\0\0\0\0isom")), atom("moov", Buffer.alloc(0)), atom("mdat", Buffer.alloc(256)),
  ]));
  writeFileSync(join(dir, "take.bin"), Buffer.alloc(300000, 7));
  run(dir, "add", "notes.txt", "take.bin", "clip.mp4");
  run(dir, "commit", "-m", initial);
  return dir;
}
const film = fixture("Film project", "Initial scene");
const sound = fixture("Sound project", "Separate mix");
const head = () => readFileSync(join(film, ".dits/refs/heads/main"), "utf8").trim();
const first = head();
writeFileSync(join(film, "take.bin"), Buffer.alloc(300001, 8));
writeFileSync(join(film, "notes.txt"), "Second cut\n");
run(film, "add", "take.bin", "notes.txt");
run(film, "commit", "-m", "New cut");
const second = head();
writeFileSync(join(film, "notes.txt"), "Private local changes\n");
const grants = ["film=" + film, "sound=" + sound];
function setup(file, program, ...options) {
  execFileSync(process.execPath, [bundle, "setup", ...options, program, ...grants],
    { ...opts, env: { SystemRoot: process.env.SystemRoot, DITS_MCP_CONFIG: file } });
}
setup(config, cli, "--allow-create-refs");
const hash = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const inventory = (root) => Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(e => e.isFile()).map(e => [join(e.parentPath, e.name), hash(join(e.parentPath, e.name))]));

async function session(t, { mode = "legacy", file = config, ask, install = plugin } = {}) {
  const client = new Client({ name: "dits-fixture", version: "1" }, {
    capabilities: ask ? { elicitation: { form: {} } } : {}, versionNegotiation: { mode },
  });
  if (ask) client.setRequestHandler("elicitation/create", async request => ask(request.params));
  const transport = new StdioClientTransport({
    command: process.execPath, cwd: install,
    args: install === plugin ? args : [join(install, "server/dist/dits-mcp.cjs")],
    env: { ...env, DITS_MCP_CONFIG: file }, stderr: "pipe",
  });
  t.after(async () => client.close());
  await client.connect(transport);
  const call = (op, params = {}, extra) => client.callTool({
    name: "dits_" + op, arguments: { ...(["capabilities", "repositories"].includes(op) ? {} : { repository: "film" }), ...params },
  }, extra);
  const ok = async (...a) => {
    const r = await call(...a);
    assert.ok(!r.isError && r.structuredContent, JSON.stringify(r).slice(0, 380));
    assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
    return r.structuredContent;
  };
  return { client, call, ok };
}

test("standalone release ZIP installs independently and defaults to read-only", async t => {
  const install = join(scratch, "standalone MCP");
  const file = join(scratch, "standalone grants.json");
  const members = ["LICENSE", "LICENSE-MIT", "README.md", "server/dist/THIRD_PARTY.txt", "server/dist/dits-mcp.cjs"];
  const names = JSON.parse(execFileSync("python", ["-I", "-c",
    "import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps(sorted(z.namelist())))",
    standalone], opts));
  assert.deepEqual(names, members);
  execFileSync("python", ["-I", "-m", "zipfile", "-e", standalone, install], opts);
  for (const member of members) assert.equal(hash(join(install, member)), hash(join(plugin, member)));
  const before = [inventory(film), inventory(sound)];
  execFileSync(process.execPath, [join(install, "server/dist/dits-mcp.cjs"), "setup", cli, ...grants],
    { ...opts, cwd: install, env: { SystemRoot: process.env.SystemRoot, DITS_MCP_CONFIG: file } });
  const { client, ok, call } = await session(t, { install, file });
  assert.equal((await client.listTools()).tools.length, 17);
  const caps = await ok("capabilities");
  assert.ok(caps.telemetryOptOut);
  assert.equal(new Set(caps.operations).size, 12);
  assert.ok(!caps.operations.some(name => name.startsWith("dits_create_")));
  assert.equal((await ok("select_repository", { repository: "sound" })).repository, "sound");
  assert.match((await ok("history", { repository: "sound" })).result, /Separate mix/);
  assert.match((await ok("status")).result, /notes.txt/);
  assert.equal((await call("history", { repository: "other" })).isError, true);
  assert.equal((await call("create_branch", { name: "blocked" })).isError, true);
  assert.deepEqual([inventory(film), inventory(sound)], before);
});

test("clean plugin ZIP, enrolled selection, real Dits reads and immutable working trees", async t => {
  const { client, ok } = await session(t);
  const before = [inventory(film), inventory(sound)];
  const tools = (await client.listTools()).tools;
  const caps = await ok("capabilities");
  assert.equal(tools.length, 17);
  assert.equal(caps.operations.length, 14, JSON.stringify(caps));
  assert.ok(tools.every(x => x.annotations.openWorldHint === false));
  const labels = (await ok("repositories")).repositories.map(x => x.id);
  assert.deepEqual(labels, ["film", "sound"]);
  assert.equal((await ok("select_repository")).repository, "film");
  const status = (await ok("status")).result;
  assert.match(status, /notes.txt/);
  const log = (await ok("history")).result;
  assert.match(log, /New cut[\s\S]*Initial scene/);
  assert.doesNotMatch(log, /Separate mix/);
  const audio = (await ok("history", { repository: "sound", limit: 1 })).result;
  const clip = (await ok("file_history", { path: "clip.mp4" })).result;
  assert.match(audio, /Separate mix/);
  assert.doesNotMatch(clip, /New cut/);
  assert.match((await ok("file_history", { path: "take.bin" })).result, /New cut/);
  const branches = (await ok("branches")).result;
  const tags = (await ok("tags")).result;
  assert.match(branches, /main/);
  assert.match(tags, /No tags/);
  const diff = await ok("compare", { from: first, to: second });
  assert.match(diff.result.files.join(" "), /take.bin/);
  assert.equal(diff.result.addedLines, 1);
  const summary = (await ok("file_diff", { path: "notes.txt" })).result;
  assert.equal(summary.deletedLines, 1);
  assert.equal(summary.addedLines, 1);
  assert.doesNotMatch(JSON.stringify(summary), /Private local changes/);
  assert.match((await ok("storage")).result, /payload|bytes/i);
  assert.match((await ok("chunks", { path: "take.bin" })).result, /Distinct chunks\s+[1-9]/);
  assert.match((await ok("compare_asset", { path: "take.bin", from: first, to: second })).result, /Payload absent/);
  const media = (await ok("media", { path: "clip.mp4" })).result;
  const integrity = (await ok("integrity")).result;
  assert.match(media, /MP4 Structure/);
  assert.match(integrity, /Repository is healthy/);
  // Check the evaluation answer key against live fixture observations.
  // No model response or human judgement is simulated here.
  const answers = JSON.parse(execFileSync("python", ["-I", "-c",
    "import json,xml.etree.ElementTree as ET; print(json.dumps([e.text for e in " +
    "ET.parse('../../chatgpt-plugin/evaluations.xml').findall('qa_pair/answer')]))"], opts));
  assert.deepEqual(answers, [
    labels.join(", "), status.match(/[\w-]+\.txt/)?.[0], log.match(/New cut|Initial scene/)?.[0],
    audio.match(/Separate mix/)?.[0], branches.match(/\*\s+(\S+)/)?.[1], tags.includes("No tags") ? "0" : null,
    clip.match(/Initial scene/)?.[0], String(diff.result.addedLines), String(summary.deletedLines),
    media.match(/(\w+) Structure/)?.[1], diff.result.files.join(" ").match(/[\w-]+\.bin/)?.[0],
    integrity.match(/Repository is (\w+)/)?.[1],
  ]);
  assert.deepEqual([inventory(film), inventory(sound)], before);
});

test("inspections preserve stale cache bytes and refuse to repair a damaged index", async t => {
  const { call, ok } = await session(t);
  const cache = join(film, ".dits/stat-cache");
  const index = join(film, ".dits/index");
  const saved = [cache, index].map(path => existsSync(path) ? readFileSync(path) : null);
  try {
    writeFileSync(cache, "stale fixture cache");
    const before = inventory(film);
    assert.match((await ok("status")).result, /notes.txt/);
    assert.equal((await ok("file_diff", { path: "notes.txt" })).result.addedLines, 1);
    assert.deepEqual(inventory(film), before);
    writeFileSync(index, "damaged fixture index");
    const damaged = inventory(film);
    assert.equal((await call("status")).isError, true);
    assert.equal((await call("file_diff", { path: "notes.txt", staged: true })).isError, true);
    assert.deepEqual(inventory(film), damaged);
  } finally {
    for (const [i, path] of [cache, index].entries()) {
      if (saved[i]) writeFileSync(path, saved[i]);
      else rmSync(path, { force: true });
    }
  }
});

test("ungranted paths, unsafe arguments, invalid repositories and undeclared commands fail closed", async t => {
  const { client, call } = await session(t);
  for (const path of ["../notes.txt", ".dits/index", ".env", "C:\\notes", "\\\\server\\share", "a:b", "CON", "-h", "/tmp", "a/./b", "x\u0000x"]) {
    assert.equal((await call("chunks", { path })).isError, true, path);
  }
  for (const [op, params] of [
    ["history", { limit: 1000 }], ["status", { repository: "ungranted" }],
    ["status", { command: "serve" }], ["compare", { from: "--help" }],
    ["create_tag", { name: "bad", confirm: true }], ["media", { path: "notes.txt" }],
    ["chunks", { path: "absent.bin" }], ["storage", { revision: "topic/CON" }],
    ["file_history", { path: "secrets.json" }], ["file_history", { path: "profile/credentials.json" }],
    ["file_history", { path: "research.sqlite-wal" }],
  ]) assert.equal((await call(op, params)).isError, true, op);
  await assert.rejects(client.callTool({ name: "dits_serve", arguments: {} }));
  const away = join(scratch, "away");
  renameSync(sound, away);
  try {
    mkdirSync(sound);
    assert.equal((await call("status", { repository: "sound" })).isError, true);
    assert.equal(existsSync(join(sound, ".dits")), false);
  } finally {
    renameSync(sound, join(scratch, "empty"));
    renameSync(away, sound);
  }
  const link = join(film, "redirect");
  symlinkSync(sound, link, windows ? "junction" : "dir");
  try {
    assert.equal((await call("media", { path: "redirect/clip.mp4" })).isError, true);
    assert.equal((await call("status")).isError, true);
  } finally {
    rmSync(link);
  }
});

for (const [kind, mode] of [["branch", "legacy"], ["tag", { pin: "2026-07-28" }]]) {
  test(`${kind} creation needs a fresh host decision for the exact name and hash`, async t => {
    let allowed = false;
    const prompts = [];
    const { ok, call } = await session(t, { mode, ask: params => {
      prompts.push(params.message);
      return allowed ? { action: "accept", content: { confirm: true } } : { action: "decline" };
    } });
    const label = "review-" + kind;
    const ref = join(film, ".dits/refs", kind === "tag" ? "tags" : "heads", label);
    const op = "create_" + kind;
    const denied = await call(op, { name: label });
    assert.equal(denied.isError, true, JSON.stringify(denied));
    assert.equal(existsSync(ref), false);
    allowed = true;
    const r = await ok(op, { name: label });
    assert.equal(r.hash, second);
    assert.equal(readFileSync(ref, "utf8").trim(), second);
    assert.equal(prompts.length, 2);
    assert.ok(prompts.every(s => [label, "film", second].every(v => s.includes(v))));
    assert.equal((await call(op, { name: label })).isError, true);
    assert.equal(head(), second);
  });
}

test("operator grants stay outside selected repositories and cannot overlap", async t => {
  const unsafe = join(film, "unsafe.json");
  assert.throws(() => setup(unsafe, cli));
  assert.equal(existsSync(unsafe), false);
  const secondFile = join(scratch, "secondary.json");
  assert.throws(() => execFileSync(process.execPath, [bundle, "setup", cli, ...grants, "duplicate=" + film],
    { ...opts, env: { SystemRoot: process.env.SystemRoot, DITS_MCP_CONFIG: secondFile } }));
  assert.equal(existsSync(secondFile), false);
  assert.throws(() => setup(config, cli));
  const { call } = await session(t, { ask: () => assert.fail("device names must never be offered") });
  assert.equal((await call("create_tag", { name: "NUL" })).isError, true);
});

test("read-only default, absent prompts, stale approval and changed executable", async t => {
  const ro = join(scratch, "read-only.json");
  setup(ro, cli);
  const readOnly = await session(t, { file: ro });
  assert.ok(!(await readOnly.ok("capabilities")).operations.includes("dits_create_branch"));
  assert.equal((await readOnly.call("create_branch", { name: "blocked" })).isError, true);
  const noPrompt = await session(t);
  assert.equal((await noPrompt.call("create_branch", { name: "blocked" })).isError, true);
  const grant = JSON.parse(readFileSync(ro));
  grant.sha256 = "0".repeat(64);
  writeFileSync(ro, JSON.stringify(grant));
  assert.equal((await readOnly.call("status")).isError, true);
  grant.executable = join(scratch, basename(cli));
  writeFileSync(ro, JSON.stringify(grant));
  assert.equal((await readOnly.call("capabilities")).isError, true);
  const ref = join(film, ".dits/refs/heads/main");
  const original = readFileSync(ref);
  const stale = await session(t, { ask: () => {
    writeFileSync(ref, first + "\n");
    return { action: "accept", content: { confirm: true } };
  } });
  try {
    assert.equal((await stale.call("create_branch", { name: "blocked" })).isError, true);
  } finally { writeFileSync(ref, original); }
  assert.equal(existsSync(join(film, ".dits/refs/heads/blocked")), false);
});

test("missing flags, unavailable versions, cancellation, secret filtering and output limits", async t => {
  const dir = join(scratch, "limited");
  mkdirSync(dir);
  const program = join(dir, basename(cli));
  execFileSync("rustc", ["test/limited-cli.rs", "-o", program], opts);
  const file = join(scratch, "limited.json");
  setup(file, program);
  const { call, ok } = await session(t, { file });
  assert.deepEqual((await ok("capabilities")).operations, ["dits_status"]);
  assert.equal((await call("history")).isError, true);
  const controller = new AbortController();
  const active = call("status", {}, { signal: controller.signal });
  const started = join(film, "started");
  for (let i = 0; i < 100 && !existsSync(started); i++)
    await new Promise(r => setTimeout(r, 30));
  assert.ok(existsSync(started));
  controller.abort();
  await assert.rejects(active);
  const pid = Number(readFileSync(started, "utf8"));
  const alive = () => {
    try { process.kill(pid, 0); return true; } catch { return false; }
  };
  for (let i = 0; i < 50 && alive(); i++) await new Promise(r => setTimeout(r, 30));
  assert.ok(!alive(), "CLI child survived cancellation");
  assert.ok(!existsSync(join(film, "finished")));
  writeFileSync(join(film, "sensitive"), "test");
  const hidden = await call("status");
  assert.equal(hidden.isError, true);
  assert.doesNotMatch(JSON.stringify(hidden), /do-not-return/);
  writeFileSync(join(film, "long"), "test");
  assert.match((await call("status")).content[0].text, /256 KiB/);
  writeFileSync(join(dir, "refresh-only"), "test");
  const refreshing = await session(t, { file });
  assert.deepEqual((await refreshing.ok("capabilities")).operations, []);
  assert.equal((await refreshing.call("status")).isError, true);
  writeFileSync(join(dir, "old"), "test");
  const old = await session(t, { file });
  assert.deepEqual((await old.ok("capabilities")).operations, []);
  assert.equal((await old.call("status")).isError, true);
});
