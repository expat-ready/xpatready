// PF-117 part 3 (R1.117; SA-7-4, -5, -6, -10, -15, -22, -23, -30; SA-2-26): our console's Staff page. The list from part 1's
// `GET /api/system/staff` exactly as answered (status, role and country filters in the address; Show deactivated), the
// Invite form (full name, work email, roles each with its one-line job, countries only for Content publisher, pre-set to
// Canada: SA7-D15), and the row actions (Resend, Cancel invite, Deactivate with a reason, Reactivate, Reset two-step, End
// sessions), each sent through "Confirm it's you" when the server asks for a step-up (SA-7-10; confirm-its-you.tsx). After
// deactivating an account manager the handover prompt (part 2's answer; "Move all N firms to ___", R9-23) moves their
// firms. Every refusal shows the server's own words; nothing is judged here.
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Select, Table, Textarea } from "@/components/ui/controls";
import { queryClient } from "@/lib/api";
import { momentWords } from "./contract";
import { SystemFrame, takeArrival, useSystemStaff } from "./frame";
import { StepUpCancelled, useStepUp } from "./confirm-its-you";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { NOT_YOURS } from "./placeholders/sections";
import { actionsFor, CONTENT_PUBLISHER, DEFAULT_COUNTRY, Deactivated, FIRM_EDIT_KEY, ROLES, STAFF_COPY as C, STAFF_LIST_KEY, STAFF_MANAGE_KEY, STAFF_STATUSES, StaffList, type Handover, type RowAction, type StaffRow } from "./staff-contract";

// The server's own words (its detail already names the fields it refuses).
const wordsOf = (e: unknown) => e instanceof SystemApiError ? e.message : "Something went wrong. Nothing was changed; please try again.";
// A staff change can change a firm's account manager (inactive, handed over): both lists are read again.
const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["sys", "staff"] }), queryClient.invalidateQueries({ queryKey: ["sys", "firms"] })]);

type Run = <T>(fn: () => Promise<T>) => Promise<T>;

