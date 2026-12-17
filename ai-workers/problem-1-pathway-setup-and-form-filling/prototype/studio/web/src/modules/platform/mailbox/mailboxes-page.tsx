// PF-19ms (R1.52, PR 1; AG-10-62 rules 2 and §6, AG-10-68 rules 1, 2, 4, 7; concept screens/R1.52 BR-1 to BR-5, board
// design/board.html): Settings → Connections (the firm's mailboxes, agent/integration-mail-receive:manage) and My account
// → Email (the person's own), one page each inside PF-6's PlatformFrame, over PF-19mc's routes (GET /api/platform/mailboxes,
// POST …/connect, …/:id/check, …/:id/disconnect). One "Connect your email" button on each, offering only the providers the
// server can connect (Gmail; BR-2). Cards are masked and say their state in words (BR-3); Disconnect asks first and says
// what else it may end, Cancel focused (BR-4). The provider sends the browser back here with ?mailbox=…&kind=…&reason=…:
// read once, shown as one status line, then dropped from the address (BR-5, challenge m3).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { FoldArrow } from "@/components/fold-out";
import { Button, Dialog, Notice, Pill } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { PlatformFrame } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { BACK, ConnectAnswer, MISSING, TRY_AGAIN_REASONS, MailboxList, WORDS, type MailboxView } from "./contract";

type Kind = "FIRM" | "PERSONAL";
const PROVIDER: Record<string, string> = { GOOGLE: "Gmail" };
const TONE: Record<string, "ok" | "warn" | "danger"> = { CONNECTED: "ok", CHECKING: "warn", FAILED: "danger" };

