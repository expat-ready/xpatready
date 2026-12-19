// PF-121 part 2 (R1.121, map row 121; AG-16-32, AG-16-29, AG-16-37, AG-16-57): Settings › Advanced, the firm's two
// switches, Escalation and At-risk marks, each a switch with one plain line on what it does (the server's words). Every
// staff member reads them; an Owner or Admin (agent/firm-capability:manage, the server's `canChange`) flips one at once:
// no reason is asked, and the server writes the audit line (actor, before and after). Anyone else sees each switch
// read-only with who can change it. A change applies only to deadlines missed after it (AG-16-37): said under the
// switches. The server decides; a refusal shows its words where the person acted and the switch shows the stored value.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Notice } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { FirmPortalDefault } from "../client-access/portal-switch";   // CP1-PORTAL-SWITCH-UI (QA-1265)
import { corporateWorkKey } from "../corporate-choices";

type Switch = { name: string; label: string; on: boolean; words: string; canChange: boolean };
const KEY = (t: string | null) => ["pf", "firm-switches", t];

/** `tag`: the row's data-* name (CORP-HIDE-RETAIL's row is "corporate-work", so the firm switches' own checks still count
 *  their two rows); `note`: one more line under the words. */
function SwitchRow({ s, busy, onFlip, problem, tag = "firm-switch", note }: { s: Switch; busy: boolean; onFlip: (s: Switch) => void; problem: string | null; tag?: string; note?: React.ReactNode }) {
  const id = `firm-switch-${s.name}`, d = (part?: string) => ({ [`data-${tag}${part ? `-${part}` : ""}`]: part ? "" : s.name });
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4" {...d()}>
      <div className="min-w-0 flex-1 basis-64">
        <h2 id={`${id}-h`} className="text-base font-semibold">{s.label}</h2>
        <p id={`${id}-words`} className="mt-1 text-sm text-text-muted" {...d("words")}>{s.words}</p>
        {note}
        {!s.canChange ? <p className="mt-1 text-xs text-text-muted" {...d("read-only")}>Only an Owner or Admin can change this.</p> : null}
        {problem ? <p role="alert" className="mt-1 text-sm text-text-danger" {...d("problem")}>{problem}</p> : null}
      </div>
      <button type="button" role="switch" aria-checked={s.on} aria-labelledby={`${id}-h`} aria-describedby={`${id}-words`} aria-disabled={!s.canChange || busy || undefined}
        aria-busy={busy || undefined} onClick={() => { if (s.canChange && !busy) onFlip(s); }} {...d("control")}
        className={cn("inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border px-1 py-1 pr-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40",
          s.on ? "border-primary bg-primary/10 text-text" : "border-border bg-surface text-text", !s.canChange && "cursor-not-allowed opacity-70")}>
        <span aria-hidden className={cn("relative h-6 w-11 rounded-full transition-colors", s.on ? "bg-primary" : "bg-text-muted/40")}>
          <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]", s.on ? "left-[22px]" : "left-0.5")} />
        </span>
        <span {...d("state")}>{s.on ? "On" : "Off"}</span>
      </button>
    </li>
  );
}