function InviteDialog({ open, onClose, run, onDone, returnFocus }: { returnFocus: () => HTMLElement | null; open: boolean; onClose: () => void; run: Run; onDone: (msg: string) => void }) {
  const [reason, setReason] = React.useState(""), [name, setName] = React.useState(""), [email, setEmail] = React.useState(""), [roles, setRoles] = React.useState<string[]>([]), [country, setCountry] = React.useState(DEFAULT_COUNTRY);
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null), [fields, setFields] = React.useState<Record<string, string>>({});
  const publisher = roles.includes(CONTENT_PUBLISHER), owner = roles.includes("platform-owner");
  const send = async () => {
    const f: Record<string, string> = {};
    if (!name.trim()) f.displayName = "Give their full name.";
    if (!email.trim()) f.email = "Give their work email.";
    if (!roles.length) f.roles = "Choose at least one role.";
    // Breaker r1 M2: giving the Platform Owner role needs a written reason (staff.ts, R1.10 A4); asked here, said before sending.
    if (owner && !reason.trim()) f.reason = C.ownerReason;
    const codes = country.split(/[\s,]+/).filter(Boolean).map((c) => c.toUpperCase());
    if (publisher && (!codes.length || codes.some((c) => !/^[A-Z]{2}$/.test(c)))) f.countries = "Two-letter country codes, such as CA, or CA, US.";
    setFields(f); setError(null);
    if (Object.keys(f).length) return;
    setBusy(true);
    try {
      await run(() => systemApi("/staff", { method: "POST", json: { displayName: name.trim(), email: email.trim(), roles, ...(publisher ? { countries: codes } : {}), ...(owner ? { reason: reason.trim() } : {}) } }));
      onDone(C.done.invite(email.trim().toLowerCase())); onClose();
    } catch (e) {
      if (e instanceof StepUpCancelled) return;
      setError(wordsOf(e));
      if (e instanceof SystemApiError && e.problem.fields) setFields(Object.fromEntries(Object.entries(e.problem.fields).map(([k, v]) => [k, String(v)])));
    } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }} returnFocus={returnFocus} title={C.inviteTitle} description={C.inviteLead} wide
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button busy={busy} onClick={() => void send()} data-invite-send>Send invite</Button></>}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void send(); }} noValidate data-invite-form>
        <Field label="Full name" error={fields.displayName ?? null}><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-field="displayName" aria-invalid={!!fields.displayName || undefined} /></Field>
        <Field label="Work email" error={fields.email ?? null}><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" data-field="email" aria-invalid={!!fields.email || undefined} /></Field>
        <fieldset className="flex flex-col gap-2" aria-describedby={fields.roles ? "invite-roles-error" : undefined}>
          <legend className="text-sm font-medium">Roles</legend>
          {ROLES.map((r) => <label key={r.code} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-4" checked={roles.includes(r.code)} data-role={r.code}
              onChange={(e) => setRoles((old) => e.target.checked ? [...old, r.code] : old.filter((x) => x !== r.code))} />
            <span><span className="font-medium">{r.name}</span><span className="block text-text-muted">{r.job}</span></span></label>)}
          {fields.roles ? <p id="invite-roles-error" className="text-sm text-text-danger">{fields.roles}</p> : null}
        </fieldset>
        {publisher ? <Field label="Countries" hint="Content publisher works only on these. Two-letter codes, separated by commas." error={fields.countries ?? null}>
          <Input value={country} onChange={(e) => setCountry(e.target.value)} maxLength={60} className="w-48 uppercase" data-field="countries" aria-invalid={!!fields.countries || undefined} /></Field> : null}
        {owner ? <Field label={C.reasonLabel} hint={C.ownerReasonHint} error={fields.reason ?? null}><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} data-field="reason" aria-invalid={!!fields.reason || undefined} /></Field> : null}
        {error ? <Notice tone="danger" title="Not sent"><span role="alert" data-invite-error>{error}</span></Notice> : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

function ActionDialog({ ask, onClose, run, onDone, returnFocus }: { returnFocus: () => HTMLElement | null; ask: { action: RowAction; row: StaffRow }; onClose: () => void; run: Run; onDone: (msg: string, handover?: { name: string; staffId: string; h: Handover }) => void }) {
  const [reason, setReason] = React.useState(""), [verified, setVerified] = React.useState(false), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const { action, row } = ask;
  const needsReason = action === "deactivate" || action === "reset";
  const path = { resend: "resend-invite", cancel: "cancel-invite", deactivate: "deactivate", reactivate: "reactivate", reset: "reset-mfa", end: "end-sessions" }[action];
  const go = async () => {
    // Both routes require a written reason (@SystemReason: 400 REASON_REQUIRED); said here before anything is sent.
    if (needsReason && !reason.trim()) { setError(C.reasonNeeded); return; }
    if (action === "reset" && !verified) { setError("Tick that you checked who they are first."); return; }
    setBusy(true); setError(null);
    try {
      const json = action === "reset" ? { reason: reason.trim(), verified } : needsReason ? { reason: reason.trim() } : {};
      const out = await run(() => systemApi<unknown>(`/staff/${row.staffId}/${path}`, { method: "POST", json }));
      const d = action === "deactivate" ? Deactivated.safeParse(out) : null;
      const h = d?.success && d.data.handover?.firms.length ? d.data.handover : null;
      onDone(C.done[action](row.name), h ? { name: row.name, staffId: row.staffId, h } : undefined); onClose();
    } catch (e) { if (!(e instanceof StepUpCancelled)) { setError(wordsOf(e)); void refresh(); } }   // breaker r1 m4: the row may be stale
    finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} returnFocus={returnFocus} title={`${C.action[action]}: ${row.name}`} description={C.confirm[action]}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button busy={busy} variant={action === "deactivate" ? "destructive" : undefined} onClick={() => void go()} data-action-confirm={action}>{C.action[action]}</Button></>}>
      <p className="text-sm [overflow-wrap:anywhere]">{row.email}</p>
      {needsReason ? <Field label={C.reasonLabel} hint={C.reasonHint} className="mt-3"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} data-field="reason" /></Field> : null}
      {action === "reset" ? <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4" checked={verified} onChange={(e) => setVerified(e.target.checked)} data-field="verified" />{C.verified}</label> : null}
      {error ? <Notice tone="danger" title="Not done" className="mt-3"><span role="alert" data-action-error>{error}</span></Notice> : null}
    </Dialog>
  );
}

