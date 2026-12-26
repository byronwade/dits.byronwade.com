// A website build consumes this generated public file only. There is no
// research filesystem, database, Git checkout or credential dependency.
import { createHash } from "node:crypto";
import { z } from "zod";
import raw from "./catalog.json";

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const commit = z.string().regex(/^[a-f0-9]{40}$/);
const id = z.string().regex(/^DITS-INV-\d{4}$/);
const round = z.string().regex(/^DITS-INV-\d{4}-R\d{2}$/);
const condition = z.enum(["prefix", "middle", "suffix"]);
const ratio = z.string().regex(/^-?\d{1,12}(?:\/[1-9]\d{0,11})?$/);
const utc = z.iso.datetime();
const source = z.strictObject({ bytes: z.int().positive(), git_commit: commit, sha256: hash });
const pair = z.strictObject({
  seed: z.int().nonnegative().nullable(), length: z.int().positive(),
  original: hash, edited: hash, cdc: z.int().nonnegative(), fixed: z.int().nonnegative(), delta: ratio,
});
const milestones = z.array(z.strictObject({
  kind: z.enum(["protocol-approval", "experiment-start", "failure", "review",
    "engineering-proposal", "product-improvement", "contradiction", "correction", "independent-verification"]),
  date: z.iso.date(), evidence: z.array(source).min(1).max(8),
}));
const question = z.literal("For this DITS corpus does inserting one byte yield greater mean exact chunk reuse than fixed blocks?");
const hypothesis = z.literal("Mean paired reuse difference is positive.");
const version = z.string().regex(/^(?:(?:rustc|cargo) )?\d+\.\d+\.\d+(?: \([a-f0-9]+ \d{4}-\d\d-\d\d\))?$/);
const published = z.strictObject({
  id, round, status: z.literal("completed"), condition, question, hypothesis,
  alternative: z.literal("Mean paired reuse difference is zero or negative."),
  equation: z.literal("delta = (reused_CDC_bytes - reused_fixed_bytes) / edited_bytes"),
  limits: z.literal("Synthetic LCG panel and one repository fixture. No population inference or physical validation."),
  commit, manifestSha256: hash, fixedBytes: z.literal(65536), editHex: z.literal("ff"),
  started: utc, completed: utc, reviewDate: z.iso.date().nullable(),
  hardware: z.strictObject({
    arch: z.enum(["AMD64", "x86_64", "arm64", "aarch64"]), threads: z.int().positive(),
    system: z.enum(["Windows", "Linux", "Darwin"]), release: z.string().regex(/^[\d.]+(?:-\d+(?:-generic)?)?$/),
  }),
  versions: z.strictObject({ cargo: version, python: version, sqlite: version, rustc: version,
    "dits-core": version, fastcdc: version, blake3: version }),
  source: z.strictObject({
    url: z.literal("https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia"),
    paperSha256: hash,
  }),
  evidence: z.strictObject({
    export: source, protocol: source, method: source, fixture: source, probe: source, golden: source, lock: source,
    replay: source.optional(), "independent-review.md": source.optional(),
    "independent-review.py": source.optional(), "review-cuts.rs": source.optional(),
  }),
  panel: z.array(pair).length(9), milestones: milestones.optional(),
  result: z.strictObject({
    verdict: z.enum(["accepted", "rejected", "inconclusive"]), mean_delta: ratio,
    photo_delta: ratio, prefix_means: z.array(ratio).length(3), range: z.tuple([ratio, ratio]),
    leave_one_out_range: z.tuple([ratio, ratio]), counterexamples_to_strict_dominance: z.array(z.int().min(0).max(8)),
  }),
});
const report = z.discriminatedUnion("status", [
  published,
  z.strictObject({ id, status: z.literal("withdrawn") }),
  z.strictObject({ id, status: z.literal("active"), condition, round, question, hypothesis, milestones }),
  z.strictObject({
    id: z.literal("DITS-INV-0004"), status: z.literal("proposed"),
    question: z.literal("Can measurable characteristics of digital content predict when FastCDC content-defined chunking will outperform fixed-size block chunking under different modification workloads?"),
  }),
]);
const citation = z.strictObject({ version: z.int().positive(), issued: utc, sha256: hash });
const edition = citation.extend({
  report, notice: z.enum(["initial", "updated-evidence", "correction", "withdrawal"]),
  removed: z.array(citation).optional(),
});

export type Report = z.infer<typeof report>;
export type Study = z.infer<typeof published>;
export type Edition = z.infer<typeof edition>;
export type Trial = Edition & { report: Study };
export type Milestone = z.infer<typeof milestones>[number];

// The allowlisted schema only admits ASCII strings and safe integers. Hash
// the same canonical sorted JSON as the local publisher, even after parsing.
export function canonicalJson(value: unknown) {
  return JSON.stringify(value, (_, item: unknown) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      return Object.fromEntries(Object.keys(record).sort().map(key => [key, record[key]]));
    }
    return item;
  });
}
function checksum(value: unknown) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

export const catalog = z.strictObject({
  schema: z.literal(1), revision: hash, editions: z.array(edition).min(1),
}).parse(raw);
if (checksum(catalog.editions) !== catalog.revision) throw Error("Public research catalog checksum mismatch");

const current = new Map<string, Edition>();
for (const entry of catalog.editions) {
  const r = entry.report;
  if (checksum(r) !== entry.sha256 || (current.get(r.id)?.version ?? 0) >= entry.version ||
      ("round" in r && !r.round.startsWith(r.id + "-")) ||
      (r.id === "DITS-INV-0004" && r.status !== "proposed" && r.status !== "withdrawn") ||
      (r.status === "completed" && r.reviewDate && (!r.evidence["independent-review.md"] ||
        !r.evidence["independent-review.py"] || !r.evidence["review-cuts.rs"])) ||
      (r.status === "withdrawn") !== (entry.notice === "withdrawal") ||
      (r.status === "withdrawn") !== Boolean(entry.removed?.length) ||
      (r.status === "withdrawn" && current.has(r.id))) throw Error("Invalid public research edition");
  current.set(r.id, entry);
}

export const all = Array.from(current.values());
export const studies = all.filter((e): e is Trial => e.report.status === "completed");
export const proposals = all.filter(e => e.report.status === "proposed");
export const active = all.filter(e => e.report.status === "active");

export function editionsOf(key: string) {
  return catalog.editions.filter(e => e.report.id === key);
}
export function lookup(key: string, ver?: string) {
  return ver === undefined ? current.get(key) : editionsOf(key).find(e => String(e.version) === ver);
}
export function staticEditions() {
  return catalog.editions.map(e => ({ id: e.report.id, version: String(e.version) }));
}
