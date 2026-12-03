// FO-7s3r part 2 (R1.60 j_60 W4-W9 by screens; screens/R1.60/rules.md R7, R9-R11, R17, B7; AG-6-61 §5.4, §5.6, §5.11, §8):
// a person acts on a PREPARED deposit request: Send, Edit amount… and Don't send…, shown only to a holder of
// agent/payment:record (the routes refuse others too, 403). #4480's routes: `POST …/trust/requests/:id/send`,
// `PATCH …/trust/requests/:id` ({ amountMinor, estimatedTaxMinor }), and Don't send = `POST …/cancel` with a reason.
// The words are the API's: a refusal's detail is shown as it is, Send refused for empty trust details (B7, code
// NO_TRUST_DETAILS) names Getting paid in plain text (Lead 10 on #4837: no link until FO-7s1 part 3 builds that page), and a retainer no longer signed (R17, RETAINER_NOT_SIGNED) offers
// Don't send. An empty reason comes back from the API on the field; a typed amount that is not money is refused on the
// field by the screen's one amount reader (centsOf, as every money dialog). Every answer refreshes the Money queries, so
// the row and the request page read again. Review part 2 round 1, Important 1: a Send or Don't send ends the PREPARED
// state, so this component goes with the row's actions; its answer is handed to the page (onDone), which keeps it and
// moves focus to it.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { centsOf, money } from "../../invoices/contract";
import { emailWords, type PreparedRequest } from "./contract";

const two = (minor: number) => (minor / 100).toFixed(2);
/** The typed tax: 0 is a real estimated tax (centsOf refuses 0 for an amount). */
const taxOf = (typed: string) => (/^\s*0+(\.0{1,2})?\s*$/.test(typed) ? { cents: 0 } : centsOf(typed));