function HandoverDialog({ of, onClose, run, onDone, returnFocus }: { returnFocus: () => HTMLElement | null; of: { name: string; staffId: string; h: Handover }; onClose: () => void; run: Run; onDone: (msg: string) => void }) {
  const me = useSystemStaff();
  const [to, setTo] = React.useState(of.h.eligible[0]?.staffId ?? ""), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const n = of.h.firms.length, may = me.keys.includes(FIRM_EDIT_KEY), choices = of.h.eligible;
  const go = async () => {
    const target = choices.find((c) => c.staffId === to);
    if (!target) { setError("Choose who takes them."); return; }
    setBusy(true); setError(null);
    try { await run(() => systemApi(`/staff/${of.staffId}/handover`, { method: "POST", json: { to } })); onDone(C.done.handover(n, target.name)); onClose(); }
    catch (e) { if (!(e instanceof StepUpCancelled)) setError(wordsOf(e)); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} returnFocus={returnFocus} title={C.handoverTitle} description={C.handoverLead(of.name, n)}
      footer={<><Button variant="outline" onClick={onClose}>{C.handoverLater}</Button>{may && choices.length ? <Button busy={busy} onClick={() => void go()} data-handover-confirm>{C.handoverAll(n)}</Button> : null}</>}>
      <ul className="list-disc pl-5 text-sm" data-handover-firms>{of.h.firms.map((f) => <li key={f.firmId}>{f.name}</li>)}</ul>
      {!may ? <Notice tone="info" className="mt-3">{C.handoverNoKey}</Notice>
        : !choices.length ? <Notice tone="warn" className="mt-3">{C.handoverNone}</Notice>
          : <Field label={C.handoverTo} className="mt-3"><Select value={to} onChange={(e) => setTo(e.target.value)} data-field="handover-to">
            {choices.map((c) => <option key={c.staffId} value={c.staffId}>{c.name}</option>)}</Select></Field>}
      {error ? <Notice tone="danger" title="Not moved" className="mt-3"><span role="alert" data-handover-error>{error}</span></Notice> : null}
    </Dialog>
  );
}

