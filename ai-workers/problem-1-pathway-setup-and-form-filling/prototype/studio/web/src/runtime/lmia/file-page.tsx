// CS-98s1a (R1.98; concept screens/CS-98-lmia/concept.md r2 §4 "File (4, 5)", BR-11): the LMIA file page at
// /clients/lmia-files/:id (inside ClientsApp's staff frame) with its Recruitment step only: the clock strip ("day X of Y" for each required
// channel, its state, the earliest recruitment-complete and latest submission dates), Channels (log one), Candidates
// (record one, with its outcome and rejection reason, the same-name offer), the recruitment warnings, and the report.
// Reads and writes are CS-98b's and CS-98c's routes with the staff session; the day is the server's (RECRUITMENT_CLOCK),
// never the browser's. A value the release holds as Sample says "Sample". The board, Set-up's warnings and the other
// steps are CS-98s1's and CS-98s2's.
import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useWhere } from "@/components/frame";
import { Button, Field, Input, Notice, Pill, Select, Table } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { NewTabLink } from "@/components/new-tab-link";
import { staffApi, StaffApiError, staffToken, useStaffToken } from "@/modules/platform/session";
import { useCaseMe } from "@/runtime/clients";
import { CLOCK_STATE, SAMPLE_OUTCOMES, SAMPLE_REASONS, SAMPLE_TIP, channelRun, withSample } from "./words";
import { useRecording } from "@/lib/demo-chrome";

type Item = { code: string; label: string; sample: boolean; hired?: boolean; rejected?: boolean; needsRejectionReason?: boolean };
type Clock = { key: string; kinds: string[]; min: number | null; window: number | null; sample: boolean; day: number; state: string; words: string; earliestComplete: string | null; latestSubmission: string | null };
type Record_ = {
  today: string; stream: string; band: string;
  clock: { words: string; channels: Clock[]; sample: boolean; earliestRecruitmentComplete: string | null; latestSubmission: string | null };
  channels: { id: string; kind: string; kindLabel: string; wherePosted: string; link: string | null; startOn: string; endOn: string | null; activeUntilDecision: boolean }[];
  candidates: { id: string; name: string; receivedOn: string; channelId: string | null; outcome: string | null; outcomeRef: string | null; rejectionReason: string | null; rejectionReasonRef: string | null }[];
  warnings: { code: string; level: string; message: string; passed: unknown }[];
  lists: { channelKinds: Item[]; residenceStatuses: Item[]; outcomes: Item[]; rejectionReasons: Item[] };
};
type File = { case: { id: string; caseNumber: string; status: string }; job: { occupationRef: string; positionsRequested: number; stream: string; location: { label: string; address: string; province: string } | null }; currentStep: string | null; submitted: boolean };
const STEP: Record<string, string> = { SET_UP: "Set-up", EMPLOYER_ONBOARDING: "Employer onboarding", EMPLOYER_DOCUMENTS: "Employer documents", ADVERTISING_RECRUITMENT: "Advertising & recruitment", PREPARATION_QUALITY_CHECK: "Preparation & quality check", SUBMITTED: "Submitted", DECISION: "Decision", WORKERS_PERMITS: "Workers & permits", COMPLIANCE: "Compliance" };

