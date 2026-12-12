// PF-17 part 4 PR B (R1.93; concept r2 §4c, BR-1, BR-3, BR-4; SA-2-14; j_93 W2): our console's Firms page. Search
// (name or web address, `?q=`), the health chips (`?health=`), and one table, 50 a page, read from PF-17's
// `GET /api/system/firms` exactly as answered: health is part 1's (shown with its reasons, in words and a shape), failed
// jobs are shown, not judged (BR-3), "N+" with one note when the read reached its cap (BR-4, m1), "Not known" when it
// failed. The order and the filters are the server's; the page never re-sorts. Without the key the API's own words show
// (BR-1). PF-117 part 3: the account manager column, "account manager inactive" under a deactivated one, and Change (the one row action: set or reassign it). Otherwise read only: no other row action (a firm's own panel is not part of R1.93, Lead 26 Q3).
// PF-118 part 3 (SA-2-40): a firm marked Demo shows a Demo badge beside its name (left out of the Business numbers, SA-9-23).
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Pill, Select, Table, Textarea } from "@/components/ui/controls";
import { queryClient } from "@/lib/api";
import { cn } from "@/lib/utils";
import { COPY, failedJobsText, FirmsPage as Page, firmsQuery, HEALTH_CHIPS, HEALTH_WORDS, momentWords, planState, usageText, type FirmHealth, type Usage } from "./contract";
import { SystemFrame, takeArrival, useSystemStaff } from "./frame";
import { plainPlanName } from "../platform/signup/pricing-included";   // PL-3b: one plain name per plan
import { StepUpCancelled, useStepUp } from "./confirm-its-you";
import { FIRM_EDIT_KEY, STAFF_LIST_KEY, StaffList } from "./staff-contract";
import { systemApi, SystemApiError, useSystemToken } from "./session";

const TONE: Record<FirmHealth["health"], string> = { HELD: "text-text-danger", ATTENTION: "text-text-warn", OK: "text-text-ok", NOT_LIVE: "text-text-muted" };
const of = (f: FirmHealth, m: Usage["metric"]) => f.usage.find((u) => u.metric === m);
const figure = (u: Usage | undefined) => <span className={cn(u?.over && "font-medium text-text-danger")}>{usageText(u)}</span>;

/** PF-117 part 3 (SA-2-26, SA-7-30): set or reassign a firm's account manager (part 2's PUT, system/firm:edit), the way to
 *  hand a firm over later. The choices are the active Platform Owners and Admins from the staff list (the server checks
 *  eligibility again and refuses anyone else in words). */
function AccountManagerDialog({ firm, onClose, onDone }: { firm: FirmHealth; onClose: () => void; onDone: (msg: string) => void }) {
  const token = useSystemToken();
  const { run, dialog } = useStepUp();
  const choices = useQuery({ queryKey: ["sys", "staff", "eligible", token], enabled: !!token, retry: false, queryFn: async () => {
    const [o, a] = await Promise.all(["platform-owner", "platform-admin"].map(async (role) => StaffList.parse(await systemApi(`/staff?role=${role}&status=Active`))));
    const seen = new Set<string>();
    return [...o.staff, ...a.staff].filter((s) => !seen.has(s.staffId) && seen.add(s.staffId)).sort((x, y) => x.name.localeCompare(y.name));
  } });
  const current = firm.accountManager?.active ? firm.accountManager.staffId : "";
  const [to, setTo] = React.useState(current), [reason, setReason] = React.useState(""), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const go = async () => {
    const who = choices.data?.find((c) => c.staffId === to);
    if (!who) { setError("Choose the account manager."); return; }
    setBusy(true); setError(null);
    try {
      await run(() => systemApi(`/firms/${firm.id}/account-manager`, { method: "PUT", json: { staffId: to, reason: reason.trim() || undefined } }));
      onDone(`${who.name} is now the account manager of ${firm.name}.`); onClose();
    } catch (e) { if (!(e instanceof StepUpCancelled)) setError(e instanceof SystemApiError ? e.message : "Something went wrong. Nothing was changed; please try again."); }
    finally { setBusy(false); }
  };
  return <>
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={`Account manager: ${firm.name}`} description="One of our active Platform Owners or Admins looks after this firm. Their alerts go to them."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button busy={busy} disabled={!choices.data?.length} onClick={() => void go()} data-account-manager-save>Save</Button></>}>
      {firm.accountManager?.note ? <Notice tone="warn" className="mb-3">{firm.accountManager.name}: {firm.accountManager.note}. Its alerts go to the team inbox until you choose someone.</Notice> : null}
      {choices.isError ? <Notice tone="danger" title="Not available"><span role="alert">{choices.error instanceof SystemApiError ? choices.error.message : "The staff list could not be loaded."}</span></Notice>
        : !choices.data ? <p role="status" className="text-sm text-text-muted">Loading the staff…</p>
          : <Field label="Account manager"><Select value={to} onChange={(e) => setTo(e.target.value)} data-field="account-manager">
            <option value="">Choose…</option>{choices.data.map((c) => <option key={c.staffId} value={c.staffId}>{c.name}</option>)}</Select></Field>}
      <Field label="Reason" hint="Kept on the firm's audit trail." className="mt-3"><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} data-field="reason" /></Field>
      {error ? <Notice tone="danger" title="Not saved" className="mt-3"><span role="alert" data-account-manager-error>{error}</span></Notice> : null}
    </Dialog>
    {dialog}
  </>;
}

