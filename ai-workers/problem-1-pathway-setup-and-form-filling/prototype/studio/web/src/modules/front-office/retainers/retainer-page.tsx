// FO-5s part 1 (concept screens/fo-5s-retainer-signing r2 §4 S3, S4, S5; BR-3, BR-5, BR-6, BR-7, BR-8, BR-9, BR-17): one
// retainer's page, a sub-page of the prospect (Sales › Prospect › Retainer). Left: the agreement (template, signer,
// representative, fee rows with When) and its versions; right: Check before sending (what blocks Send on its field and in
// the summary, every other empty value marked "missing", BR-6), the Code s. 24(3) checklist line (FO-5b, never blocking,
// BR-17) and the one primary, Check and send, which opens the Send panel (S4). Every save is a new version (BR-9); a sent
// version never changes (BR-7): Edit on a sent one makes version n+1 in Draft, to be sent again. Once the client signed,
// Edit is gone (the server refuses a racing save too). Part 3a (R1.55): Withdraw and Signed offline (S6, ./end-panels.tsx);
// FO-6ds addendum r154 part 1 (R1.54 W3, W6; QA-888): Sign for the firm (S1) and Signed copy · Evidence (S2), ./firm-sign.tsx.
import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Circle } from "lucide-react";
import { FoldOut } from "@/components/fold-out";
import { Button, Field, Input, Notice, Panel, Pill, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { can, Prospect } from "../sales/contract";
import { Loading } from "../sales/loading";
import { SalesFrame, useStaff } from "../sales/sales-frame";
import { staffApi, StaffApiError, staffToken } from "../sales/session";
import { cad, centsIn, isNoFee, NO_FEE, EDITABLE, R_KEY, showsPrepareLink, Representatives, Retainer, STATUS, TemplateChecklist, Templates, VALUE_LABELS, WHEN } from "./contract";
import { DeclinedNotice } from "./declined";
import { OFFLINE_FROM, SignedOfflinePanel, WITHDRAWABLE, WithdrawPanel } from "./end-panels";
import { FirmSignCard, SignedFiles } from "./firm-sign";
import { HelpTip } from "@/modules/platform/help/help-tip";   // PL-9: the "?" beside this step
import { dateTimeWords, LOADING_TIME } from "@/lib/format";
import { useFirmZone } from "@/lib/firm-zone";

type Row = { label: string; amount: string; when: string; dueOn: string };
const rowsOf = (r: Retainer): Row[] => r.version.fees.map((f) => ({ label: f.label, amount: f.amountMinor === null ? "" : (Number(f.amountMinor) / 100).toFixed(2), when: f.when, dueOn: f.dueOn ?? "" }));
const when = (code: string) => WHEN.find(([k]) => k === code)?.[1] ?? code;
/** QA-613: through the one formatter (lib/format.ts), in the firm's zone; "…" while the zone loads. */
const day = (iso: string | null, zone: string | null) => (!iso ? "" : zone ? dateTimeWords(iso, zone) : LOADING_TIME);
/** A company contact's role in words (review n3). */
const ROLE: Record<string, string> = { SIGNATORY: "Signatory", PRIMARY: "Primary contact", HR: "HR", BILLING: "Billing", OTHER: "Other" };
const BLOCKER_FIELD: Record<string, string> = { fees: "fo-fees", representativeStaffId: "fo-rep", "client.name": "fo-values", signerPersonId: "fo-signer" };
/** QA-780: the placeholder a potential conflict's disclosure prints through (Code s. 24(3)(o); gate.ts NO_DISCLOSURE). */
const DISCLOSURE = "conflict.disclosure";

function RetainerBody({ id }: { id: string }) {
  const zone = useFirmZone();   // QA-613: dates in the firm's zone, never the browser's
  const me = useStaff(), qc = useQueryClient(), toast = useToast(), key = ["fo", "retainers", "one", id];
  const one = useQuery({ queryKey: key, retry: false, queryFn: async () => Retainer.parse(await staffApi(`/front-office/retainers/${encodeURIComponent(id)}`)) });
  const { refetch } = one, reread = React.useCallback(() => refetch(), [refetch]);   // FO-6ds r154: a stable callback for the firm-signing card (review nit 4)
  const reps = useQuery({ enabled: can(me, R_KEY.draft), queryKey: ["fo", "retainer-representatives"], queryFn: async () => Representatives.parse(await staffApi("/front-office/retainer-representatives")) });
  const [editing, setEditing] = React.useState(false), [rows, setRows] = React.useState<Row[]>([]), [repId, setRepId] = React.useState(""), [signerId, setSignerId] = React.useState("");
  // QA-780: the draft's template can be changed (the PATCH takes templateId). "" keeps this draft's template at its version
  // (nothing sent); a template id is sent, and the server makes the version from that template's newest version. The list
  // has its own key (review M1: the Retainer templates page caches a wider shape under ["fo", "retainer-templates", "all"]).
  const [templateId, setTemplateId] = React.useState("");
  const focusSend = React.useRef(false);   // review r2 n4: after "Save version n with the disclosure", focus moves to Check and send
  const templates = useQuery({ enabled: can(me, R_KEY.draft), queryKey: ["fo", "retainer-templates", "pick"], queryFn: async () => Templates.parse(await staffApi("/front-office/retainer-templates")) });
  // A pick the list no longer offers (switched off meanwhile, review m5) falls back to keeping the draft's template.
  React.useEffect(() => { if (templateId && templates.data && !templates.data.some((t) => t.id === templateId && t.active)) setTemplateId(""); }, [templates.data, templateId]);
  const [error, setError] = React.useState<{ field: string | null; text: string; code?: string } | null>(null);
  const [sending, setSending] = React.useState(false), [showItems, setShowItems] = React.useState(false), [warnings, setWarnings] = React.useState<string[]>([]);
  const [ending, setEnding] = React.useState<"withdraw" | "offline" | null>(null);   // part 3a: the S6 panel open, if any
  const r = one.data;
  // QA-779 (b): an Individual client had no email when this version was made. Once the record has one (added on the
  // prospect page), a new version takes it (the save re-reads the record), so Save is pressable with no typed change.
  const needsEmail = !!r?.prospect && r.mayChange && r.subject !== "COMPANY" && !!r.blockers.signerPersonId;
  const record = useQuery({ enabled: needsEmail, queryKey: ["fo", "prospects", "one", r?.prospect?.id], queryFn: async () => Prospect.parse(await staffApi(`/front-office/prospects/${encodeURIComponent(r!.prospect!.id)}`)) });
  React.useEffect(() => { if (r && focusSend.current) { focusSend.current = false; document.querySelector<HTMLElement>("[data-check-and-send]")?.focus(); } }, [r]);
  const reset = React.useCallback((x: Retainer) => { setRows(rowsOf(x)); setRepId(x.representativeStaffId); setSignerId(x.signerPersonId ?? ""); setTemplateId(""); }, []);
  React.useEffect(() => { if (r) reset(r); }, [r, reset]);
  // QA-778: the version Check and send is saving; once the page shows it, it is checked (its blockers, or the Send panel).
  const checkOnce = React.useRef<number | null>(null);
  React.useEffect(() => {
    if (!r || checkOnce.current !== r.version.n) return;
    checkOnce.current = null;
    if (Object.keys(r.blockers).length) document.querySelector<HTMLElement>("[data-error-summary] a")?.focus(); else setSending(true);
  }, [r]);
  const checklist = useQuery({ enabled: showItems && !!r, queryKey: ["fo", "retainer-template-checklist", r?.template.id], queryFn: async () => TemplateChecklist.parse(await staffApi(`/front-office/retainer-templates/${r!.template.id}/checklist`)) });
  const after = (x: Retainer, text: string) => { qc.setQueryData(key, x); void qc.invalidateQueries({ queryKey: ["fo", "retainers", "of"] }); setEditing(false); setError(null); setWarnings(x.warnings ?? []); toast.push({ tone: "ok", text }); };
  const fail = (e: unknown) => {
    const field = e instanceof StaffApiError ? (Object.keys(e.problem.fields ?? {})[0] ?? null) : null;
    // QA-780 review r2 m2: the pick then falls back to this draft's template, so the field says which one was refused.
    const refused = field === "templateId" ? templates.data?.find((t) => t.id === templateId) : undefined;
    setError({ field, text: refused ? `${refused.name} was switched off meanwhile, so you can no longer choose it. Nothing was saved.` : e instanceof StaffApiError ? e.message : "Could not save. Please try again.", code: e instanceof StaffApiError ? e.problem.code : undefined });
    focusSend.current = false;
    if (e instanceof StaffApiError && e.status === 409) void one.refetch();   // a colleague changed or sent it (break m1)
    if (field === "templateId") void templates.refetch();   // QA-780 review m5: switched off meanwhile, so the pick stops offering it
  };
  const save = useMutation({
    mutationFn: async (fees: unknown[]) => Retainer.parse(await staffApi(`/front-office/retainers/${id}`, { method: "PATCH", json: { expectedVersion: r!.version.n, expectedStatus: r!.status, representativeStaffId: repId, fees, ...(r!.subject === "COMPANY" && signerId ? { signerPersonId: signerId } : {}), ...(templateId ? { templateId } : {}) } })),
    onSuccess: (x) => after(x, `Saved as version ${x.version.n}.`), onError: fail,
  });
  const send = useMutation({
    mutationFn: async () => Retainer.parse(await staffApi(`/front-office/retainers/${id}/send`, { method: "POST", json: { expectedVersion: r!.version.n } })),
    onSuccess: (x) => { setSending(false); after(x, `Version ${x.version.n} sent.`); }, onError: (e) => { setSending(false); fail(e); },
  });
  const download = async (n: number) => {
    try {
      const l = await staffApi<{ url: string }>(`/front-office/retainers/${id}/download-link`, { method: "POST", json: { version: n } });
      const res = await fetch(l.url, { headers: { authorization: `Bearer ${staffToken()}` } });
      if (!res.ok) throw new Error();
      const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = `retainer-v${n}.docx`; a.click(); URL.revokeObjectURL(a.href);
    } catch { toast.push({ tone: "danger", text: "Could not download the file. Please try again." }); }
  };
  if (one.isPending || (needsEmail && record.isPending)) return <Loading label="Loading the retainer" rows={3} />;   // the page opens once it knows (QA-779 b)
  if (one.isError || !r) {
    const gone = one.error instanceof StaffApiError && one.error.status === 404;
    return <section className="mx-auto max-w-xl rounded-xl border border-border bg-surface-raised p-6"><h1 className="text-lg font-semibold">{gone ? "Retainer not found" : "Could not load the retainer"}</h1><p className="mt-1 text-sm text-text-muted">{gone ? "There is no such retainer in your firm, or it is not one you may see." : "Please try again."}</p><Link to="/front-office/pipeline" className="mt-3 inline-block text-sm text-text-link hover:underline">Back to Pipeline</Link></section>;
  }
  const v = r.version.values, s = STATUS[r.status] ?? { label: r.status, tone: "neutral", tip: "" };
  const client = String(v["client.name"] ?? "") || "the client", to = String(v["signer.email"] ?? v["client.email"] ?? "");
  const mayEdit = r.mayChange && can(me, R_KEY.draft) && EDITABLE.includes(r.status), draft = r.status === "DRAFT";
  const form = mayEdit && (draft || editing), next = r.version.n + 1;
  const emailNow = needsEmail && form && !!record.data?.person?.email;
  const typed = JSON.stringify(rows) !== JSON.stringify(rowsOf(r)) || repId !== r.representativeStaffId || (r.subject === "COMPANY" && !!signerId && signerId !== (r.signerPersonId ?? "")) || !!templateId;   // an empty pick is no change (break re-check)
  const changed = typed || emailNow;   // QA-779 (b): the record's new email is a change to save (Check and send saves it first)
  // QA-780: what the next version may be made from. First this draft's template at its own version: it prints the disclosure
  // when the list's entry is that same version and names it, or (an older or switched-off version) when this version printed
  // one; then the firm's active templates of this kind, the draft's own template only when it has a newer version (review M2:
  // "prints" is that version's, and picking it sends templateId).
  const active = (templates.data ?? []).filter((t) => t.kind === r.kind && t.active), mine = active.find((t) => t.id === r.template.id);
  const same = !!mine && mine.version === r.template.version, printsHere = same ? !!mine.placeholders?.includes(DISCLOSURE) : !!v[DISCLOSURE];
  const options = [{ value: "", label: `${r.template.name ?? "(removed)"} · version ${r.template.version}${mine && !same ? " (this draft's)" : ""}`, prints: printsHere, off: templates.isSuccess && !mine },
    ...active.filter((t) => t.id !== r.template.id || t.version !== r.template.version).map((t) => ({ value: t.id, label: `${t.name} · version ${t.version}${t.id === r.template.id ? " (newest)" : ""}`, prints: !!t.placeholders?.includes(DISCLOSURE), off: false }))];
  const toTemplate = () => document.querySelector<HTMLElement>("#fo-template select")?.focus();
  const noDisclosure = error?.code === "CONFLICT_DISCLOSURE_NOT_PRINTED";
  /** Its own template prints it but this version was made before the check: a new version prints it (gate.ts NO_DISCLOSURE). */
  const resave = () => { focusSend.current = true; submit(); };
  const company = r.subject === "COMPANY", blocked = new Set([...(r.blockers["client.name"] ? ["client.name"] : []), ...(r.blockers.signerPersonId ? ["signer.name", "signer.email"] : [])]);
  /** The typed fee rows as the PATCH takes them, or null with the first wrong field said. */
  const typedFees = (): unknown[] | null => {
    const fees: unknown[] = [];
    for (const [i, x] of rows.entries()) {
      if (!x.label.trim()) { setError({ field: `fees[${i}].label`, text: `Fee row ${i + 1}: say what it is for.` }); return null; }
      const c = centsIn(x.amount);
      if ("refused" in c) { setError({ field: `fees[${i}].amountMinor`, text: `Fee row ${i + 1}: ${c.refused}` }); return null; }
      fees.push({ label: x.label.trim(), amountMinor: c.cents, when: x.when, dueOn: x.when === "ON_DATE" && x.dueOn ? x.dueOn : null });
    }
    setError(null); return fees;
  };
  const submit = (e?: React.FormEvent) => { e?.preventDefault(); const fees = typedFees(); if (fees) save.mutate(fees); };
  // QA-778: Check and send never drops what was typed. Typed edits are saved first as the next version (each save is a
  // version, BR-9; a wrong field stops it, nothing saved), then that version is checked: its blockers, or the Send panel.
  const checkAndSend = () => {
    if (!changed) return blockers.length ? document.querySelector<HTMLElement>("[data-error-summary] a")?.focus() : setSending(true);
    const fees = typedFees();
    // Armed from the save's own answer (review m3): a colleague's version read meanwhile is never checked as ours, and a
    // refused save (409) arms nothing. The cache shows the version only after this runs (query-core notifies on a later tick).
    if (fees) save.mutate(fees, { onSuccess: (x) => { checkOnce.current = x.version.n; } });
  };
  const fieldError = (f: string) => (error?.field === f ? error.text : null);
  const blockers = Object.entries(r.blockers), missing = new Set(r.missing);
  const setRow = (i: number, p: Partial<Row>) => { setRows((all) => all.map((x, j) => (j === i ? { ...x, ...p } : x))); setError(null); };
  const repName = (sid: string) => reps.data?.find((x) => x.staffId === sid)?.name ?? String(v["representative.name"] ?? "");
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 tabIndex={-1} className="text-2xl font-semibold text-text outline-none [overflow-wrap:anywhere]">Retainer for {client}</h1>
        <Pill tone={s.tone} title={s.tip}><span data-retainer-status>{s.label}</span></Pill>
        <span className="text-sm text-text-muted" data-version>Version {r.version.n}</span>
        {r.prospect ? r.mayChange ? <Link to={`/front-office/prospects/${r.prospect.id}`} className="text-sm text-text-link hover:underline">{r.prospect.number}</Link> : <span className="text-sm text-text-muted">{r.prospect.number}</span> : null}
        {/* INVOICE-BUILDER (FO-7s1 part 2): a signed retainer starts a draft invoice with its fee rows */}
        {(r.status === "SIGNED" || r.status === "SIGNED_OFFLINE") && can(me, "agent/invoice:create") ? <Link to={`/money/invoices?retainer=${encodeURIComponent(r.id)}`} className="ml-auto text-sm font-medium text-text-link hover:underline" data-retainer-invoice>Make an invoice</Link> : null}
      </header>
      {draft && r.versions.some((x) => x.sentAt) ? <Notice tone="warn" title={`Version ${r.version.n} is not sent yet: ${client} cannot sign until you send it.`} /> : null}
      {r.status === "SENT" || r.status === "VIEWED" ? <Notice tone="info" title={`Waiting for ${client} to sign version ${r.version.n}.`}>{mayEdit ? "Edit makes a new version; the sent one stays as it was and the new one is sent again." : null}</Notice> : null}
      {r.status === "DECLINED" ? <DeclinedNotice retainerId={r.id} client={client} version={r.version.n} mayEdit={mayEdit} /> : null}   {/* FO-5sd */}
      {!EDITABLE.includes(r.status) ? <Notice tone="info" title={r.status === "WITHDRAWN" ? "This retainer is withdrawn. Prepare a new one from the prospect." : `${client} has already signed. This retainer can no longer change.`}
        action={r.status === "SIGNED" ? <SignedFiles retainerId={r.id} client={client} />
          : r.prospect && showsPrepareLink(r.status, r.mayChange, can(me, R_KEY.draft)) ? <Link to={`/front-office/prospects/${r.prospect.id}`} className="text-sm text-text-link hover:underline" data-withdrawn-prospect>Open prospect {r.prospect.number} to prepare a new retainer</Link> : undefined} /> : null}   {/* QA-854 */}
      {r.status === "CLIENT_SIGNED" || r.status === "SIGNED" ? <FirmSignCard r={r} client={client} repName={repName(r.representativeStaffId)} onChanged={reread} /> : null}
      {warnings.map((w) => <Notice key={w} tone="warn" title={w} />)}
      {error && !error.field && error.code !== "SEND_BLOCKED" ? <Notice tone="danger" title={error.text} action={noDisclosure && form ? (options[0].prints && !templateId ? <Button variant="link" size="sm" busy={save.isPending} onClick={resave}>Save version {next} with the disclosure</Button>
        : options.some((o) => o.prints) ? <Button variant="link" size="sm" onClick={toTemplate}>Choose a template that prints it</Button>
        : templates.isSuccess ? <span className="text-sm" data-no-disclosure-template>None of your firm's templates prints it yet. {can(me, "agent/retainer:configure-template") ? <><Link to="/front-office/settings/retainer-templates" className="text-text-link underline">Add {"{conflict.disclosure}"} to one in Retainer templates</Link>, then choose it here.</> : "Ask your firm's Owner or Admin to add {conflict.disclosure} to a retainer template, then choose it here."}</span>
        : undefined)
        : error.code?.startsWith("CONFLICT_") && r.prospect ? <Link to={`/front-office/prospects/${r.prospect.id}`} className="text-sm text-text-link hover:underline">Open the prospect's conflict check</Link> : undefined} /> : null}
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="fo-agreement" className="rounded-xl border border-border bg-surface-raised p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="fo-agreement" className="text-sm font-semibold">Agreement</h2>
              {mayEdit && !draft && !editing ? <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button> : null}</div>
            <form onSubmit={submit} className="mt-3 flex flex-col gap-4" noValidate>
              <dl className="grid gap-1 text-sm sm:grid-cols-[9rem_1fr]">
                {!form ? <><dt className="text-text-muted">Template</dt><dd className="[overflow-wrap:anywhere]">{r.template.name ?? "(removed)"} · version {r.template.version}</dd></> : null}
                {!(form && company) ? <><dt className="text-text-muted">Signer</dt><dd id="fo-signer" tabIndex={-1} className="[overflow-wrap:anywhere]">{String(v["signer.name"] ?? "") || "Not chosen"}{to ? ` · ${to}` : ""}
                  {r.blockers.signerPersonId && EDITABLE.includes(r.status) ? <span className="block text-text-danger" data-blocker="signer">{r.blockers.signerPersonId}{emailNow ? <span id="fo-record-email" className="block text-text" data-record-email>{client}'s record now has an email. Save version {next} to use it.</span> : !company && r.prospect && r.mayChange ? <> <Link to={`/front-office/prospects/${r.prospect.id}`} className="text-text-link hover:underline">Add it on {client}'s record</Link>, then save a new version here.</> : null}</span> : null}</dd></> : null}
                {!form ? <><dt className="text-text-muted">Representative</dt><dd>{repName(r.representativeStaffId)}</dd></> : null}
              </dl>
              {form ? <div id="fo-template"><Field label="Template" hint="The next version you save is made from this template." error={fieldError("templateId")}>
                <Select value={templateId} onChange={(e) => { setTemplateId(e.target.value); setError(null); }}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}{o.prints ? " · prints the conflict disclosure" : ""}{o.off ? " · switched off" : ""}</option>)}</Select>
              </Field></div> : null}
              {form && company ? <div id="fo-signer"><Field label="Who signs" hint="One of the company's contacts. A signatory contact is chosen first; any contact may sign." error={fieldError("signerPersonId") ?? r.blockers.signerPersonId ?? null}>
                <Select value={signerId} onChange={(e) => { setSignerId(e.target.value); setError(null); }}><option value="">Choose who signs</option>{r.signerOptions.map((o) => <option key={o.personId} value={o.personId}>{o.name} · {ROLE[o.role] ?? o.role}{o.email ? ` · ${o.email}` : " · no email"}</option>)}</Select>
              </Field></div> : null}
              {form ? <div id="fo-rep"><Field label="Representative" hint="Only active people with a licence and the case-manager permissions." error={fieldError("representativeStaffId") ?? r.blockers.representativeStaffId ?? null}>
                <Select value={repId} onChange={(e) => { setRepId(e.target.value); setError(null); }}>{(reps.data ?? [{ staffId: r.representativeStaffId, name: repName(r.representativeStaffId) }]).map((x) => <option key={x.staffId} value={x.staffId}>{x.name}</option>)}</Select>
              </Field></div> : null}
              <fieldset id="fo-fees" tabIndex={-1} className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">Fees (CAD)</legend>
                {r.blockers.fees ? <p className="text-sm text-text-danger" data-blocker="fees">{r.blockers.fees}</p> : null}
                {form ? rows.map((x, i) => (
                  <div key={i} data-fee-row={i + 1} className="grid gap-2 rounded-lg border border-border p-2 sm:grid-cols-[1fr_8rem_10rem_auto]">
                    <Field label={`Fee ${i + 1}: what it is for`} error={fieldError(`fees[${i}].label`)}><Input value={x.label} maxLength={120} onChange={(e) => setRow(i, { label: e.target.value })} /></Field>
                    <Field label={`Fee ${i + 1}: amount`} error={fieldError(`fees[${i}].amountMinor`)}><Input inputMode="decimal" value={x.amount} onChange={(e) => setRow(i, { amount: e.target.value })} /></Field>
                    <Field label={`Fee ${i + 1}: when`} error={fieldError(`fees[${i}].when`)}>
                      <Select value={x.when} onChange={(e) => setRow(i, { when: e.target.value, dueOn: e.target.value === "ON_DATE" ? x.dueOn : "" })}>{WHEN.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
                    </Field>
                    <Button type="button" variant="ghost" size="sm" className="self-end" aria-label={`Remove fee ${i + 1}`} onClick={() => setRows((all) => all.filter((_, j) => j !== i))}>Remove</Button>
                    {x.when === "ON_DATE" ? <Field label={`Fee ${i + 1}: due date`} error={fieldError(`fees[${i}].dueOn`)}><Input type="date" value={x.dueOn} onChange={(e) => setRow(i, { dueOn: e.target.value })} /></Field> : null}
                  </div>
                )) : <ul className="min-w-0 text-sm">{r.version.fees.map((f) => <li key={f.position} className="py-0.5 [overflow-wrap:anywhere]">{f.label}: {cad(f.amountMinor)} · {when(f.when)}{f.dueOn ? `, ${f.dueOn}` : ""}</li>)}</ul>}
                {form ? <Button type="button" variant="link" size="sm" className="self-start" onClick={() => setRows((all) => [...all, { label: "", amount: "", when: "ON_SIGNING", dueOn: "" }])}>Add a fee row</Button> : null}
              </fieldset>
              {form ? <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant={draft ? "outline" : "default"} busy={save.isPending} disabled={!changed} aria-describedby={emailNow ? "fo-record-email" : undefined}>Save as version {next}</Button>
                {!draft ? <Button type="button" variant="ghost" onClick={() => { setEditing(false); reset(r); setError(null); }}>Cancel</Button> : null}
                <span className="text-xs text-text-muted">{!changed ? <span data-save-hint>Change something above to save version {next}. </span> : null}{draft ? "Each save is a new version." : `Saving stops the link ${client} has for version ${r.version.n} (it stays as it was sent); version ${next} is then a draft you send again.`}</span>
              </div> : null}
            </form>
          </section>
          <section aria-labelledby="fo-versions" className="rounded-xl border border-border bg-surface-raised p-4">
            <h2 id="fo-versions" className="text-sm font-semibold">Versions</h2>
            <ol className="mt-2 flex flex-col divide-y divide-border text-sm" data-versions>
              {[...r.versions].reverse().map((x) => (
                <li key={x.n} data-version-row={x.n} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="font-medium">Version {x.n}</span>
                  {x.n === r.version.n ? <Pill tone="info">Current</Pill> : null}
                  <span className="text-text-muted">{x.sentAt ? `Sent ${day(x.sentAt, zone)}` : "Not sent"}{x.endedAt ? ` · ${x.endReason === "UPDATED" ? "Replaced by a newer version" : "Ended"} ${day(x.endedAt, zone)}` : ""}{x.note ? ` · ${x.note}` : ""}</span>
                  {can(me, R_KEY.download) ? <Button variant="link" size="sm" onClick={() => void download(x.n)} aria-label={`Download version ${x.n}`}>Download</Button> : null}
                </li>
              ))}
            </ol>
          </section>
        </div>
        <aside aria-labelledby="fo-check" className="flex flex-col gap-4 rounded-xl border border-border bg-surface-raised p-4">
          <div className="flex items-center gap-1"><h2 id="fo-check" className="text-sm font-semibold">Check before sending</h2><HelpTip id="retainer-check" /></div>
          {blockers.length && mayEdit ? <div role="alert" data-error-summary className="rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm">
            <p className="font-medium">Before sending:</p>
            <ul className="mt-1 list-disc pl-5">{blockers.map(([f, t]) => <li key={f}><a href={`#${BLOCKER_FIELD[f] ?? "fo-values"}`} className="text-text-link hover:underline" onClick={(e) => { e.preventDefault(); const el = document.getElementById(BLOCKER_FIELD[f] ?? "fo-values"); (el?.querySelector<HTMLElement>("select, input") ?? el)?.focus(); }}>{t}</a></li>)}</ul>
          </div> : null}
          <dl id="fo-values" tabIndex={-1} className="grid grid-cols-[minmax(0,8rem)_1fr] gap-x-2 gap-y-1 text-sm" data-values>
            {VALUE_LABELS.filter(([k]) => k in v && (r.subject === "COMPANY" || k !== "company.name")).map(([k, l]) => (
              <React.Fragment key={k}><dt className="text-text-muted">{l}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{k === "fees.total" && isNoFee(v[k]) ? NO_FEE : v[k] ? String(v[k]) : blocked.has(k) && mayEdit ? <Pill tone="danger">blocks Send</Pill> : <span title={missing.has(k) ? `Not on ${client}'s record yet. You can send without it.` : "Not in this template."}><Pill tone={missing.has(k) ? "warn" : "neutral"}>{missing.has(k) ? "missing" : "empty"}</Pill></span>}</dd></React.Fragment>
            ))}
          </dl>
          {r.codeChecklist ? <section aria-labelledby="fo-code" data-code-checklist className="rounded-lg border border-border p-3 text-sm">
            <h3 id="fo-code" className="font-medium">Regulator's Code</h3>
            <p className="mt-1" data-code-line>{r.codeChecklist.line}</p>
            <p className="mt-1 text-xs text-text-muted">Shown to help you check; it never stops a send.</p>
            {/* IR-10 (audit fix 10): all 26 of the Code's items as lines with a tick, the Code's own words; the legal note in Details. */}
            <ul className="mt-2 space-y-0.5" aria-label="Code s. 24(3) items">{r.codeChecklist.items.map((i) => (
              <li key={i.letter} className="flex min-w-0 items-start gap-1.5 text-xs" data-code-item-line={i.letter} data-present={i.present} title={`s. ${i.section}: ${i.text}`}>
                {i.present ? <Check className="mt-0.5 size-3.5 shrink-0 text-text-ok" aria-hidden /> : <Circle className="mt-0.5 size-3.5 shrink-0 text-text-muted" aria-hidden />}
                <span className="sr-only">{i.present ? "marked" : "not marked"}: </span>
                <span className={`line-clamp-2 min-w-0 [overflow-wrap:anywhere] ${i.present ? "" : "text-text-muted"}`}>({i.letter}) {i.text}</span>
              </li>))}</ul>
            <FoldOut className="mt-2" summaryClassName="text-xs text-text-muted" summary="Details" data-code-details>
              <p className="mt-1 text-xs text-text-muted">{r.codeChecklist.legalReading}. The list comes from the Code, s. {r.codeChecklist.source.section.replace(/^s\. /, "")}, current to {r.codeChecklist.source.currentTo}; each item is marked when this agreement's template carries its placeholder or clause marker.</p>
            </FoldOut>
            <Button variant="link" size="sm" className="mt-1" onClick={() => setShowItems(true)}>See the items and how we check</Button>
          </section> : null}
          {r.mayChange && ((WITHDRAWABLE.includes(r.status) && can(me, R_KEY.void)) || (OFFLINE_FROM.includes(r.status) && can(me, R_KEY.offline))) ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-3" data-end-actions>
              {WITHDRAWABLE.includes(r.status) && can(me, R_KEY.void) ? <Button variant="outline" size="sm" data-open-withdraw onClick={() => setEnding("withdraw")}>Withdraw</Button> : null}
              {OFFLINE_FROM.includes(r.status) && can(me, R_KEY.offline) ? <Button variant="outline" size="sm" data-open-offline onClick={() => setEnding("offline")}>Signed offline</Button> : null}
            </div>
          ) : null}
          {draft && r.mayChange && can(me, R_KEY.send) ? <>
            <Button data-check-and-send busy={save.isPending} onClick={checkAndSend} aria-describedby={form && typed ? "fo-unsaved-hint" : undefined}>Check and send</Button>
            {form && typed ? <p id="fo-unsaved-hint" className="-mt-2 text-xs text-text-muted" data-unsaved-hint>You have unsaved changes. Check and send saves them as version {next} first.</p> : null}
          </> : null}
        </aside>
      </div>
      <Panel open={sending} onOpenChange={setSending} title={`Send to ${client} to sign`} description={`Version ${r.version.n}. Once sent, this version never changes.`}
        footer={<><Button variant="ghost" onClick={() => setSending(false)}>Cancel</Button><Button busy={send.isPending} onClick={() => send.mutate()}>Send to {client}</Button></>}>
        <dl className="grid grid-cols-[6rem_1fr] gap-1 text-sm"><dt className="text-text-muted">To</dt><dd className="[overflow-wrap:anywhere]">{to}</dd><dt className="text-text-muted">Version</dt><dd>{r.version.n}</dd><dt className="text-text-muted">Fees</dt><dd>{isNoFee(v["fees.total"]) ? NO_FEE : String(v["fees.total"] ?? "") || "No amount"}</dd></dl>
        <p className="mt-3 text-sm">{client} is asked to sign this version. After {client} signs, {repName(r.representativeStaffId)} signs for the firm.</p>
        {r.missing.length ? <p className="mt-2 text-sm text-text-muted">{r.missing.length} value{r.missing.length === 1 ? " is" : "s are"} missing. You can send without {r.missing.length === 1 ? "it" : "them"}.</p> : null}
      </Panel>
      <WithdrawPanel r={r} client={client} open={ending === "withdraw"} onOpenChange={(o) => setEnding(o ? "withdraw" : null)} onDone={after} onStale={() => void one.refetch()}
        returnFocus={() => document.querySelector<HTMLElement>("[data-open-withdraw]") ?? document.querySelector<HTMLElement>("h1")} />
      <SignedOfflinePanel r={r} client={client} open={ending === "offline"} onOpenChange={(o) => setEnding(o ? "offline" : null)} onDone={after} onStale={() => void one.refetch()}
        returnFocus={() => document.querySelector<HTMLElement>("[data-open-offline]") ?? document.querySelector<HTMLElement>("h1")} />
      <Panel open={showItems} onOpenChange={setShowItems} bodyLabel="The Code's items" title="The regulator's Code, s. 24(3)" description={checklist.data?.summary}>
        {checklist.isPending ? <Loading label="Loading the items" rows={3} /> : checklist.isError ? <Notice tone="danger" title="Could not load the items." /> : (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-xs text-text-muted">{checklist.data.source.line} · {checklist.data.legalReading}</p>
            <ol className="flex flex-col gap-2">{checklist.data.items.map((i) => <li key={i.letter} data-code-item={i.letter} className="rounded-lg border border-border p-2"><p><span className="font-medium">({i.letter}) s. {i.section}</span> <Pill tone={i.marked ? "ok" : "neutral"}>{i.marked ? "marked" : "not marked"}</Pill></p><p className="mt-1">{i.text}</p>{!i.marked ? <p className="mt-1 text-xs text-text-muted">How we check: {i.howWeCheck}</p> : null}</li>)}</ol>
          </div>
        )}
      </Panel>
    </div>
  );
}

export function RetainerPage() {
  const { id = "" } = useParams();
  // Sales › Prospect › Retainer, back to the prospect once the retainer is read (the same query as the page; review m1).
  const r = useQuery({ queryKey: ["fo", "retainers", "one", id], retry: false, enabled: !!staffToken(), queryFn: async () => Retainer.parse(await staffApi(`/front-office/retainers/${encodeURIComponent(id)}`)) }).data;
  const back = r?.prospect && r.mayChange ? { to: `/front-office/prospects/${r.prospect.id}`, label: r.prospect.number } : { to: "/front-office/pipeline", label: "Pipeline" };
  return <SalesFrame crumbs={[{ label: back.label, to: back.to }, { label: "Retainer" }]} back={back}><RetainerBody id={id} /></SalesFrame>;
}
