// PF-4ps part (c) (R1.62; concept screens/R1.62/concept.md §4 (c), BR-9..BR-11; PF-4pw's routes): the Portal access panel
// on a client's record. It reads the client's access state (agent/portal:list; without it the panel is not drawn, and a 403
// draws nothing), draws only the actions the state and the person's keys allow, and shows the server's words for every
// refusal. Suspend asks a reason in a side panel; Revoke and End sessions ask yes or no. The state re-reads after each action.
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Panel, Pill } from "@/components/ui/controls";
import { FoldArrow } from "@/components/fold-out";
import { Skeleton } from "@/components/ui/skeleton";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import type { Me } from "@/modules/front-office/sales/contract";
import { allowedActions, HISTORY_SHOWN, PORTAL_KEY, REASON_MAX, PortalAccess, portalPath, type Action } from "./contract";
import * as W from "./copy";

const WHEN = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });
const when = (s: string) => WHEN.format(new Date(s));

export function ClientPortalAccessPanel({ personId, name, me }: { personId: string; name: string; me: Me }) {
  const token = useStaffToken(), qc = useQueryClient();
  const mayList = me.keys.includes(PORTAL_KEY.list);
  const key = ["pf", "portal-access", token, personId];
  const state = useQuery({ queryKey: key, enabled: mayList, retry: false, queryFn: async () => PortalAccess.parse(await staffApi(portalPath(personId))) });
  const [asking, setAsking] = React.useState<Action | null>(null);
  const [reason, setReason] = React.useState("");
  const [result, setResult] = React.useState<{ tone: "ok" | "warn" | "danger"; text: string } | null>(null);
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  const opener = React.useRef<HTMLElement | null>(null), heading = React.useRef<HTMLHeadingElement | null>(null);
  const inFlight = React.useRef(false);   // round 2 (I1): a synchronous hold, so a double click sends one POST (isPending arrives a render late)
  const act = useMutation({
    mutationFn: async (a: Action) => PortalAccess.parse(await staffApi(portalPath(personId, a), { method: "POST", json: a.ask === "reason" || reason.trim() ? { reason: reason.trim() } : {} })),
    onSettled: () => { inFlight.current = false; },
    onSuccess: (s, a) => {
      qc.setQueryData(key, s); setAsking(null); setReason(""); setFieldError(null);
      setResult(s.sent === false ? { tone: "warn", text: s.message ?? "Invitation not sent." } : { tone: "ok", text: W.DONE[a.id] });
    },
    onError: (e) => {
      const field = e instanceof StaffApiError ? e.field("reason") : null;
      if (field) { setFieldError(field); return; }   // the side panel stays open with the server's words on the field
      // round 2 (M1, BIC-13): any refusal but a state conflict keeps the side panel or dialog open, the typed reason kept
      if (asking && !(e instanceof StaffApiError && e.status === 409)) { setFieldError(e instanceof Error ? e.message : "That did not work. Try again."); return; }
      setAsking(null); setFieldError(null);
      setResult({ tone: "danger", text: e instanceof Error ? e.message : "That did not work. Try again." });
      void state.refetch();   // a PORTAL_STATE refusal: show where the access really is now (BR-10)
    },
  });
  const send = (a: Action) => { if (inFlight.current) return; inFlight.current = true; act.mutate(a); };
  // round 2 (m1): after an action the button pressed may be gone; focus comes back to the panel's heading, not the page
  React.useEffect(() => {
    if (!result) return;
    const t = window.setTimeout(() => { const at = document.activeElement; if (!at || at === document.body || !heading.current?.closest("section")?.contains(at)) heading.current?.focus(); }, 50);
    return () => window.clearTimeout(t);
  }, [result]);
  const back = () => (opener.current?.isConnected ? opener.current : heading.current);
  if (!mayList) return null;
  if (state.error instanceof StaffApiError && state.error.status === 403) return null;
  const start = (a: Action) => (e: React.MouseEvent<HTMLElement>) => {
    opener.current = e.currentTarget; setResult(null); setReason(""); setFieldError(null);
    if (a.ask === "now") send(a); else setAsking(a);
  };
  const close = () => { if (!act.isPending) { setAsking(null); setFieldError(null); } };
  const s = state.data;
  const actions = s ? allowedActions(s.status, me.keys) : [];
  const shown = s ? (all ? s.invitations : s.invitations.slice(0, HISTORY_SHOWN)) : [];
  return (
    <section aria-labelledby="portal-access" data-portal-access={state.isError ? "error" : s?.status ?? "loading"} className="max-w-2xl space-y-3 rounded-xl border border-border bg-surface-raised p-4">
      <h2 id="portal-access" ref={heading} tabIndex={-1} className="text-sm font-semibold outline-none">{W.PANEL_TITLE}</h2>
      {state.isLoading ? <div data-loading className="space-y-2"><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-full" /><span className="sr-only">Loading</span></div>
        : state.isError || !s ? <Notice tone="danger" title={state.error instanceof StaffApiError && state.error.status === 404 ? W.NOT_AVAILABLE : W.LOAD_FAILED}
            action={<Button size="sm" variant="secondary" busy={state.isFetching} onClick={() => void state.refetch()}>{W.TRY_AGAIN}</Button>} />
        : <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Pill tone={W.STATUS_WORDS[s.status].tone}><span data-status>{W.STATUS_WORDS[s.status].label}</span></Pill>
            <span className="text-text-muted" data-last-sign-in>{W.LAST_SIGN_IN(s.lastSignInAt, when)}</span>
            {s.sessionMayBeOpen ? <span className="text-text-muted" data-session-open>{W.SESSION_OPEN}</span> : null}
          </div>
          <p className="text-sm">{W.STATUS_WORDS[s.status].line}</p>
          {result ? <Notice tone={result.tone}><span data-result>{result.text}</span></Notice> : null}
          {actions.length ? <div className="flex flex-wrap gap-2" data-actions>{actions.map((a, i) => (
            <Button key={a.id} size="sm" variant={i === 0 ? "default" : a.id === "revoke" ? "ghost" : "secondary"} busy={act.isPending && act.variables?.id === a.id} disabled={act.isPending}
              onClick={start(a)} data-action={a.id}>{W.ACTION_LABEL[a.id]}</Button>))}</div>
            : <p className="text-sm text-text-muted" data-no-actions>{W.NO_ACTIONS}</p>}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{W.HISTORY_TITLE}</h3>
            {s.invitations.length ? <ul className="mt-1 divide-y divide-border text-sm" data-invitations>{shown.map((i) => (
              <li key={i.id} className="flex flex-wrap justify-between gap-x-3 py-1.5" data-invitation={i.state}>
                <span>Sent {when(i.sentAt)} · {i.state === "LIVE" ? `works until ${when(i.expiresAt)}` : `until ${when(i.expiresAt)}`}</span>
                <span className="font-medium">{W.INVITATION_STATE[i.state]}</span>
              </li>))}</ul>
              : <p className="mt-1 text-sm text-text-muted" data-no-invitations>{W.HISTORY_EMPTY}</p>}
            {s.invitations.length > HISTORY_SHOWN ? <Button size="sm" variant="link" className="h-auto px-0" aria-expanded={all} onClick={() => setAll(!all)} data-show-all><FoldArrow open={all} />{all ? W.SHOW_FEWER : W.SHOW_ALL(s.invitations.length)}</Button> : null}
            {s.moreInvitations ? <p className="text-xs text-text-muted" data-more-invitations>{W.HISTORY_MORE}</p> : null}
          </div>
        </>}
      <Panel open={asking?.ask === "reason"} onOpenChange={(o) => { if (!o) close(); }} title={W.SUSPEND_TITLE} description={W.SUSPEND_DESCRIPTION(name)} returnFocus={back}
        footer={<><Button variant="ghost" onClick={close}>{W.CANCEL}</Button><Button busy={act.isPending} onClick={() => asking && send(asking)} data-confirm>{W.ACTION_LABEL.suspend}</Button></>}>
        <form onSubmit={(e) => { e.preventDefault(); if (asking) send(asking); }}>
          <Field label={W.REASON_LABEL} hint={W.REASON_HINT} error={fieldError}>
            <Input maxLength={REASON_MAX} value={reason} aria-required onChange={(e) => { setReason(e.target.value); setFieldError(null); }} data-reason />
          </Field>
        </form>
      </Panel>
      {(["revoke", "endSessions"] as const).map((id) => (
        <Dialog key={id} open={asking?.id === id} onOpenChange={(o) => { if (!o) close(); }} title={W.CONFIRM[id].title(name)} description={W.CONFIRM[id].description} returnFocus={back}
          footer={<><Button variant="ghost" onClick={close}>{W.CONFIRM[id].no}</Button><Button variant={id === "revoke" ? "destructive" : "default"} busy={act.isPending} onClick={() => asking && send(asking)} data-confirm>{W.CONFIRM[id].yes}</Button></>}>
          <Field label={W.REASON_OPTIONAL} hint={W.REASON_HINT} error={fieldError}>
            <Input maxLength={REASON_MAX} value={reason} onChange={(e) => { setReason(e.target.value); setFieldError(null); }} data-reason />
          </Field>
        </Dialog>))}
    </section>
  );
}