/** Routed by ClientsApp (/clients/lmia-files/:id), inside its CaseStaffFrame. */
export function LmiaFilePage() {
  const { id = "" } = useParams();
  const token = useStaffToken();
  const file = useQuery({ queryKey: ["pf", "lmia-file", token, id], retry: false, queryFn: () => staffApi<File>(`/runtime/cases/${encodeURIComponent(id)}/corporate`) });
  const rec = useQuery({ queryKey: ["pf", "lmia-recruitment", token, id], retry: false, enabled: file.isSuccess, queryFn: () => staffApi<Record_>(`/runtime/cases/${encodeURIComponent(id)}/corporate/recruitment`) });
  useWhere(file.data ? [{ label: "Clients", to: "/clients" }, { label: `LMIA file ${file.data.case.caseNumber}` }] : null);
  if (file.isLoading) return <div className="mx-auto max-w-5xl space-y-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-40 w-full" /></div>;
  if (file.error instanceof StaffApiError && file.error.status === 404) return (
    <div className="mx-auto max-w-5xl space-y-4" data-no-lmia-file><h1 className="text-2xl font-semibold">LMIA file</h1>
      <Notice title="We can't find this LMIA file.">It may not exist, or it may not be one you can see. <Link className="text-text-link underline" to="/clients">Back to clients</Link></Notice></div>
  );
  if (file.isError || !file.data) return <Notice tone="danger" title="This LMIA file could not be loaded" action={<Button size="sm" variant="secondary" busy={file.isFetching} onClick={() => void file.refetch()}>Try again</Button>}>{file.error instanceof Error ? file.error.message : "Try again."}</Notice>;
  const f = file.data;
  return (
    <div className="mx-auto max-w-5xl min-w-0 space-y-5" data-lmia-file={f.case.caseNumber}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold [overflow-wrap:anywhere]">LMIA file {f.case.caseNumber}</h1>
        <p className="text-sm text-text-muted [overflow-wrap:anywhere]" data-lmia-header>Occupation {f.job.occupationRef} · {f.job.location ? `${f.job.location.label} (${f.job.location.province})` : "location not known"} · {f.job.positionsRequested} position{f.job.positionsRequested === 1 ? "" : "s"} · Stream {f.job.stream} · Current step: {f.currentStep ? STEP[f.currentStep] ?? f.currentStep : "not worked out yet"}{f.case.status === "CLOSED" ? " · Closed" : ""}</p>
      </header>
      <nav aria-label="Steps of this file" className="flex flex-wrap gap-2 text-sm"><a href="#recruitment" className="rounded-lg bg-primary/10 px-2 py-1 font-medium text-text-link" aria-current="true">Recruitment</a><span className="px-2 py-1 text-text-muted">The other steps come with CS-98s1 and CS-98s2.</span></nav>
      <section id="recruitment" aria-labelledby="recruitment-h" className="space-y-5">
        <h2 id="recruitment-h" className="text-lg font-semibold">Recruitment</h2>
        {rec.isLoading ? <Skeleton className="h-40 w-full" />
          : rec.isError || !rec.data ? <Notice tone="danger" title="The recruitment record could not be loaded" action={<Button size="sm" variant="secondary" busy={rec.isFetching} onClick={() => void rec.refetch()}>Try again</Button>}>{rec.error instanceof Error ? rec.error.message : "Try again."}</Notice>
          : <Recruitment caseId={f.case.id} r={rec.data} reread={() => void rec.refetch()} readOnly={f.case.status === "CLOSED"} />}
      </section>
    </div>
  );
}

function SampleMark({ sample }: { sample: boolean }) { const recording = useRecording(); return (sample ? (recording ? null : <Pill tone="warn" title={SAMPLE_TIP}>Sample</Pill>) : <span className="text-xs text-text-muted" title="The release's row cites ESDC's page, its words and the day read.">Cited from ESDC</span>); }