function FirmsBody() {
  const token = useSystemToken(), me = useSystemStaff();
  const mayAssign = me.keys.includes(FIRM_EDIT_KEY) && me.keys.includes(STAFF_LIST_KEY);
  const [assign, setAssign] = React.useState<FirmHealth | null>(null), [assigned, setAssigned] = React.useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const query = firmsQuery(params);
  // The last answer stays on screen while the next one loads, so a search, chip or page keeps the focus and every typed
  // letter (review and breaker M1); "Loading" shows only before the first answer.
  const list = useQuery({ queryKey: ["sys", "firms", query, token], enabled: !!token, retry: false, placeholderData: keepPreviousData, queryFn: async () => Page.parse(await systemApi(`/firms${query}`)) });
  const [q, setQ] = React.useState(params.get("q") ?? "");
  const put = React.useCallback((k: string, v: string | null) => setParams((old) => { const p = new URLSearchParams(old); if (v) p.set(k, v); else p.delete(k); if (k !== "page") p.delete("page"); return p; }, { replace: k === "q" }), [setParams]);
  React.useEffect(() => { const t = setTimeout(() => { if ((params.get("q") ?? "") !== q.trim()) put("q", q.trim() || null); }, 300); return () => clearTimeout(t); }, [q]);   // eslint-disable-line react-hooks/exhaustive-deps -- on typing only
  // The box follows the address when something else changes it (the menu's Firms link, Back): breaker 3.
  const paramQ = params.get("q") ?? "";
  React.useEffect(() => { if (paramQ !== q.trim()) setQ(paramQ); }, [paramQ]);   // eslint-disable-line react-hooks/exhaustive-deps -- on the address only
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { if (list.data && takeArrival()) heading.current?.focus(); }, [!!list.data]);   // eslint-disable-line react-hooks/exhaustive-deps -- the first answer after a sign-in (review #9)
  const health = params.get("health");
  const d = list.data;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1;
  // The heading comes with the first answer (or its refusal), so the page never shows "Firms" over an empty table.
  if (!d && !list.isError) return <p role="status" className="text-sm text-text-muted" data-loading>Loading the firms…</p>;
  const refused = list.error instanceof SystemApiError ? list.error : null;
  const title = <header><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">Firms</h1>
    <p className="mt-1 text-sm text-text-muted">Every firm's health, plan and usage. Times in UTC. Failed jobs are shown, not judged.</p></header>;
  // Without the key (403) the API's own words, and nothing to search or press (BR-1; breaker 5).
  if (refused?.status === 403) return <div className="mx-auto flex max-w-7xl flex-col gap-4">{title}<Notice tone="danger" title="Not available"><span data-firms-error>{refused.message}</span></Notice></div>;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      {title}
      <div className="flex flex-wrap items-center gap-3">
        <label className="w-full sm:w-80"><span className="sr-only">Search firm name or web address</span>
          <Input type="search" placeholder="Search firm name or web address" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div role="group" aria-label="Health" className="flex flex-wrap gap-2">
          {HEALTH_CHIPS.map((c) => { const on = (c.value ?? null) === (health ?? null);
            return <button key={c.label} type="button" aria-pressed={on} data-chip={c.value ?? "ALL"} onClick={() => put("health", c.value)}
              className={cn("min-h-8 rounded-full border px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "border-primary bg-primary/10 font-medium text-text-link" : "border-border bg-surface-raised text-text")}>{c.label}</button>; })}
        </div>
      </div>
      {list.isFetching && d ? <p role="status" className="sr-only">Updating the firms…</p> : null}
      {assigned ? <Notice tone="ok"><span role="status" data-account-manager-done>{assigned}</span></Notice> : null}
      {assign ? <AccountManagerDialog key={assign.id} firm={assign} onClose={() => setAssign(null)} onDone={(m) => { setAssigned(m); void queryClient.invalidateQueries({ queryKey: ["sys", "firms"] }); }} /> : null}
      {list.isError ? (refused && refused.status < 500
        // The address asked for something the API refuses: its field and rule, and a way out (review #2, breaker 1).
        ? <Notice tone="danger" title={refused.problem.title ?? "Not available"} action={<Button variant="outline" size="sm" onClick={() => setParams(new URLSearchParams())}>Clear filters</Button>}>
          <span data-firms-error>{refused.message}{refused.problem.fields ? ` ${Object.entries(refused.problem.fields).map(([k, v]) => `${k}: ${v}`).join("; ")}` : ""}</span></Notice>
        : <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void list.refetch()}>Retry</Button>}>
          <span data-firms-error>{refused ? refused.message : COPY.loadFailed}</span></Notice>)
        : !d ? null
          : <>
            {!d.failedJobsComplete ? <Notice tone="warn"><span data-failed-capped>{d.firms.some((f) => f.failedJobs === null) ? COPY.failedUnknown : COPY.failedCapped}</span></Notice> : null}
            {!d.complete ? <Notice tone="info"><span data-firms-note>{COPY.figuresIncomplete}</span></Notice> : null}
            {!d.firms.length && d.total > 0 && d.page > 1
              ? <p data-firms-past-end className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-dashed border-border px-4 py-8 text-sm text-text-muted">{COPY.pastEnd}
                <Button variant="outline" size="sm" onClick={() => put("page", null)}>Go to page 1</Button></p>
              : !d.firms.length ? <p data-firms-empty className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">{COPY.firmsEmpty}</p> : (
              <Table label="Firms" head={["Firm", "Health", "Plan", "Plan state", "Seats", "Cases (individual · corporate)", "Storage", "Failed jobs", "Last staff sign-in", "Account manager"]}>
                {d.firms.map((f) => <tr key={f.id} data-firm-row={f.id}>
                  <td className="min-w-40 [overflow-wrap:anywhere]"><span className="font-medium">{f.name}</span>{f.demo ? <> <Pill tone="info" title={COPY.demoTitle} className="align-middle"><span data-firm-demo>Demo</span></Pill></> : null}{f.webAddress ? <span className="block text-xs text-text-muted">{f.webAddress}</span> : null}</td>
                  <td className="min-w-36"><span className={cn("font-medium", TONE[f.health])}><span aria-hidden>{HEALTH_WORDS[f.health].mark} </span>{HEALTH_WORDS[f.health].word}</span>
                    {f.reasons.length ? <span className="block text-xs text-text-muted">{f.reasons.join("; ")}</span> : null}</td>
                  <td>{f.plan ? plainPlanName(f.plan.name) : "No live plan"}</td>
                  <td>{planState(f.subscription)}</td>
                  <td className="whitespace-nowrap">{figure(of(f, "seats"))}</td>
                  <td className="whitespace-nowrap">{figure(of(f, "active_individual_cases"))} · {figure(of(f, "active_corporate_cases"))}</td>
                  <td className="whitespace-nowrap">{figure(of(f, "storage_mb"))}{of(f, "storage_mb")?.asOf ? <span className="block text-xs text-text-muted">as of {momentWords(of(f, "storage_mb")!.asOf!)}</span> : null}</td>
                  <td data-failed-jobs>{failedJobsText(f.failedJobs, d.failedJobsComplete)}</td>
                  <td className="whitespace-nowrap">{momentWords(f.lastStaffSignInAt)}</td>
                  {/* PF-117 part 3 (SA-2-26, SA-7-30): our staff only; "account manager inactive" until handed over. */}
                  <td className="min-w-32" data-account-manager>{f.accountManager ? <>{f.accountManager.name}{f.accountManager.note
                    ? <span className="block text-xs font-medium text-text-warn" data-account-manager-inactive>{f.accountManager.note}</span> : null}</> : <span className="text-text-muted">None</span>}
                    {mayAssign ? <Button variant="link" size="sm" className="block h-auto px-0" aria-label={`Change account manager: ${f.name}`} data-account-manager-change onClick={() => setAssign(f)}>Change</Button> : null}</td>
                </tr>)}
              </Table>)}
            {pages > 1 && d.firms.length ? <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
              <Button variant="outline" size="sm" disabled={d.page <= 1} onClick={() => put("page", String(d.page - 1))}>Previous</Button>
              <span>Page {d.page} of {pages} · {d.total} firms</span>
              <Button variant="outline" size="sm" disabled={d.page >= pages} onClick={() => put("page", String(d.page + 1))}>Next</Button></nav>
              : <p className="text-xs text-text-muted">{d.total} {d.total === 1 ? "firm" : "firms"}</p>}
          </>}
    </div>
  );
}

export function FirmsPage() {
  return <SystemFrame crumbs={[{ label: "Firms" }]}><FirmsBody /></SystemFrame>;
}
