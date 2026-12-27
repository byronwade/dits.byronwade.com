export type Packet = Record<string, unknown>;
export type Registration = { id: string; title: string; status: string; question: string | null };
export type Plan = {
  phase?: string | null;
  id: string; study: string; run: string; mode: string; expires: number; ready: boolean;
  rate: { provider: string; model: string; reserved_nano: number } | null;
  budget: Record<string, number>; decisions: string[];
};
export type Job = {
  id: number; subject: string; state: string; role: string | null; step: number;
  total: number; attempt: number; expires: number | null; units: number;
};
type Charge = {
  job: number; step: number; provider: string; role: string; model: string;
  input: number | null; cached: number | null; output: number | null;
  amount: number | null; maximum: number; actual: number | null; committed: number; status: string | null;
};
export type Summary = {
  adaptive: {
    round: string; signers: boolean; fixture: boolean;
    charges: Record<string, { core_seconds: number; wall_seconds: number; storage_bytes: number }>;
    phases: {
      phase: string; state: string; subject: string | null; cases: number; units: number;
      attempts: {
        id: string; at: number; status: string; retry: boolean; manifest: string | null;
        core_seconds: number | null; wall_seconds: number | null; ram_bytes: number | null;
        storage_bytes: number | null; cpu_ns: number | null;
      }[];
    }[];
  };
  investigations: Registration[]; jobs: Job[]; plans: Plan[]; roles: Record<string, string>;
  usage: { entries: Charge[]; committed: number; billed: number; unmatched: number };
  enrolled: boolean; operate: boolean; live: boolean; active: number[]; epoch: number; now: number;
  referrals: { job: number; study: string; version: number }[];
  pending_referrals: { job: number; verified: number }[];
};
export type Details = {
  plan: { mode: string; flow: string[]; code: string; reason: string; evidence?: Packet };
  approvals: { at: number; actor: string; epoch: number; action: string }[];
  record?: {
    events: { at: number; kind: string; cause?: string }[];
    checkpoints: { role: string; evidence: Packet; elapsed_ns: number }[];
    digest: string;
  };
};
export type Study = {
  protocol?: Record<string, string>; restriction?: string;
  archive?: {
    title: string; question: string; hypothesis: string; alternative: string; equation: string;
    result: { verdict: string; mean_delta: string }; manifestSha256: string; source: Packet;
    limits: unknown;
  };
};
export type Challenge = { message: string; sha256: string; namespace: string };

export const money = (nano: number) => "$" + (nano / 1e9).toFixed(9).replace(/0{1,7}$/, "");
export const utc = (s: number) => new Date(s * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
export const label = (value: string) => value.replaceAll("-", " ").replaceAll("_", " ");
export class Locked extends Error {}

export async function command<T>(packet: Packet, token?: string): Promise<T> {
  const response = await fetch("/research/operator/command", {
    method: "POST", credentials: "omit", cache: "no-store", redirect: "error", mode: "same-origin",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(packet),
  });
  if (response.status === 401) throw new Locked("Session unavailable. Check the passphrase or wait five minutes after repeated attempts.");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The operator rejected this command.");
  return result;
}