/** The callback's words, read once from the address (only BACK's own keys; anything else is ignored). */
function useBackLine(): { line: string; missing: string[]; retry: boolean } | null {
  const [params, setParams] = useSearchParams();
  const [line] = React.useState(() => {
    const m = params.get("mailbox"), r = params.get("reason");
    if (m === "connected") return { line: BACK.connected!, missing: [], retry: false };
    if (m !== "not-connected") return null;
    const known = r && Object.hasOwn(BACK, r) && r !== "connected" ? r : "check-failed";
    // CONNECT-PARTIAL-GRANT: the unticked permissions by the callback's own words only, and Try again where ticking helps.
    const missing = known === "permissions-missing" ? (params.get("missing") ?? "").split(",").filter((w) => Object.hasOwn(MISSING, w)) : [];
    return { line: BACK[known]!, missing, retry: TRY_AGAIN_REASONS.includes(known) };
  });
  React.useEffect(() => {
    if (!params.has("mailbox") && !params.has("reason") && !params.has("kind") && !params.has("missing")) return;
    for (const k of ["mailbox", "kind", "reason", "missing"]) params.delete(k);
    setParams(params, { replace: true });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival
  return line;
}

function Card({ m, busy, onCheck, onDisconnect, btnRef }: { m: MailboxView; busy: boolean; onCheck: () => void; onDisconnect: () => void; btnRef: (el: HTMLButtonElement | null) => void }) {
  const status = WORDS.status[m.status] ?? m.status;
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-surface-raised p-4" data-mailbox-card={m.id} data-mailbox-status={m.status}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{PROVIDER[m.provider] ?? m.provider}</span>
        <span className="text-sm [overflow-wrap:anywhere]" data-mailbox-address>{m.address}</span>
        <Pill tone={TONE[m.status] ?? "neutral"}>{status}</Pill>
      </div>
      {m.isMain ? <p className="text-xs text-text-muted" data-mailbox-main>{WORDS.main}</p> : null}
      {m.status === "FAILED" ? <p className="text-sm text-text-danger" data-mailbox-failed>{m.lastErrorCode ? "The mailbox refused the connection. " : ""}{WORDS.failedHint}</p> : null}
      <p className="text-xs text-text-muted">{WORDS.checked(m.lastCheckedAt)}</p>
      <div className="flex flex-wrap gap-2">
        {m.status !== "FAILED" ? <Button variant="outline" disabled={busy} onClick={onCheck} data-mailbox-check>{WORDS.check}</Button> : null}
        <Button ref={btnRef} variant="outline" disabled={busy} onClick={onDisconnect} data-mailbox-disconnect>{WORDS.disconnect}</Button>
      </div>
    </li>
  );
}

function Mailboxes({ kind }: { kind: Kind }) {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const back = useBackLine();
  const key = ["pf", "mailboxes", token];
  const q = useQuery({ queryKey: key, enabled: !!token, retry: false, queryFn: async () => MailboxList.parse(await staffApi("/platform/mailboxes")) });
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState<MailboxView | null>(null);
  const [offer, setOffer] = React.useState(false);
  const buttons = React.useRef(new Map<string, HTMLButtonElement>());
  /** The card whose Disconnect opened the confirmation (kept after a Cancel, so the focus goes back to that button; cleared
   *  when the card is disconnected, so the focus goes to "Connect your email", never to a removed button: break M2). */
  const asked = React.useRef<string | null>(null);
  const keepBtn = React.useRef<HTMLButtonElement>(null);
  const connectBtn = React.useRef<HTMLButtonElement>(null);
  // BR-4: Cancel takes the focus when the confirmation opens (the safe choice first).
  React.useEffect(() => { if (confirm) requestAnimationFrame(() => keepBtn.current?.focus()); }, [confirm]);

  if (q.isError) return <Notice tone="danger" title="Could not load your mailboxes" action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</Notice>;
  if (!q.data) return <p role="status" className="text-sm text-text-muted" data-loading>Loading…</p>;
  const v = q.data;
  if (kind === "FIRM" && !v.canConnectFirm) return <Notice tone="warn" title="Not allowed"><span data-mailbox-forbidden>Only an Owner or Admin can connect a firm mailbox. You can connect your own email in My account.</span></Notice>;
  const list = kind === "FIRM" ? v.firm ?? [] : v.mine;

  /** Runs one action; true when it was done. */
  const run = async (fn: () => Promise<unknown>, ok?: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true); setProblem(null);
    try { await fn(); await qc.invalidateQueries({ queryKey: key }); if (ok) toast.push({ tone: "ok", text: ok }); return true; }
    catch (x) { setProblem(x instanceof StaffApiError ? x.message : "Something went wrong. Please try again."); return false; }
    finally { setBusy(false); }
  };
  const connect = () => run(async () => { window.location.assign(ConnectAnswer.parse(await staffApi("/platform/mailboxes/connect", { method: "POST", json: { kind } })).url); });
  // The confirmation closes once the work is done and the buttons are no longer busy, so the focus can land (break M2).
  const disconnect = async (m: MailboxView) => {
    if (await run(async () => { await staffApi(`/platform/mailboxes/${m.id}/disconnect`, { method: "POST" }); asked.current = null; }, "Disconnected.")) setConfirm(null);
  };

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {back ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm">
          <p role="status" className="flex-1" data-mailbox-back>{back.line}{back.missing.length ? <span className="mt-1 block" data-mailbox-missing>Not ticked: {back.missing.map((w) => MISSING[w]).join("; ")}.</span> : null}</p>
          {back.retry && v.provider ? <Button busy={busy} disabled={busy} onClick={() => void connect()} data-mailbox-try-again>Try again</Button> : null}
        </div>
      ) : null}
      {problem ? <Notice tone="danger" title="Not done"><span data-mailbox-problem>{problem}</span></Notice> : null}
      {list.length ? (
        <ul className="flex flex-col gap-3" aria-label={kind === "FIRM" ? "Firm mailboxes" : "Your mailbox"}>
          {list.map((m) => <Card key={m.id} m={m} busy={busy} btnRef={(el) => { if (el) buttons.current.set(m.id, el); else buttons.current.delete(m.id); }}
            onCheck={() => void run(() => staffApi(`/platform/mailboxes/${m.id}/check`, { method: "POST" }), "Checked.")} onDisconnect={() => { asked.current = m.id; setConfirm(m); }} />)}
        </ul>
      ) : <p className="text-sm text-text-muted" data-mailbox-none>{WORDS.none(kind === "FIRM")}</p>}
      <section aria-labelledby="mb-connect" className="flex flex-col gap-2">
        <h2 id="mb-connect" className="sr-only">{WORDS.connect}</h2>
        {!v.provider ? <Notice tone="info"><span data-mailbox-not-set-up>{WORDS.notSetUp}</span></Notice> : (
          <>
            <div>
              <Button ref={connectBtn} aria-expanded={offer} aria-controls="mb-providers" disabled={busy} onClick={() => setOffer((o) => !o)} data-mailbox-connect><FoldArrow open={offer} />{WORDS.connect}</Button>
            </div>
            {offer ? (
              <div id="mb-providers" className="flex flex-wrap gap-2" data-mailbox-providers>
                {/* BR-2: only the providers the server can connect (Gmail today, P-621). */}
                <Button variant="outline" busy={busy} disabled={busy} onClick={() => void connect()} data-mailbox-provider={v.provider}>{PROVIDER[v.provider] ?? v.provider}</Button>
              </div>
            ) : null}
            <p className="text-xs text-text-muted">{WORDS.shareLine}</p>
          </>
        )}
      </section>
      <Dialog open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null); }} title={confirm ? WORDS.confirmTitle(confirm.address) : ""} description={WORDS.confirmBody}
        returnFocus={() => (asked.current ? buttons.current.get(asked.current) : null) ?? connectBtn.current}
        footer={<><Button ref={keepBtn} variant="outline" onClick={() => setConfirm(null)} data-mailbox-keep>{WORDS.keep}</Button><Button busy={busy} onClick={() => confirm && void disconnect(confirm)} data-mailbox-confirm-disconnect>{WORDS.disconnect}</Button></>} />
    </div>
  );
}

export function ConnectionsPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.connectionsTitle }]}>
      <h1 className="mb-1 text-2xl font-semibold">{WORDS.connectionsTitle}</h1>
      <p className="mb-4 text-sm text-text-muted">{WORDS.connectionsIntro}</p>
      <Mailboxes kind="FIRM" />
    </PlatformFrame>
  );
}

export function EmailPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.emailTitle }]}>
      <h1 className="mb-1 text-2xl font-semibold">{WORDS.emailTitle}</h1>
      <p className="mb-4 text-sm text-text-muted">{WORDS.emailIntro}</p>
      <Mailboxes kind="PERSONAL" />
    </PlatformFrame>
  );
}