function Recruitment({ caseId, r, reread, readOnly }: { caseId: string; r: Record_; reread: () => void; readOnly: boolean }) {
  const me = useCaseMe();
  const edits = me.keys.includes("agent/case:edit") && !readOnly;
  const kindLabel = (k: string) => r.lists.channelKinds.find((x) => x.code === k)?.label ?? k;
  return (
    <>
      <div className="space-y-2 rounded-xl border border-border bg-surface-raised p-4" data-clock-strip>
        <p className="text-sm">Today on this file: <span className="font-medium tabular-nums" data-clock-today>{r.today}</span></p>
        <ul className="space-y-2" aria-label="Advertising clock, one line per required channel">
          {r.clock.channels.map((c) => (
            <li key={c.key} className="flex flex-wrap items-center gap-2 text-sm" data-clock-line={c.key} data-clock-state={c.state}>
              <span className="font-medium [overflow-wrap:anywhere]">{c.kinds.map(kindLabel).join(" or ")}</span>
              <Pill tone={CLOCK_STATE[c.state]?.tone ?? "neutral"}>{CLOCK_STATE[c.state]?.word ?? c.state}</Pill>
              <span data-clock-words>{c.state === "NOT_STARTED" && c.min !== null ? `day 0 of ${c.min}` : c.words}</span>
              <SampleMark sample={c.sample} />
            </li>))}
        </ul>
        {!r.clock.channels.length ? <p className="text-sm text-text-muted">{r.clock.words}</p> : null}
        <p className="text-sm text-text-muted" data-clock-dates>Earliest recruitment complete: {r.clock.earliestRecruitmentComplete ?? "not known yet"} · Latest submission: {r.clock.latestSubmission ?? "not known yet"}</p>
      </div>
      {r.warnings.length ? <section aria-labelledby="rec-warnings" className="space-y-1" data-rec-warnings>
        <h3 id="rec-warnings" className="text-base font-semibold">Warnings</h3>
        <ul className="space-y-1">{r.warnings.map((w, i) => <li key={`${w.code}-${i}`} className="flex flex-wrap items-center gap-2 text-sm"><Pill tone={w.level === "CRITICAL" ? "danger" : "warn"}>{w.level === "CRITICAL" ? "Critical" : w.level === "MAJOR" ? "Major" : w.level}</Pill><span className="[overflow-wrap:anywhere]">{w.message}</span>{w.passed ? <Pill>Passed</Pill> : null}</li>)}</ul>
      </section> : null}
      <Channels caseId={caseId} r={r} edits={edits} reread={reread} />
      <Candidates caseId={caseId} r={r} edits={edits} reread={reread} />
      <Report caseId={caseId} />
    </>
  );
}

function useForm<T extends Record<string, string | boolean>>(init: T) {
  const [v, setV] = React.useState(init);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const set = (k: keyof T) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { const x = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value; setV((o) => ({ ...o, [k]: x })); setErrors((o) => ({ ...o, [k as string]: "" })); };
  /** Sends; a refusal puts the server's words on the field it names (and in the summary). */
  async function send(fn: () => Promise<unknown>, done: () => void, onProblem?: (e: StaffApiError) => boolean) {
    setBusy(true); setProblem(null); setErrors({});
    try { await fn(); done(); }
    catch (e) {
      if (e instanceof StaffApiError) { if (onProblem?.(e)) return; setErrors(Object.fromEntries(Object.entries(e.problem.fields ?? {}).map(([k, x]) => [k.replace(/^candidates\.0\./, ""), String(x)]))); setProblem(e.message); }
      else setProblem("Not saved: the server could not be reached. Try again.");
    } finally { setBusy(false); }
  }
  return { v, setV, set, errors, setErrors, problem, busy, send };
}

