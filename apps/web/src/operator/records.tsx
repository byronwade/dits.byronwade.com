import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, CircleDashed, FileDown, PlayCircle } from "lucide-react";
import { type Challenge, type Details, type Job, type Packet, type Plan, type Study, type Summary, label, money, utc } from "./api";

export function RecordText({ value }: { value: unknown }) {
  return <pre className="my-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-4 font-mono text-xs leading-relaxed wrap-anywhere">
    {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
  </pre>;
}
export function Protocol({ study }: { study: Study }) {
  const [section, setSection] = useState("README.md");
  const archive = study.archive;
  return <div className="space-y-5">
    {study.protocol && <>
      <p className="font-medium">{study.restriction}</p>
      <div className="flex flex-wrap gap-2">
        {Object.keys(study.protocol).map(key => <Button key={key} variant={section === key ? "default" : "outline"}
          size="sm" onClick={() => setSection(key)}>{key}</Button>)}
      </div>
      <article className="max-w-prose whitespace-pre-wrap text-sm leading-7 wrap-anywhere">{study.protocol[section]}</article>
    </>}
    {archive && <>
      <div className="flex items-center gap-3">
        <Badge variant="outline">{archive.result.verdict}</Badge>
        <span className="font-mono text-xs">Mean paired Δ {archive.result.mean_delta}</span>
      </div>
      <h3 className="text-lg font-semibold">{archive.question}</h3>
      <p><strong>Hypothesis</strong> · {archive.hypothesis}</p>
      <p><strong>Alternative</strong> · {archive.alternative}</p>
      <RecordText value={archive.equation} />
      <h4 className="font-semibold">Scope and limitations</h4>
      <RecordText value={archive.limits} />
      <details><summary>Source and manifest</summary><RecordText value={{ source: archive.source, sha256: archive.manifestSha256 }} /></details>
      <details><summary>Archived evidence</summary><RecordText value={archive} /></details>
    </>}
  </div>;
}

export function OfflinePhases({ data, selected, onSelect }: {
  data: Summary["adaptive"]; selected?: string; onSelect: (id: string) => void;
}) {
  const active = data.phases.find(x => x.subject === selected);
  const mib = (n: number | null) => n === null ? "unavailable" : (n / 1048576).toFixed(2) + " MiB";
  return <div className="mb-5 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Offline phases</h3>
      <Badge variant="outline">{data.phases.filter(x => x.state === "verified").length} of {data.phases.length} verified</Badge>
    </div>
    {data.fixture && <p className="font-medium">Excluded software fixture · No scientific approval or finding</p>}
    {!data.signers && <p className="text-muted-foreground">Five distinct signing roles are required before a phase can be authorized.</p>}
    <details>
      <summary>Phase order and verified units</summary>
      <ol className="divide-y">
        {data.phases.map((x, i) => <li key={x.phase} className="flex flex-wrap items-baseline justify-between gap-x-2 py-1">
          {x.subject ? <button type="button" className="text-left underline underline-offset-2" onClick={() => onSelect(x.subject!)}>
            {i + 1}. {label(x.phase)}
          </button> : <span>{i + 1}. {label(x.phase)}</span>}
          <span className="text-xs text-muted-foreground">{x.state} · {x.units} {x.units === 1 ? "unit" : "units"} · {x.cases} case {x.cases === 1 ? "record" : "records"}</span>
        </li>)}
      </ol>
    </details>
    {active && <div className="space-y-2">
      <p><strong className="capitalize">{label(active.phase)}</strong> · {active.state} · {active.cases} sealed case {active.cases === 1 ? "record" : "records"}</p>
      {active.attempts.map(x => <details className="rounded-lg border p-2" key={x.id}>
        <summary>{x.id} · {x.status}{x.retry && " · retry eligible"}</summary>
        <p>Started {utc(x.at)}</p>
        {x.manifest ? <>
          <p>Charged {x.core_seconds} core s · {x.wall_seconds} wall s · {mib(x.storage_bytes)} stored</p>
          <p>Worker CPU {x.cpu_ns == null ? "unavailable" : (x.cpu_ns / 1e9).toFixed(3) + " s"} · Peak memory {mib(x.ram_bytes)}</p>
          <p className="font-mono text-xs wrap-anywhere">Outcome SHA-256 {x.manifest}</p>
        </> : <p>Final resource accounting pending.</p>}
      </details>)}
    </div>}
    <details>
      <summary>Local resource charges across attempts</summary>
      {Object.entries(data.charges).map(([k, x]) => <p key={k}>
        <b className="capitalize">{k}</b> · {x.core_seconds} core s · {x.wall_seconds} wall s · {mib(x.storage_bytes)} stored
      </p>)}
      <p>Includes interrupted attempts. Each signature may impose a smaller limit.</p>
    </details>
  </div>;
}

export function Timeline({ detail, job, roles }: { detail: Details; job?: Job; roles: Summary["roles"] }) {
  const items = detail.record?.checkpoints || [];
  return <div className="space-y-6">
    <ol>
      {detail.plan.flow.map((role, i) => {
        const checkpoint = items[i];
        const current = job?.step === i && job.state === "running";
        return <li key={role} className="grid grid-cols-[1.5rem_1fr] items-start gap-3 border-b py-4">
          {checkpoint ? <CheckCircle2 className="mt-0.5 size-5 text-success" /> : current ?
            <PlayCircle className="mt-0.5 size-5 text-brand" /> : <CircleDashed className="mt-0.5 size-5 text-muted-foreground" />}
          <div className="min-w-0">
            <div className="flex flex-wrap justify-between gap-1">
              <h4 className="font-medium capitalize">{label(role)}</h4>
              <span className="font-mono text-xs">{checkpoint ? (checkpoint.elapsed_ns / 1e9).toFixed(3) + " s" : current ? "Running" : "Pending"}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{detail.plan.mode === "adaptive" ? "Offline experimental phase" : roles[role] || "Deterministic local step"}</p>
            {checkpoint && <details className="mt-2" open={role === "writer" || role === "crosscheck"}>
              <summary>Checkpoint {i + 1} · {detail.plan.mode !== "adaptive" && roles[role] ? "Private advisory" : "Calculation record"}</summary>
              <RecordText value={checkpoint.evidence} />
            </details>}
          </div>
        </li>;
      })}
    </ol>
    {detail.record && <>
      <div className="text-sm"><b>Evidence chain</b><RecordText value={detail.record.digest} /></div>
      <details><summary>Execution history</summary>{detail.record.events.slice().reverse().map((e, i) =>
        <div className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm" key={i}>
          <time className="font-mono text-xs">{utc(e.at)}</time><span>{e.kind} {e.cause}</span>
        </div>)}</details>
    </>}
  </div>;
}

export function Costs({ plan, job, usage }: { plan?: Plan; job?: Job; usage: Summary["usage"] }) {
  const entries = job ? usage.entries.filter(x => x.job === job.id) : [];
  return <div className="space-y-5">
    <h3 className="font-semibold">Whole ledger · USD</h3>
    <dl className="flex flex-wrap gap-x-8 gap-y-2">{[
      ["Committed", money(usage.committed)], ["Reconciled amount", money(usage.billed)],
      ["Unmatched", usage.unmatched.toString()],
    ].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 font-mono text-lg">{v}</dd></div>)}</dl>
    <p className="text-sm">Committed includes unresolved reservations. Usage comes from provider receipts. A finance signature links a separate billing record.</p>
    {plan && <><h3 className="font-semibold">Requested limits</h3>
      <dl className="divide-y">{Object.entries(plan.budget).map(([k, v]) =>
        <div key={k} className="flex flex-wrap justify-between gap-2 py-2">
          <dt className="capitalize">{label(k)}</dt><dd className="font-mono">{plan.rate && k !== "requests" ? money(v) : String(v)}</dd>
        </div>)}</dl>
      <p className="text-sm">{plan.rate ? "Maximum reservation per call " + money(plan.rate.reserved_nano) : "Local execution only. No provider budget."}</p>
    </>}
    {entries.map(e => <article className="border-t pt-3 text-sm" key={e.step}>
      <div className="flex flex-wrap justify-between gap-2"><b>Step {e.step} · {e.role}</b><Badge variant="outline">{e.status || (e.actual === null ? "Reserved" : "Unmatched")}</Badge></div>
      <div className="my-1 text-muted-foreground">{e.model}</div>
      <p className="font-mono">{money(e.committed)} committed · {e.amount === null ? "No settlement" : money(e.amount) + " settled"}</p>
      <p>{e.input ?? "—"} input · {e.cached ?? "—"} cached · {e.output ?? "—"} output</p>
    </article>)}
  </div>;
}

const providerActions = ["review", "reject", "budget", "execute", "verify", "dispute", "settle"];
const offlineActions = ["review", "reject", "implementation", "budget", "execute", "verify", "dispute"];

export function Approvals({ plan, detail, operate, send }: {
  plan: Plan; detail: Details; operate: boolean;
  send: (packet: Packet) => Promise<Challenge | undefined>;
}) {
  const [action, setAction] = useState("review");
  const [challenge, setChallenge] = useState<Challenge>();
  const [signature, setSignature] = useState("");
  const [step, setStep] = useState("");
  const [amount, setAmount] = useState("");
  const [proof, setProof] = useState("");
  const [busy, setBusy] = useState(false);
  const settlement = action === "settle";
  const actions = plan.mode === "adaptive" ? offlineActions : providerActions;
  const reset = () => { setChallenge(undefined); setSignature(""); };
  async function issue(op: string) {
    setBusy(true);
    try {
      const result = await send({ op, action, subject: plan.id, signature,
        ...(settlement ? { detail: { step: Number(step), amount: Number(amount), proof } } : {}) });
      if (op === "challenge") setChallenge(result);
      else reset();
    } finally { setBusy(false); }
  }
  function download() {
    if (!challenge) return;
    const url = URL.createObjectURL(new Blob([challenge.message], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = action + "-" + challenge.sha256 + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return <div className="space-y-4">
    <h3 className="font-semibold">Signed decisions</h3>
    {!detail.approvals.length && <p>No decisions recorded.</p>}
    {detail.approvals.map((x, i) => <div key={i} className="border-b pb-3">
      <div className="flex flex-wrap justify-between gap-1"><b className="capitalize">{x.action} · epoch {x.epoch}</b><time className="text-xs">{utc(x.at)}</time></div>
      <code className="block text-xs wrap-anywhere">{x.actor}</code>
    </div>)}
    <p>Review the complete plan and budget below. Sign the downloaded file on the authorized signer’s device. Enter only the detached signature.</p>
    <details><summary>Exact plan · {plan.id.slice(0, 12)}</summary><RecordText value={detail.plan} /></details>
    {plan.mode === "adaptive" && <p>Each phase requires separate signatures for scientific review,
      implementation review, local resources and execution, in that order. Independent verification
      of the sealed result is required before the next phase. Provider requests are disabled.</p>}
    <div className="flex flex-wrap gap-2">{actions.map(k => <Button variant={action === k ? "default" : "outline"} key={k}
      disabled={busy} size="sm" onClick={() => { reset(); setAction(k); }}>{k}</Button>)}</div>
    {settlement && <div className="space-y-3">
      <label>Receipt step (zero-based)<Input value={step} onChange={e => { reset(); setStep(e.target.value); }} /></label>
      <label>External amount in integer nanodollars<Input value={amount} onChange={e => { reset(); setAmount(e.target.value); }} /></label>
      <label>SHA-256 of independently retained proof<Input value={proof} onChange={e => { reset(); setProof(e.target.value); }} /></label>
    </div>}
    <Button variant="outline" disabled={busy || (settlement && (!step || !amount || !proof))} onClick={() => issue("challenge")}>Prepare {action} decision</Button>
    {challenge && <>
      <RecordText value={challenge.message} />
      <Button variant="secondary" onClick={download}><FileDown /> Download exact bytes</Button>
      <p className="text-xs wrap-anywhere">{challenge.namespace} · SHA-256 {challenge.sha256}</p>
      {operate && <>
        <label>Detached SSH signature<Textarea value={signature} autoComplete="off" spellCheck={false}
          onChange={e => setSignature(e.target.value)} /></label>
        <Button disabled={busy || !signature.startsWith("-----BEGIN SSH SIGNATURE-----")} onClick={() => issue("sign")}>
          Verify and record {action}
        </Button>
      </>}
    </>}
  </div>;
}