function StaffBody() {
  const token = useSystemToken(), me = useSystemStaff();
  const [params, setParams] = useSearchParams();
  const qs = new URLSearchParams();
  for (const k of ["status", "role", "country", "showDeactivated"]) { const v = params.get(k); if (v) qs.set(k, v); }
  const query = qs.toString() ? `?${qs}` : "";
  const mayList = me.keys.includes(STAFF_LIST_KEY);
  const list = useQuery({ queryKey: ["sys", "staff", query, token], enabled: !!token && mayList, retry: false, placeholderData: keepPreviousData, queryFn: async () => StaffList.parse(await systemApi(`/staff${query}`)) });
  const put = (k: string, v: string | null) => setParams((old) => { const p = new URLSearchParams(old); if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });
  const [country, setCountry] = React.useState(params.get("country") ?? "");
  const { run, dialog } = useStepUp();
  const [inviting, setInviting] = React.useState(false), [ask, setAsk] = React.useState<{ action: RowAction; row: StaffRow } | null>(null);
  const [handover, setHandover] = React.useState<{ name: string; staffId: string; h: Handover } | null>(null), [done, setDone] = React.useState<string | null>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  // Breaker r1 m3: focus goes back where the dialog was opened from (its row's button when still there, else the heading).
  const opener = React.useRef<{ sel: string } | null>(null);
  const back = () => (opener.current ? document.querySelector<HTMLElement>(opener.current.sel) : null) ?? heading.current;
  React.useEffect(() => { if (list.data && takeArrival()) heading.current?.focus(); }, [!!list.data]);   // eslint-disable-line react-hooks/exhaustive-deps -- the first answer after a sign-in
  const finished = (msg: string, h?: { name: string; staffId: string; h: Handover }) => { setDone(msg); void refresh(); if (h) setHandover(h); };
  const d = list.data;
  // BR-1 (console routes): one of our staff without the list key reads the no-key words; nothing is asked of the server.
  if (!mayList) return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-staff-page><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.title}</h1>
    <Notice tone="warn"><span data-not-yours="/system/staff">{NOT_YOURS}</span></Notice></div>;
  if (!d && !list.isError) return <p role="status" className="text-sm text-text-muted" data-loading>Loading the staff…</p>;
  const refused = list.error instanceof SystemApiError ? list.error : null;
  const title = <header className="flex flex-wrap items-start justify-between gap-3"><div>
    <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.title}</h1>
    <p className="mt-1 text-sm text-text-muted">{C.lead}</p></div>
    {me.keys.includes(STAFF_MANAGE_KEY) && refused?.status !== 403 ? <Button onClick={() => { opener.current = { sel: "[data-invite-open]" }; setInviting(true); }} data-invite-open>{C.invite}</Button> : null}</header>;
  if (refused?.status === 403) return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-staff-page>{title}<Notice tone="danger" title="Not available"><span data-staff-error>{refused.message}</span></Notice></div>;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4" data-staff-page>
      {title}
      {done ? <Notice tone="ok"><span role="status" data-staff-done>{done}</span></Notice> : null}
      <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Filters">
        <Field label="Status" className="w-48"><Select value={params.get("status") ?? ""} onChange={(e) => put("status", e.target.value || null)} data-filter="status">
          <option value="">Any status</option>{STAFF_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
        <Field label="Role" className="w-48"><Select value={params.get("role") ?? ""} onChange={(e) => put("role", e.target.value || null)} data-filter="role">
          <option value="">Any role</option>{ROLES.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</Select></Field>
        <Field label="Country" className="w-32"><Input value={country} maxLength={2} className="uppercase" data-filter="country" onChange={(e) => setCountry(e.target.value)}
          onBlur={() => put("country", country.trim() || null)} onKeyDown={(e) => { if (e.key === "Enter") put("country", country.trim() || null); }} /></Field>
        <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={params.get("showDeactivated") === "true"} data-filter="showDeactivated"
          onChange={(e) => put("showDeactivated", e.target.checked ? "true" : null)} />{C.showDeactivated}</label>
      </div>
      {list.isFetching && d ? <p role="status" className="sr-only">Updating the staff…</p> : null}
      {list.isError ? <Notice tone="danger" title={refused?.problem.title ?? "Not available"} action={refused && refused.status < 500
          ? <Button variant="outline" size="sm" onClick={() => { setCountry(""); setParams(new URLSearchParams()); }}>Clear filters</Button>
          : <Button variant="outline" size="sm" onClick={() => void list.refetch()}>Retry</Button>}>
          <span data-staff-error>{refused ? wordsOf(refused) : C.loadFailed}</span></Notice>
        : !d ? null : !d.staff.length ? <p data-staff-empty className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">{C.empty}</p>
          : <Table label="Staff" head={["Name", "Roles", "Status", "Last sign-in", "Countries", "Actions"]}>
            {d.staff.map((s) => <tr key={s.staffId} data-staff-row={s.email}>
              <td className="min-w-48 [overflow-wrap:anywhere]"><span className="font-medium">{s.name}</span><span className="block text-xs text-text-muted">{s.email}</span></td>
              <td>{s.roles.map((r) => r.name).join(", ") || "None"}</td>
              <td data-staff-status>{s.status}</td>
              <td className="whitespace-nowrap">{s.lastSignInAt ? momentWords(s.lastSignInAt) : C.never}</td>
              <td>{s.countries.join(", ") || "—"}</td>
              <td><div className="flex flex-wrap gap-1">{(s.staffId === me.staffId ? [] : actionsFor(s.status, me.keys, s.roles.some((r) => r.code === "platform-owner"))).map((a) =>
                <Button key={a} variant="outline" size="sm" data-row-action={a} aria-label={`${C.action[a]}: ${s.name}`} onClick={() => { opener.current = { sel: `[data-staff-row="${CSS.escape(s.email)}"] [data-row-action="${a}"]` }; setAsk({ action: a, row: s }); }}>{C.action[a]}</Button>)}</div></td>
            </tr>)}
          </Table>}
      {d ? <p className="text-xs text-text-muted">{d.staff.length} {d.staff.length === 1 ? "person" : "people"}</p> : null}
      {inviting ? <InviteDialog open onClose={() => setInviting(false)} run={run} onDone={finished} returnFocus={back} /> : null}
      {/* Each dialog mounts fresh per opening (keyed), so no field carries over from the last one. */}
      {ask ? <ActionDialog key={`${ask.action}:${ask.row.staffId}`} ask={ask} onClose={() => setAsk(null)} run={run} onDone={finished} returnFocus={back} /> : null}
      {handover ? <HandoverDialog key={handover.staffId} of={handover} onClose={() => setHandover(null)} run={run} onDone={finished} returnFocus={back} /> : null}
      {dialog}
    </div>
  );
}

export function StaffPage() {
  return <SystemFrame crumbs={[{ label: C.title }]}><StaffBody /></SystemFrame>;
}
