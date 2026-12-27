import { spawn } from "node:child_process";
import { dirname } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { check, Denied, executable, type Config } from "./access.js";

export const closing = new AbortController();
const maxBytes = 256 * 1024;
let inFlight = 0;

function run(c: Config, cwd: string, argv: string[], signal: AbortSignal) {
  check(!signal.aborted && !closing.signal.aborted, "Request cancelled.");
  check(inFlight < 4, "Local command limit reached. Try again after a running operation finishes.");
  const env: NodeJS.ProcessEnv = { NO_COLOR: "1", TERM: "dumb", GIT_CONFIG_NOSYSTEM: "1" };
  if (process.platform === "win32") env.SystemRoot = process.env.SystemRoot;
  const child = spawn(c.executable, argv, {
    cwd, shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env,
  });
  inFlight++;
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    let failure: string | undefined;
    const stop = (reason: string) => {
      failure ??= reason;
      child.kill("SIGKILL");
    };
    const cancel = () => stop("Request cancelled.");
    closing.signal.addEventListener("abort", cancel, { once: true });
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(() => stop("Local Dits timeout."), 30_000);
    for (const s of [child.stdout, child.stderr]) {
      s.on("data", (chunk: Buffer) => {
        if (failure) return;
        bytes += chunk.length;
        if (bytes > maxBytes) stop("Dits output exceeds 256 KiB. Narrow the query.");
        else if (s === child.stdout) chunks.push(chunk);
      });
    }
    child.on("error", () => { failure ??= "Could not start the approved Dits CLI."; });
    child.on("close", code => {
      inFlight--;
      clearTimeout(timer);
      closing.signal.removeEventListener("abort", cancel);
      signal.removeEventListener("abort", cancel);
      if (failure || code !== 0) {
        reject(new Denied(failure ?? `Dits returned exit ${code}. Check repository integrity, revision and inputs locally.`));
      } else {
        const text = stripVTControlCharacters(Buffer.concat(chunks).toString("utf8"));
        if (/(?:sk-(?:proj-|svcacct-)?[\w-]{30,}|gh[pousr]_\w{32,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:password|api[_-]?key|authorization)\s*[:=]\s*\S+)/i.test(text)) {
          reject(new Denied("Output withheld because it resembles a credential."));
          return;
        }
        resolve(text.replace(/\r\n/g, "\n").replace(/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "").trimEnd());
      }
    });
  });
}

// This table is a closed set of adapters. Neither the model nor help text can
// supply an executable, a new subcommand, an environment variable or flags.
const requirements = {
  status: ["status", "--no-refresh"],
  history: ["log", "--oneline", "--limit"],
  file_history: ["log", "--oneline", "--limit", "[PATHS]"],
  branches: ["branch", "[NAME]"],
  tags: ["tag", "[NAME]"],
  compare: ["diff", "--commit", "FROM..TO"],
  file_diff: ["diff", "--staged", "--no-refresh", "[FILES]"],
  storage: ["repo-stats", "--source"],
  chunks: ["inspect-file", "--source", "--chunks"],
  compare_asset: ["inspect-file", "--source", "--compare"],
  integrity: ["fsck"],
  media: ["inspect", "MP4"],
  create_branch: ["branch", "[NAME]", "[START]"],
  create_tag: ["tag", "[NAME]", "[TARGET]"],
} as const;
export type Operation = keyof typeof requirements;
const commands = [...new Set(Object.values(requirements).map(([cmd]) => cmd))];
type Discovery = { version: string; operations: Operation[]; telemetryOptOut: boolean };
let last: { sha: string; writable: boolean; result: Discovery } | undefined;

function verify(c: Config) {
  check(executable(c.executable) === c.sha256, "Dits executable changed. Operator must verify and re-enroll.");
}

export async function discover(c: Config, signal: AbortSignal): Promise<Discovery> {
  verify(c);
  if (last?.sha === c.sha256 && last.writable === c.allowCreateRefs) return last.result;
  const help = (...argv: string[]) => run(c, dirname(c.executable), argv, signal);
  const version = await help("--version");
  check(/^dits \d+\.\d+\.\d+[-+\w.]*$/i.test(version), "Unrecognized Dits version.");
  const top = await help("--help");
  const telemetryOptOut = /(?:^|\s)--no-telemetry\b/.test(top);
  const flags = new Map<string, string>();
  if (telemetryOptOut) {
    for (const cmd of commands) {
      if (new RegExp(`^\\s+${cmd}\\s`, "m").test(top)) {
        const doc = await help(cmd, "--help");
        if (doc.replace("Usage: dits.exe ", "Usage: dits ").includes(`Usage: dits ${cmd}`)) flags.set(cmd, doc);
      }
    }
  }
  const operations = (Object.keys(requirements) as Operation[]).filter(op => {
    const [command, ...needs] = requirements[op];
    const doc = flags.get(command);
    return (!op.startsWith("create_") || c.allowCreateRefs) && doc && needs.every(n => doc.includes(n));
  });
  const result = { version, operations, telemetryOptOut };
  last = { sha: c.sha256, writable: c.allowCreateRefs, result };
  return result;
}

export async function execute(c: Config, cwd: string, op: Operation, args: string[], signal: AbortSignal) {
  const info = await discover(c, signal);
  check(info.operations.includes(op), "Operation unavailable. Check dits_capabilities and the local grant.");
  verify(c);
  return run(c, cwd, ["--no-telemetry", requirements[op][0], ...args], signal);
}

// Never disclose lines of file contents from a text comparison.
export function diffSummary(result: string) {
  const rows = result.split("\n");
  const summary = rows.filter(line => /^(?:diff --dits |Binary content differs: |(?:moved|new|deleted) file$|No changes$)/.test(line));
  let hunk = false;
  let addedLines = 0;
  let deletedLines = 0;
  for (const line of rows) {
    if (line.startsWith("diff --dits ")) hunk = false;
    else if (line.startsWith("@@ ")) hunk = true;
    else if (hunk && line.startsWith("+")) addedLines++;
    else if (hunk && line.startsWith("-")) deletedLines++;
  }
  return { files: summary, addedLines, deletedLines };
}