function Channels({ caseId, r, edits, reread }: { caseId: string; r: Record_; edits: boolean; reread: () => void }) {
  const recording = useRecording();   // copy lint: a film hides the Sample words
  const [adding, setAdding] = React.useState(false);
  const clockOf = (kind: string) => r.clock.channels.find((c) => c.kinds.includes(kind));
  const kinds = r.lists.channelKinds;
  const form = useForm({ kind: kinds[0]?.code ?? "", wherePosted: "", link: "", startOn: r.today, endOn: "", activeUntilDecision: false });
  const opener = React.useRef<HTMLButtonElement>(null), first = React.useRef<HTMLSelectElement>(null);
  React.useEffect(() => { if (adding) first.current?.focus(); }, [adding]);   // keyboard: the form opens on its first field
  const save = () => form.send(() => staffApi(`/runtime/cases/${encodeURIComponent(caseId)}/corporate/recruitment/channels`, { method: "POST", json: { kind: form.v.kind, wherePosted: form.v.wherePosted, ...(form.v.link.trim() ? { link: form.v.link.trim() } : {}), startOn: form.v.startOn, ...(form.v.endOn ? { endOn: form.v.endOn } : {}), ...(form.v.activeUntilDecision ? { activeUntilDecision: true } : {}) } }),
    () => { setAdding(false); form.setV({ kind: kinds[0]?.code ?? "", wherePosted: "", link: "", startOn: r.today, endOn: "", activeUntilDecision: false }); reread(); requestAnimationFrame(() => opener.current?.focus()); });
  return (
    <section aria-labelledby="rec-channels" className="space-y-2" data-rec-channels>
      <div className="flex flex-wrap items-center gap-3"><h3 id="rec-channels" className="text-base font-semibold">Channels</h3>
        {edits && !adding ? <Button ref={opener} size="sm" onClick={() => setAdding(true)} data-log-channel>Log a channel</Button> : null}</div>
      {r.channels.length ? <div className="overflow-x-auto"><Table dense label="Advertising channels" head={["Channel", "Where posted", "Dates", "Clock"]}>{r.channels.map((c) => (
        <tr key={c.id} data-channel={c.id}><td className="[overflow-wrap:anywhere]">{c.kindLabel}</td><td className="[overflow-wrap:anywhere]">{c.link && /^https?:\/\//i.test(c.link) ? <NewTabLink href={c.link} reason="outside site: the job ad where it is posted">{c.wherePosted}</NewTabLink> : c.wherePosted}</td>
          <td className="tabular-nums">{c.startOn} to {c.endOn ?? (c.activeUntilDecision ? "the decision" : "no end date")}</td><td data-channel-clock>{(() => { const k = clockOf(c.kind); return k ? <span className="flex flex-wrap items-center gap-2">{channelRun(c, r.today, k.min)}<SampleMark sample={k.sample} /></span> : "not a required channel"; })()}</td></tr>))}</Table></div>
        : <p className="text-sm text-text-muted" data-no-channels>No channel logged yet. Log where the job is advertised; the clock starts on its start date.</p>}
      {adding ? <form className="space-y-3 rounded-lg border border-border p-3" data-channel-form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        {form.problem ? <Notice tone="danger" title="The channel was not logged">{form.problem}</Notice> : null}
        {!kinds.length ? <Notice tone="warn" title="The release lists no channel kind for this stream">Nothing can be logged until the release lists them.</Notice> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Channel" error={form.errors.kind}><Select ref={first} value={form.v.kind} onChange={form.set("kind")} data-channel-kind>{kinds.map((k) => <option key={k.code} value={k.code}>{withSample(k.label, k.sample, recording)}</option>)}</Select></Field>
          <Field label="Where it is posted" error={form.errors.wherePosted}><Input value={form.v.wherePosted} onChange={form.set("wherePosted")} maxLength={300} data-channel-where /></Field>
        </div>
        <Field label="Web address (optional)" error={form.errors.link}><Input type="url" value={form.v.link} onChange={form.set("link")} maxLength={500} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date" error={form.errors.startOn}><Input type="date" value={form.v.startOn} onChange={form.set("startOn")} data-channel-start /></Field>
          <Field label="End date (optional)" error={form.errors.endOn}><Input type="date" value={form.v.endOn} onChange={form.set("endOn")} data-channel-end /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.v.activeUntilDecision} onChange={form.set("activeUntilDecision")} className="size-4" />Stays posted until the decision</label>
        <div className="flex gap-2"><Button type="submit" busy={form.busy} data-channel-save>Log the channel</Button><Button type="button" variant="secondary" onClick={() => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); }}>Cancel</Button></div>
      </form> : null}
    </section>
  );
}