export function PreparedActions({ r, name, compact, onDone }: { r: PreparedRequest; name: string; compact?: boolean; /** The page keeps and announces the answer. */ onDone: (words: string, moveFocus: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const [refused, setRefused] = React.useState<{ words: string; code?: string } | null>(null);
  const [editing, setEditing] = React.useState(false), [amount, setAmount] = React.useState(""), [tax, setTax] = React.useState("");
  const [amountErr, setAmountErr] = React.useState<string | null>(null), [taxErr, setTaxErr] = React.useState<string | null>(null), [editFailed, setEditFailed] = React.useState<string | null>(null);
  const [stopping, setStopping] = React.useState(false), [reason, setReason] = React.useState(""), [reasonErr, setReasonErr] = React.useState<string | null>(null), [stopFailed, setStopFailed] = React.useState<string | null>(null);
  const sending = React.useRef(false), editOpener = React.useRef<HTMLButtonElement>(null), stopOpener = React.useRef<HTMLButtonElement>(null), box = React.useRef<HTMLDivElement>(null);
  const what = `${name}'s deposit request`, total = money(r.amountMinor + (r.estimatedTaxMinor ?? 0), r.currency);
  const refresh = () => qc.invalidateQueries({ queryKey: ["fo", "money"] });
  /** Send and Don't send end the PREPARED state (this goes): the page moves focus to the answer. Edit amount stays. */
  const tell = (s: string, moveFocus = true) => { setRefused(null); onDone(s, moveFocus); };
  /** One call at a time per request (a double click sends once; the route refuses a second Send anyway). */
  const once = async (fn: () => Promise<void>) => {
    if (sending.current) return;
    sending.current = true; setBusy(true);
    try { await fn(); } finally { sending.current = false; setBusy(false); await refresh(); }
  };

  const send = () => once(async () => {
    try {
      // Fresh review, Important 1: the figure said is the one sent (the server's), never the page's earlier read.
      const a = await staffApi<{ number: string; email: string; totalMinor: number; currency: string }>(`/front-office/money/trust/requests/${encodeURIComponent(r.id)}/send`, { method: "POST", json: {} });
      tell(`Sent as ${a.number}: ${money(a.totalMinor, a.currency)}. ${emailWords(a.email, name)}.`);
    } catch (x) {
      setRefused(x instanceof StaffApiError ? { words: x.message, code: x.problem.code } : { words: "Not sent. Please try again." });
      requestAnimationFrame(() => box.current?.focus());
    }
  });
  const openEdit = () => { setAmount(two(r.amountMinor)); setTax(two(r.estimatedTaxMinor ?? 0)); setAmountErr(null); setTaxErr(null); setEditFailed(null); setEditing(true); };
  const edit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = centsOf(amount), t = taxOf(tax);
    if ("error" in a || "error" in t) { setAmountErr("error" in a ? a.error : null); setTaxErr("error" in t ? t.error : null); return; }
    void once(async () => {
      try {
        const v = await staffApi<{ changed?: boolean; totalMinor: number }>(`/front-office/money/trust/requests/${encodeURIComponent(r.id)}`, { method: "PATCH", json: { amountMinor: a.cents, estimatedTaxMinor: t.cents } });
        setEditing(false);
        if (v.changed === false) tell(`Nothing changed: ${what} stays ${money(a.cents, r.currency)} + ${money(t.cents, r.currency)} estimated tax. Not sent yet.`, false);
        else tell(`Saved: ${money(a.cents, r.currency)} + ${money(t.cents, r.currency)} estimated tax = ${money(v.totalMinor ?? a.cents + t.cents, r.currency)}. Not sent yet.`, false);
      } catch (x) {
        const s = x instanceof StaffApiError ? x : null;
        setAmountErr(s?.field("amountMinor") ?? null); setTaxErr(s?.field("estimatedTaxMinor") ?? null);
        setEditFailed(s?.field("amountMinor") || s?.field("estimatedTaxMinor") ? null : s?.message ?? "Not saved. Please try again.");
      }
    });
  };
  const openStop = () => { setReason(""); setReasonErr(null); setStopFailed(null); setStopping(true); };
  const stop = (e: React.FormEvent) => {
    e.preventDefault();
    void once(async () => {
      try {
        await staffApi(`/front-office/money/trust/requests/${encodeURIComponent(r.id)}/cancel`, { method: "POST", json: { reason } });
        setStopping(false);
        tell(`Not sent: ${what} is cancelled, with no number. The client is not emailed.`);
      } catch (x) {
        const s = x instanceof StaffApiError ? x : null, f = s?.field("reason") ?? null;
        setReasonErr(f); setStopFailed(f ? null : s?.message ?? "Not saved. Please try again.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-2" data-prepared-actions={r.id}>
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "items-start"}`}>
        <Button size={compact ? "sm" : undefined} className="max-sm:h-11" busy={busy && !editing && !stopping} disabled={busy} onClick={() => void send()} aria-label={`Send ${what} (${total})`} data-action="SEND_REQUEST">Send</Button>
        <Button ref={editOpener} size={compact ? "sm" : undefined} variant="outline" className="max-sm:h-11" disabled={busy} onClick={openEdit} aria-label={`Edit amount of ${what}`} data-action="EDIT_AMOUNT">Edit amount…</Button>
        <Button ref={stopOpener} size={compact ? "sm" : undefined} variant="outline" className="max-sm:h-11" disabled={busy} onClick={openStop} aria-label={`Don't send ${what}`} data-action="DONT_SEND">Don't send…</Button>
      </div>
      <div ref={box} tabIndex={-1} className="outline-none" aria-live="polite">
        {refused ? (
          <Notice tone="warn" title="Not sent">
            <span data-prepared-refused={refused.code ?? "ERROR"}>{refused.words}</span>
            {refused.code === "NO_TRUST_DETAILS" ? <span data-getting-paid> They are kept in Getting paid, in the Money settings.</span> : null}
            {refused.code === "RETAINER_NOT_SIGNED" ? <> <Button size="sm" variant="outline" onClick={openStop} data-refused-dont-send>Don't send…</Button></> : null}
          </Notice>
        ) : null}
      </div>
      <Dialog open={editing} onOpenChange={setEditing} guard title={`Edit amount: ${what}`} returnFocus={() => editOpener.current ?? box.current}
        description="Change the deposit and its estimated tax before the request is sent. The client sees the total."
        footer={<><Button variant="outline" onClick={() => setEditing(false)}>Keep it</Button><Button type="submit" form={`edit-${r.id}`} busy={busy} disabled={busy} data-edit-submit>Save amount</Button></>}>
        <form id={`edit-${r.id}`} onSubmit={edit} className="flex flex-col gap-4" noValidate>
          <Field label={`Deposit (${r.currency})`} error={amountErr}><Input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setAmountErr(null); }} data-edit-amount /></Field>
          <Field label={`Estimated tax (${r.currency})`} error={taxErr}><Input inputMode="decimal" value={tax} onChange={(e) => { setTax(e.target.value); setTaxErr(null); }} data-edit-tax /></Field>
          {editFailed ? <p role="alert" className="text-sm text-text-danger" data-edit-error>{editFailed}</p> : null}
        </form>
      </Dialog>
      <Dialog open={stopping} onOpenChange={setStopping} guard title={`Don't send ${what}`} returnFocus={() => stopOpener.current ?? box.current}
        description="The request is cancelled before it is sent and never takes a number. The client is not emailed."
        footer={<><Button variant="outline" onClick={() => setStopping(false)}>Keep it</Button><Button type="submit" form={`stop-${r.id}`} variant="destructive" busy={busy} disabled={busy} data-dont-send-submit>Don't send</Button></>}>
        <form id={`stop-${r.id}`} onSubmit={stop} className="flex flex-col gap-4" noValidate>
          <Field label="Reason" error={reasonErr}><Input value={reason} maxLength={200} onChange={(e) => { setReason(e.target.value); setReasonErr(null); }} data-dont-send-reason /></Field>
          {stopFailed ? <p role="alert" className="text-sm text-text-danger" data-dont-send-error>{stopFailed}</p> : null}
        </form>
      </Dialog>
    </div>
  );
}

/** Review part 2 round 1, Important 1: the page keeps the last answer of PreparedActions in a polite status line and,
 *  after Send or Don't send, moves focus to it, once now and once more when the refreshed request has been read (the
 *  closing dialog or the row going would otherwise leave focus on the page's body). `readAt` is the read's update time. */
export function useActionAnswer(readAt: number) {
  const [said, setSaid] = React.useState<{ words: string; n: number } | null>(null), box = React.useRef<HTMLDivElement>(null), pending = React.useRef<"said" | "read" | null>(null);
  const onDone = React.useCallback((words: string, moveFocus: boolean) => { pending.current = moveFocus ? "said" : null; setSaid((x) => ({ words, n: (x?.n ?? 0) + 1 })); }, []);
  React.useEffect(() => { if (pending.current === "said") { box.current?.focus(); pending.current = "read"; } }, [said]);
  React.useEffect(() => { if (pending.current === "read") { box.current?.focus(); pending.current = null; } }, [readAt]);
  const line = <div ref={box} tabIndex={-1} role="status" className="outline-none">{said ? <p className="text-sm text-text-ok" data-prepared-said>{said.words}</p> : null}</div>;
  return { onDone, line };
}
