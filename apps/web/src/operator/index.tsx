import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useState } from "react";
import { CircleStop, Layers3, LockKeyhole, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { command, type Challenge, type Details, type Packet, type Study, type Summary, Locked, label, utc } from "./api";
import { Approvals, Costs, OfflinePhases, Protocol, Timeline } from "./records";

const tabs = ["Protocol", "Approvals", "Execution & evidence", "Usage"];
const never = "CONNECTIVITY";
const styles = "rounded-xl border bg-card p-5 md:p-7";

function Operator() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Summary>();
  const [study, setStudy] = useState<Study>();
  const [detail, setDetail] = useState<Details>();
  const [round, setRound] = useState("");
  const [subject, setSubject] = useState("");
  const [tab, setTab] = useState(tabs[0]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [seq, setSeq] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = () => setSeq(v => v + 1);
  const locked = useCallback(() => {
    setStatus(undefined);
    setStudy(undefined);
    setDetail(undefined);
    setToken("");
    setRound("");
    setSubject("");
    setTab(tabs[0]);
    setNotice("");
  }, []);
  const fail = useCallback((e: unknown) => {
    if (e instanceof Locked) locked();
    setError(e instanceof Error ? e.message : "Operator unreachable");
  }, [locked]);
  const selected = round || status?.investigations.at(-1)?.id || "";
  const current = status?.investigations.find(x => x.id === selected);
  const studies = [...(status?.investigations || []), ...(status?.plans.some(x => x.study === never) ?
    [{ id: never, title: "Provider check", status: "Connectivity only" }] : [])];
  const plans = status?.plans.filter(x => x.study === selected.split("-R")[0]) || [];
  const plan = plans.find(x => x.id === subject) || plans[0];
  const job = status?.jobs.find(x => x.subject === plan?.id);
  const selectedId = plan?.id;
  useEffect(() => {
    if (!token) return;
    let fresh = true;
    command<Summary>({ op: "status" }, token).then(data => {
      if (fresh) setStatus(data);
    }).catch(e => { if (fresh) fail(e); });
    return () => { fresh = false; };
  }, [token, seq, fail]);
  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => setSeq(v => v + 1), status?.active.length ? 2000 : 12000);
    return () => clearInterval(timer);
  }, [token, status?.active.length]);
  useEffect(() => {
    let fresh = true;
    setStudy(undefined);
    if (selected && selected !== never && token) {
      command<Study>({ op: "study", round: selected }, token)
        .then(value => { if (fresh) setStudy(value); }).catch(e => { if (fresh) fail(e); });
    }
    return () => { fresh = false; };
  }, [selected, token, fail]);
  useEffect(() => {
    let fresh = true;
    if (selectedId && token) {
      command<Details>({ op: "inspect", subject: selectedId }, token)
        .then(value => { if (fresh) setDetail(value); }).catch(e => { if (fresh) fail(e); });
    } else setDetail(undefined);
    return () => { fresh = false; };
  }, [selectedId, status, token, fail]);

  async function send(packet: Packet) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await command<Challenge>(packet, token);
      if (packet.op !== "challenge") {
        setNotice(packet.op === "sign" ? "Signature verified and recorded." : "Recorded " + label(String(packet.op)) + ".");
        refresh();
      }
      return result;
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  function select(id: string) {
    setRound(id);
    setSubject("");
    setTab(tabs[0]);
    setError("");
    setDetail(undefined);
    setNotice("");
  }
  function apply(op: string) {
    const target = op === "emergency" ? "all jobs and revoke active authorizations" :
      (plan?.run + " · " + (plan?.rate?.model || "offline") + (job ? " · job " + job.id : ""));
    if (window.confirm(label(op).toUpperCase() + " " + target + "?")) {
      void send({ op, job: job?.id, subject: plan?.id });
    }
  }
  const ready = status?.operate && plan?.ready && (!plan.rate || status.live);
  const transition = !job ? "start" : ["paused", "suspended", "stopped"].includes(job.state) ? "resume" :
    (job.state === "queued" || (job.state === "running" && (job.expires || 0) <= (status?.now || 0))) ? "recover" : "";
  const inactive = !job || ["complete", "stopped", "failed"].includes(job.state);
  const fault = error && <p role="alert" className="my-4 rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>;
  return <>
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
        <div className="flex items-center gap-2"><Layers3 className="size-6 text-brand" />
          <span className="text-xl font-semibold tracking-tight">Dits</span>
          <span className="ml-2 border-l pl-4 text-sm">Research operator</span></div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline"><LockKeyhole /> Local only</Badge>
          {status && <>
            <Badge variant="secondary">{status.operate ? "Operator" : "Read only"}</Badge>
            <Button aria-label="Refresh status" variant="ghost" size="icon" onClick={refresh}><RefreshCw /></Button>
            <Button aria-label="Lock console" variant="ghost" size="icon" onClick={() => {
              void command({ op: "logout" }, token).catch(() => {});
              locked();
            }}><LogOut /></Button>
          </>}
        </div>
      </div>
    </header>
    {!token ? <main className="mx-auto max-w-lg px-4 pt-16 md:pt-32">
      <div className={styles}>
        <ShieldCheck className="mb-6 size-9 text-brand" />
        <h1 className="text-2xl font-semibold tracking-tight">Open the research ledger</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Use the temporary passphrase you set in this computer’s terminal. Keep API keys and signing keys out of the browser.</p>
        {fault}
        <form className="mt-6 space-y-3" onSubmit={async e => {
          e.preventDefault();
          const form = e.currentTarget;
          const passphrase = new FormData(form).get("local");
          form.reset();
          setBusy(true);
          setError("");
          try { setToken((await command<{ token: string }>({ op: "login", passphrase })).token); }
          catch (e) { fail(e); } finally { setBusy(false); }
        }}>
          <label className="block space-y-2 text-sm">Console passphrase
            <Input name="local" type="password" required autoComplete="off" maxLength={128} /></label>
          <Button type="submit" className="w-full" disabled={busy}>Unlock console</Button>
        </form>
      </div>
    </main> : !status ? <main className="mx-auto max-w-lg p-8">{fault || "Opening the local ledger…"}</main> :
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-semibold tracking-tight">Research ledger</h1>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {status.live ? "Provider dispatch permitted for signed plans" : "Provider dispatch disabled"}
            {status.enrolled ? " · Epoch " + status.epoch : " · Archive only · Signing authorities not enrolled"}
          </p></div>
        {status.operate && <Button variant="outline" className="text-destructive" onClick={() => apply("emergency")}><CircleStop /> Emergency stop</Button>}
      </div>
      {fault}
      <p role="status" className="mb-4 text-sm empty:hidden">{notice}</p>
      <div className="grid items-start gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
        <label className="grid min-w-0 gap-2 text-sm md:hidden">Select investigation
          <select className="min-w-0 max-w-full rounded-lg border bg-card p-3" value={selected}
            onChange={e => select(e.target.value)}>
            {studies.map(x => <option key={x.id} value={x.id}>{x.id} · {label(x.status)}</option>)}
          </select>
        </label>
        <aside className="hidden gap-2 md:grid">
          <h2 className="mb-1 text-sm font-medium">Investigations</h2>
          {studies.map(x =>
            <button key={x.id} onClick={() => select(x.id)} aria-current={x.id === selected}
              className={cn("rounded-lg border px-4 py-3 text-left hover:bg-muted", x.id === selected && "border-brand bg-brand-muted")}>
              <span className="font-mono text-xs">{x.id}</span>
              <span className="my-1 block text-sm font-medium leading-snug">{x.title}</span>
              <span className="text-xs capitalize text-muted-foreground">{label(x.status)}</span>
            </button>)}
        </aside>
        <section className={cn(styles, "min-w-0 text-sm leading-relaxed wrap-anywhere")}>
          <span className="font-mono text-xs text-muted-foreground">{selected}</span>
          <h2 className="mb-5 mt-2 text-xl font-semibold tracking-tight md:text-2xl">{current?.title || "Provider check"}</h2>
          {selected === status.adaptive.round && <OfflinePhases data={status.adaptive} selected={plan?.id}
            onSelect={id => { setSubject(id); setDetail(undefined); }} />}
          {plan ? <div className="mb-4 space-y-3 border-y py-4">
            <label className="flex flex-wrap items-center gap-3">Plan
              <select className="min-w-0 max-w-full rounded-md border bg-background p-1" value={plan.id}
                onChange={e => { setSubject(e.target.value); setDetail(undefined); }}>
                {plans.map(x => <option key={x.id} value={x.id}>{x.run} · {x.mode}</option>)}
              </select>
              <Badge variant="outline">{job?.state || (plan.decisions.includes("reject") ? "Rejected" :
                plan.expires <= status.now ? "Expired" : plan.ready ? "Authorized" : "Approval pending")}</Badge>
            </label>
            <div>{plan.rate?.model || "Offline"} · Deadline {utc(plan.expires)}</div>
            <p className="font-mono text-xs">{plan.decisions.join(" · ") || "No active approvals"}</p>
            {job && <>
              <p>Job {job.id} · {job.step} of {job.total} checkpoints {job.role && "· " + label(job.role)}</p>
              {plan.mode === "adaptive" && <p>{job.units} sealed experimental units · Zero API requests</p>}
              {status.referrals.some(x => x.job === job.id) && <p>Transferred to private publication review. Disclosure requires a separate decision.</p>}
              {status.pending_referrals.some(x => x.job === job.id) && <p role="alert">
                Publication handoff pending. After restoring the private register, run
                <code> python -B -E -m research.assisted refer {job.id}</code>.
              </p>}
              <div role="progressbar" aria-label="Checkpoint progress" aria-valuenow={job.step}
                aria-valuemin={0} aria-valuemax={job.total} className="flex gap-1">
                {Array.from({ length: job.total }, (_, i) => <span key={i}
                  className={cn("h-2 flex-1 rounded", i < job.step ? "bg-brand" : "bg-muted")} />)}
              </div>
            </>}
            {status.operate && <div className="flex flex-wrap gap-2">
              {transition && <Button className="capitalize" disabled={busy || !ready || status.active.length > 0} onClick={() => apply(transition)}>{transition}</Button>}
              <Button variant="outline" disabled={busy || !["queued", "running"].includes(job?.state || "")} onClick={() => apply("pause")}>Pause</Button>
              <Button variant="outline" disabled={busy || inactive} onClick={() => apply("stop")}>Stop</Button>
            </div>}
          </div> : <p className="mb-5 rounded-lg bg-muted p-3">{status.enrolled
            ? "No execution plan registered. Prepare a bounded plan in the local CLI before signing."
            : "Archive access only. Approval, spending and execution are locked."}</p>}
          <nav aria-label="Investigation detail" className="mb-6 grid grid-cols-2 gap-x-2 gap-y-1 border-b sm:flex sm:flex-wrap sm:gap-x-5">
            {tabs.map(t => <button key={t} className={cn("border-b-2 py-2 text-left", t === tab ? "border-brand font-semibold" : "border-transparent text-muted-foreground")}
              aria-current={t === tab} onClick={() => setTab(t)}>{t}</button>)}
          </nav>
          {tab === tabs[0] && (selected === never ? "One request for READY. No scientific prompts or experiments." : study ? <Protocol study={study} /> : "Loading protocol…")}
          {tab === tabs[1] && (plan && detail ? <Approvals key={plan.id + status.epoch} plan={plan} detail={detail} operate={status.operate} send={send} /> : "No decisions to sign.")}
          {tab === tabs[2] && (detail ? <Timeline detail={detail} job={job} roles={status.roles} /> : "No active execution. Historical results are under Protocol.")}
          {tab === tabs[3] && <Costs plan={plan} job={job} usage={status.usage} />}
        </section>
      </div>
    </main>}
  </>;
}

createRoot(document.getElementById("root")!).render(<Operator />);