function Candidates({ caseId, r, edits, reread }: { caseId: string; r: Record_; edits: boolean; reread: () => void }) {
  const recording = useRecording();   // copy lint: a film hides the Sample words
  const [adding, setAdding] = React.useState(false);
  const outcomes = r.lists.outcomes.length ? r.lists.outcomes : SAMPLE_OUTCOMES, reasons = r.lists.rejectionReasons.length ? r.lists.rejectionReasons : SAMPLE_REASONS;
  const sampleLists = !r.lists.outcomes.length || !r.lists.rejectionReasons.length;
  const statuses = r.lists.residenceStatuses;
  const blank = { name: "", receivedOn: r.today, channelId: r.channels[0]?.id ?? "", residenceStatusRef: "", outcomeRef: "", rejectionReasonRef: "" };
  const form = useForm(blank);
  const [same, setSame] = React.useState<string | null>(null);
  const opener = React.useRef<HTMLButtonElement>(null), first = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (adding) first.current?.focus(); }, [adding]);   // keyboard: the form opens on its first field
  // Break report #1, #4: a rejection asks for its reason here (Sample "Rejected", or the release's residence status that
  // BR-11 flags), and a hire takes none, so the CRITICAL rule and the screen agree.
  const outcome = outcomes.find((o) => o.code === form.v.outcomeRef) as Item | undefined, status = statuses.find((x) => x.code === form.v.residenceStatusRef);
  const noReason = outcome?.hired === true, needsReason = !noReason && (outcome?.rejected === true || status?.needsRejectionReason === true);
  const save = (differentPerson = false) => needsReason && !form.v.rejectionReasonRef ? form.setErrors({ rejectionReasonRef: "Give the rejection reason: a rejected applicant needs one." }) : form.send(() => staffApi(`/runtime/cases/${encodeURIComponent(caseId)}/corporate/recruitment/candidates`, { method: "POST", json: { candidates: [{ name: form.v.name, receivedOn: form.v.receivedOn, channelId: form.v.channelId || null, ...(statuses.length ? { residenceStatusRef: form.v.residenceStatusRef || null } : {}), outcomeRef: form.v.outcomeRef || null, rejectionReasonRef: noReason ? null : form.v.rejectionReasonRef || null }], ...(differentPerson ? { differentPerson: true } : {}) } }),
    () => { setSame(null); setAdding(false); form.setV(blank); reread(); requestAnimationFrame(() => opener.current?.focus()); },
    (e) => { if (e.problem.code === "SAME_NAME") { setSame(e.message); return true; } return false; });
  const channel = (id: string | null) => r.channels.find((c) => c.id === id)?.wherePosted ?? "no channel";
  return (
    <section aria-labelledby="rec-candidates" className="space-y-2" data-rec-candidates>
      <div className="flex flex-wrap items-center gap-3"><h3 id="rec-candidates" className="text-base font-semibold">Candidates</h3>
        {edits && !adding ? <Button ref={opener} size="sm" variant="secondary" onClick={() => setAdding(true)} data-record-candidate>Record a candidate</Button> : null}</div>
      <p className="text-xs text-text-muted">Staff only: the employer and the worker never see this list.</p>
      {r.candidates.length ? <div className="overflow-x-auto"><Table dense label="Candidates" head={["Name", "Received", "Channel", "Outcome", "Rejection reason"]}>{r.candidates.map((c) => (
        <tr key={c.id} data-candidate={c.id}><td className="[overflow-wrap:anywhere]">{c.name}</td><td className="tabular-nums">{c.receivedOn}</td><td className="[overflow-wrap:anywhere]">{channel(c.channelId)}</td><td>{labelOf(outcomes, c.outcomeRef) ?? c.outcome ?? "not recorded"}</td><td className="[overflow-wrap:anywhere]">{labelOf(reasons, c.rejectionReasonRef) ?? c.rejectionReason ?? "none"}</td></tr>))}</Table></div>
        : <p className="text-sm text-text-muted" data-no-candidates>No candidate recorded yet: one line per applicant.</p>}
      {adding ? <form className="space-y-3 rounded-lg border border-border p-3" data-candidate-form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        {form.problem ? <Notice tone="danger" title="The candidate was not recorded">{form.problem}</Notice> : null}
        {same ? <Notice tone="warn" title="Same person?" action={<span className="flex gap-2"><Button size="sm" type="button" onClick={() => void save(true)} busy={form.busy}>Different person</Button><Button size="sm" type="button" variant="secondary" onClick={() => setSame(null)}>Same person: don't add</Button></span>}>{same}</Notice> : null}
        {sampleLists && !recording ? <p className="text-xs text-text-muted"><Pill tone="warn" title={SAMPLE_TIP}>Sample</Pill> The release has no outcome or rejection-reason list yet: these are Sample words.</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Applicant's name" error={form.errors.name}><Input ref={first} value={form.v.name} onChange={form.set("name")} maxLength={200} data-candidate-name /></Field>
          <Field label="Date received" error={form.errors.receivedOn}><Input type="date" value={form.v.receivedOn} onChange={form.set("receivedOn")} /></Field>
        </div>
        <Field label="Channel" error={form.errors.channelId}><Select value={form.v.channelId} onChange={form.set("channelId")} data-candidate-channel><option value="">No channel</option>{r.channels.map((c) => <option key={c.id} value={c.id}>{c.wherePosted}</option>)}</Select></Field>
        {statuses.length ? <Field label="Residence status" error={form.errors.residenceStatusRef}><Select value={form.v.residenceStatusRef} onChange={form.set("residenceStatusRef")} data-candidate-status><option value="">Not recorded</option>{statuses.map((o) => <option key={o.code} value={o.code}>{withSample(o.label, o.sample, recording)}</option>)}</Select></Field> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Outcome" error={form.errors.outcomeRef}><Select value={form.v.outcomeRef} onChange={form.set("outcomeRef")} data-candidate-outcome><option value="">Not decided</option>{outcomes.map((o) => <option key={o.code} value={o.code}>{withSample(o.label, o.sample, recording)}</option>)}</Select></Field>
          <Field label={needsReason ? "Rejection reason (needed)" : "Rejection reason"} error={form.errors.rejectionReasonRef}><Select value={noReason ? "" : form.v.rejectionReasonRef} disabled={noReason} onChange={form.set("rejectionReasonRef")} data-candidate-reason><option value="">None</option>{reasons.map((o) => <option key={o.code} value={o.code}>{withSample(o.label, o.sample, recording)}</option>)}</Select></Field>
        </div>
        <div className="flex gap-2"><Button type="submit" busy={form.busy} data-candidate-save>Record the candidate</Button><Button type="button" variant="secondary" onClick={() => { setAdding(false); setSame(null); requestAnimationFrame(() => opener.current?.focus()); }}>Cancel</Button></div>
      </form> : null}
    </section>
  );
}
const labelOf = (xs: { code: string; label: string }[], code: string | null) => (code ? xs.find((x) => x.code === code)?.label ?? null : null);

function Report({ caseId }: { caseId: string }) {
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  async function download() {
    setBusy(true); setProblem(null);
    try {
      const token = staffToken();
      const res = await fetch(`/api/runtime/cases/${encodeURIComponent(caseId)}/corporate/recruitment/report`, { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {} });
      if (!res.ok) { const p = await res.json().catch(() => ({})) as { detail?: string; title?: string }; setProblem(p.detail ?? p.title ?? "The report could not be made. Try again."); return; }
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "recruitment-report.pdf";
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch { setProblem("The report could not be made: the server could not be reached. Try again."); }
    finally { setBusy(false); }
  }
  return (
    <section aria-labelledby="rec-report" className="space-y-2" data-rec-report>
      <h3 id="rec-report" className="text-base font-semibold">Report</h3>
      <p className="text-sm text-text-muted">The final recruitment report: every channel with its clock, and every candidate with the outcome and reason.</p>
      {problem ? <Notice tone="danger" title="No report">{problem}</Notice> : null}
      <Button variant="secondary" busy={busy} onClick={() => void download()} data-download-report>Download the report</Button>
    </section>
  );
}