function AdvancedBody() {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast(), me = usePlatformStaff();
  const q = useQuery({ queryKey: KEY(token), enabled: !!token, retry: false, queryFn: () => staffApi<{ switches: Switch[] }>("/platform/firm-switches") });
  const [busy, setBusy] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<{ name: string; text: string } | null>(null);
  const flip = async (s: Switch) => {
    setBusy(s.name); setProblem(null);
    try {
      const saved = await staffApi<Switch>(`/platform/firm-switches/${encodeURIComponent(s.name)}`, { method: "PUT", json: { on: !s.on } });
      qc.setQueryData(KEY(token), (v: { switches: Switch[] } | undefined) => v ? { switches: v.switches.map((x) => x.name === s.name ? { ...x, on: saved.on } : x) } : v);
      await qc.invalidateQueries({ queryKey: ["pf", "at-risk"] });   // the case list's filter follows the switch
      toast.push({ tone: "ok", text: `${s.label} turned ${saved.on ? "on" : "off"}` });
    } catch (e) {
      setProblem({ name: s.name, text: e instanceof StaffApiError && e.status < 500 ? e.message : "Not changed. Try again." });
      await qc.invalidateQueries({ queryKey: KEY(token) });   // show the stored value, whatever happened
    } finally { setBusy(null); }
  };
  const header = (
    <header>
      <h1 className="text-2xl font-semibold">Advanced</h1>
      <p className="mt-1 text-sm text-text-muted">Switches for your whole firm. Only an Owner or Admin can change them; every change is recorded in the Activity log.</p>
    </header>
  );
  const wrap = (body: React.ReactNode) => <div className="mx-auto flex max-w-3xl flex-col gap-5">{header}{body}</div>;
  if (q.isError) return wrap(<Notice tone="danger" title="Could not load the switches"><span data-firm-switches-error>{q.error instanceof StaffApiError ? q.error.message : "Please reload the page."}</span></Notice>);
  if (!q.data) return wrap(<p role="status" className="text-sm text-text-muted" data-loading>Loading the switches…</p>);
  return wrap(<>
    <ul className="divide-y divide-border rounded-xl border border-border bg-surface-raised" aria-label="Firm switches">
      {q.data.switches.map((s) => <SwitchRow key={s.name} s={s} busy={busy === s.name} onFlip={(x) => void flip(x)} problem={problem?.name === s.name ? problem.text : null} />)}
    </ul>
    <CorporateWork />
    <p className="text-sm text-text-muted" data-firm-switches-note>Escalation and At-risk marks: a change takes effect at once and applies only to deadlines missed after it: marks already made stay in each case's history. Every change is recorded in the Activity log with who made it.</p>
    {/* CP1-PORTAL-SWITCH-UI (QA-1265): the firm's portal default for new cases, for agent/portal:configure-policy only. */}
    {me ? <FirmPortalDefault keys={me.keys} /> : null}
    {me?.keys.includes("agent/template:configure") ? <p className="text-sm" data-advanced-timings><Link to="/platform/advanced/timings" className="text-text-link underline underline-offset-4">Timings</Link>: when each automatic message goes.</p> : null}
  </>);
}

/** CORP-HIDE-RETAIL (R1.80, P-1121): "We also work for employers", the firm's switch for its corporate menus and choices
 *  (on unless an Owner or Admin turns it off). Its own read (GET /api/platform/corporate-work); turning it off is refused
 *  in the server's words while a corporate record is on file; the menu and choices follow at once. */
function CorporateWork() {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const q = useQuery({ queryKey: ["pf", "corporate-work-switch", token], enabled: !!token, retry: false, queryFn: () => staffApi<Switch>("/platform/corporate-work") });
  const [busy, setBusy] = React.useState(false), [problem, setProblem] = React.useState<string | null>(null);
  if (q.isError) return <Notice tone="danger" title="Could not load We also work for employers"><span data-corporate-work-error>{q.error instanceof StaffApiError ? q.error.message : "Please reload the page."}</span></Notice>;
  if (!q.data) return null;
  const s = { ...q.data, name: "corporate-work" };
  // Review round 2 nit 1: off, but a corporate record on file keeps the items shown (nothing that exists is hidden).
  const note = !s.on && (q.data as Switch & { offered?: boolean }).offered ? <p className="mt-1 text-sm" data-corporate-work-shown>Shown anyway: your firm has a corporate record on file, so the corporate items stay until none is left.</p> : null;
  const flip = async () => {
    setBusy(true); setProblem(null);
    try {
      const saved = await staffApi<Switch>("/platform/corporate-work", { method: "PUT", json: { on: !s.on } });
      qc.setQueryData(["pf", "corporate-work-switch", token], saved);
      toast.push({ tone: "ok", text: `${s.label}: turned ${saved.on ? "on" : "off"}` });
    } catch (e) {
      setProblem(e instanceof StaffApiError && e.status < 500 ? e.message : "Not changed. Try again.");
      await qc.invalidateQueries({ queryKey: ["pf", "corporate-work-switch", token] });
    } finally {
      setBusy(false);
      await Promise.all([qc.invalidateQueries({ queryKey: ["pf", "corporate-module"] }), qc.invalidateQueries({ queryKey: corporateWorkKey(token) })]);   // the menu and choices follow
    }
  };
  return <ul className="divide-y divide-border rounded-xl border border-border bg-surface-raised" aria-label="Corporate work"><SwitchRow s={s} busy={busy} onFlip={() => void flip()} problem={problem} tag="corporate-work" note={note} /></ul>;
}

export function AdvancedPage() {
  return <PlatformFrame crumbs={[{ label: "Advanced" }]}><AdvancedBody /></PlatformFrame>;
}
