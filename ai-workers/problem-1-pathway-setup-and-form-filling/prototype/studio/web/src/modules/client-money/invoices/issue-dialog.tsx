// FO-7s3b part 1d (R1.58; concept screens/fo-7s-money/concept-invoices.md (b) "Issue dialog", concept-trust.md (e); AG-6-68 r2,
// r3, r5; AG-6-46; AG-6-71 r3; P-603): the one Issue dialog, a right panel (TEAM-PATTERNS "Overlays"), the screen caller of
// FO-7b's `POST …/invoices/:id/issue[?dueDate=&payFromTrustMinor=&unclearedAcknowledged=]` (agent/invoice:issue). Opened from
// the invoice detail while allowedActions has ISSUE (BR-10); FO-7s1's builder opens this same dialog (one dialog, never a copy).
// * Due date: empty = the firm's own "Due in N days" (the server's default); "Due on receipt" sets today; a past date says it
//   shows overdue (AG-6-46 edge), against the firm's day from the read (`today`), never the browser's. "Due on receipt" sends
//   `dueOnReceipt=true` and the route sets the firm's day (Lead 6). The invoice date is today (the server's).
// * Trust shows and the Bill-to holds money for it (`trustAvailableMinor` on a draft, FO-7q): the tick "Pay CAD X from trust
//   now", X the lower of available and the total (AG-6-68 r3). **Unticked by default** (Lead 5, 3 Dec: moving client trust
//   money needs a deliberate act, never a default; this replaces concept-trust.md (e)'s "ticked by default"). Ticked, the
//   amount may be lowered; the withdrawal runs in the issue's transaction, after the number, and a refusal rolls the issue
//   back (FO-7t part 2), so the dialog says "not issued" in the server's words.
// * A cheque not yet cleared asks first ("Issue anyway" sends unclearedAcknowledged); any change to the entries drops the
//   answer. An unknown outcome never says "not issued": it says we could not confirm and reads the invoice again.
// * Operating details empty: the invoice still issues and the email waits (AG-6-71 r3): "Email waits: add your payment details".
// * Issue disables on the first click (one number). Success: "INV-0008 issued · due 30 Nov 2026" (and what trust paid).
// Legal reading of the trust rules: Unconfirmed: no counsel.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Field, Input, Notice, Panel } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { typed } from "../trust/pay-from-trust";
import { centsOf, day, money } from "./contract";

/** FO-7b's answer (IssuedView): the issued invoice and what became of its email. */
const Issued = z.object({ invoice: z.object({ number: z.string().nullable(), dueDate: z.string().nullable(), dueMinor: z.number().int() }), email: z.enum(["SENT", "HELD", "NO_ADDRESS", "NOT_SENT"]) });
/** "Due on receipt": the route sets the firm's own day itself (`dueOnReceipt=true`, Lead 6); never the browser's date. */
const RECEIPT = "RECEIPT";
/** Lead 7 on #4739 (review I2): the invoices whose last issue got no answer, for this page's life. Closing and opening the
 *  dialog again (or the dialog remounting) keeps Issue off and reads the invoice first; only "Check again" (a draft) or the
 *  read finding it issued clears it. */
const UNSURE = new Set<string>();
const EMAIL_WORDS: Record<z.infer<typeof Issued>["email"], string | null> = {
  SENT: "Emailed to the client.", HELD: "Email waits: add your payment details in Getting paid, and it goes then.", NO_ADDRESS: "Not emailed: the client has no email address on file.", NOT_SENT: null,
};

type Props = { open: boolean; onOpenChange: (o: boolean) => void; invoiceId: string; currency: string; totalMinor: number;
  /** Present only while trust shows (FO-7q): what the Bill-to's own money could pay at issue. */
  trustAvailableMinor?: number; payer: string; caseLabel: string | null; returnFocus: () => HTMLElement | null;
  /** The route's today (the detail read's `today`, the firm's day, Lead 6): "Due on receipt" and the past-date hint (Copilot c). */
  today?: string };

export function IssueDialog({ open, onOpenChange, invoiceId, currency, totalMinor, trustAvailableMinor, payer, caseLabel, returnFocus, today: serverToday }: Props) {
  const qc = useQueryClient(), toast = useToast();
  const [due, setDue] = React.useState(""), [tick, setTick] = React.useState(false), [amount, setAmount] = React.useState("");
  const [available, setAvailable] = React.useState(trustAvailableMinor ?? 0), [errors, setErrors] = React.useState<{ due?: string; amount?: string }>({});
  const [problem, setProblem] = React.useState<string | null>(null), [unsure, setUnsure] = React.useState(false), [ask, setAsk] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false), [invalid, setInvalid] = React.useState(0), [checking, setChecking] = React.useState(false);
  const sending = React.useRef(false), uncleared = React.useRef(false), problemBox = React.useRef<HTMLDivElement>(null), askBox = React.useRef<HTMLDivElement>(null);
  const most = Math.max(0, Math.min(available, totalMinor)), offered = trustAvailableMinor !== undefined && most > 0;
  const was = React.useRef(false), reopened = React.useRef<(() => Promise<void>) | null>(null);
  /** The guard is kept per invoice (UNSURE), not only in this dialog's state (review I2). */
  const mark = React.useCallback((v: boolean) => { if (v) UNSURE.add(invoiceId); else UNSURE.delete(invoiceId); setUnsure(v); }, [invoiceId]);
  React.useEffect(() => {
    if (open && !was.current) {
      const a = trustAvailableMinor ?? 0, still = UNSURE.has(invoiceId);
      setAvailable(a); setDue(""); setTick(false); setAmount(typed(Math.max(0, Math.min(a, totalMinor)))); setErrors({}); setProblem(null); setUnsure(still); setAsk(null); uncleared.current = false;
      if (still) void reopened.current?.();   // opened again after no answer: Issue stays off and the invoice is read first
    }
    was.current = open;
  }, [open, trustAvailableMinor, totalMinor, invoiceId]);
  React.useEffect(() => { if (ask) askBox.current?.focus(); }, [ask]);
  React.useEffect(() => { if (problem || unsure) problemBox.current?.focus(); }, [problem, unsure]);
  React.useEffect(() => { if (invalid) document.querySelector<HTMLElement>('#issue-form [aria-invalid="true"]')?.focus(); }, [invalid]);
  /** Any change to the entries drops an answer given for the old ones (as Pay from trust, #4659 breaker m1). */
  const edit = <T,>(set: (v: T) => void) => (v: T) => { set(v); uncleared.current = false; setAsk(null); setErrors({}); };

  /** Copilot (a), Lead 6: after no answer, read the invoice before anything else. Issued already: say so and close. Still a
   *  draft: `clear` (the "Check again" button) turns Issue on again; the first read after the failure keeps the warning. */
  const check = async (clear: boolean) => {
    setChecking(true);
    try {
      const d = (await staffApi(`/front-office/money/invoices/${encodeURIComponent(invoiceId)}/detail`)) as { invoice?: { number?: string | null } } | null;
      const n = d?.invoice?.number;
      if (n) { mark(false); toast.push({ tone: "ok", text: `${n} was already issued. Nothing more was done.` }); await qc.invalidateQueries({ queryKey: ["fo", "money"] }); onOpenChange(false); return; }
      if (clear) mark(false);
    } catch { mark(true); } finally { setChecking(false); }
  };
  React.useEffect(() => { reopened.current = () => check(false); });   // the open effect reads the invoice through this (review I2)

  const issue = async (answer?: "UNCLEARED") => {
    if (sending.current || unsure || checking) return;   // Copilot (a): never a second issue while the first is unknown
    const e: { due?: string; amount?: string } = {};
    if (due && due !== RECEIPT && !/^\d{4}-\d{2}-\d{2}$/.test(due)) e.due = "Choose a date, or leave it empty for your usual terms.";
    const p = tick && offered ? centsOf(amount) : null;   // a tick no longer offered (the money went elsewhere) moves nothing
    if (p && "error" in p) e.amount = p.error;
    else if (p && p.cents > most) e.amount = `Enter an amount up to ${money(most, currency)}.`;
    if (e.due || e.amount) { setErrors(e); setProblem(null); setInvalid((n) => n + 1); return; }
    if (answer === "UNCLEARED") uncleared.current = true;
    sending.current = true; setBusy(true); setErrors({}); setProblem(null); mark(false);
    const q = new URLSearchParams();
    if (due === RECEIPT) q.set("dueOnReceipt", "true"); else if (due) q.set("dueDate", due);
    if (p && "cents" in p) { q.set("payFromTrustMinor", String(p.cents)); if (uncleared.current) q.set("unclearedAcknowledged", "true"); }
    try {
      const r = Issued.safeParse(await staffApi(`/front-office/money/invoices/${encodeURIComponent(invoiceId)}/issue${q.size ? `?${q}` : ""}`, { method: "POST" }));
      setAsk(null);
      // issued either way once the route answered 2xx: an answer this screen can't read never says "not issued"
      const head = r.success ? `${r.data.invoice.number ?? "The invoice"} issued · due ${day(r.data.invoice.dueDate)}` : "Invoice issued.";
      const paid = p && "cents" in p ? ` Paid from trust: ${money(p.cents, currency)}${r.success ? ` · Balance due: ${money(r.data.invoice.dueMinor, currency)}` : ""}.` : "";
      const mail = r.success && EMAIL_WORDS[r.data.email] ? ` ${EMAIL_WORDS[r.data.email]}` : "";
      toast.push({ tone: r.success && r.data.email === "HELD" ? "info" : "ok", text: `${head}.${paid}${mail}` });
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      onOpenChange(false);
    } catch (x) {
      if (x instanceof StaffApiError && x.problem.code === "UNCLEARED") setAsk(x.message.replace(/Apply anyway\?$/, "Issue anyway?"));
      else {
        setAsk(null);
        // Review I2: issued meanwhile (another tab, or the answer lost earlier): never under "Not issued"; read it and say so
        if (x instanceof StaffApiError && x.status === 409 && x.problem.code === "ISSUED") await check(false);
        else if (x instanceof StaffApiError && x.status < 500) {
          if (x.problem.code === "NOT_AVAILABLE" && typeof x.problem.availableMinor === "number") setAvailable(x.problem.availableMinor);
          const f = { due: x.field("dueDate") ?? undefined, amount: x.field("payFromTrustMinor") ?? undefined };
          if (f.due || f.amount) setErrors(f);
          setProblem(x.message);
          await qc.invalidateQueries({ queryKey: ["fo", "money"] });
        } else { mark(true); await check(false); }   // no answer or a 5xx: it may have been issued; read it first (Copilot a)
      }
    } finally { sending.current = false; setBusy(false); }
  };

  const today = serverToday, dated = due && due !== RECEIPT ? due : "", where = caseLabel ? `for case ${caseLabel}` : "before a case";
  return (
    <Panel open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} title="Issue invoice"
      description={<span data-issue-facts>Total: <strong className="tabular-nums" data-issue-total>{money(totalMinor, currency)}</strong> · The number is taken when you issue it.</span>}
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>{ask ? null : <Button type="submit" form="issue-form" busy={busy || checking} disabled={unsure} data-issue-save>Issue</Button>}</>}>
      <form id="issue-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void issue(); }} noValidate>
        {problem ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="danger" title="Not issued"><span data-issue-problem>{problem}</span></Notice></div> : null}
        {unsure ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="warn" title="No answer yet"><span className="flex flex-col items-start gap-2"><span data-issue-unsure>We could not confirm whether this invoice was issued. Issue stays off until it is checked.</span><Button type="button" variant="outline" busy={checking} onClick={() => void check(true)} data-issue-check>Check again</Button></span></Notice></div> : null}
        <p className="text-sm">Invoice date: <strong>today</strong></p>
        <Field label="Due date" error={errors.due}
          hint={due === RECEIPT ? <span data-issue-receipt>Due on receipt: today{today ? ` (${day(today)})` : ""}, the firm's day.</span> : dated && today && dated < today ? <span data-issue-past>This date has passed; the invoice shows overdue.</span> : dated ? `Due ${day(dated)}.` : "Empty: your usual terms (Getting paid › Due in)."}>
          <span className="flex flex-wrap items-center gap-2">
            <Input type="date" className="w-44" aria-label="Due date" aria-invalid={errors.due ? true : undefined} value={dated} disabled={!!ask} onChange={(e) => edit(setDue)(e.target.value)} data-issue-due />
            <Button type="button" variant={due === RECEIPT ? "secondary" : "outline"} aria-pressed={due === RECEIPT} disabled={!!ask} onClick={() => edit(setDue)(RECEIPT)} data-issue-on-receipt>Due on receipt</Button>
            {due ? <Button type="button" variant="ghost" disabled={!!ask} onClick={() => edit(setDue)("")} data-issue-usual>Usual terms</Button> : null}
          </span>
        </Field>
        {offered ? (
          <fieldset className="flex flex-col gap-3 rounded-xl border border-border p-3" data-issue-trust>
            <legend className="px-1 text-sm font-medium">Trust</legend>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input type="checkbox" checked={tick} disabled={!!ask} onChange={(e) => edit(setTick)(e.target.checked)} data-issue-tick />
              <span>Pay <span className="tabular-nums" data-issue-tick-amount>{money(most, currency)}</span> from trust now</span>
            </label>
            <p className="text-xs text-text-muted">Only <span className="[overflow-wrap:anywhere]">{payer}</span>'s own money {where}: {money(available, currency)} available. Nothing moves unless you tick this. Unconfirmed: no counsel.</p>
            {tick ? (
              <Field label={`Amount from trust (${currency})`} error={errors.amount} hint={`Up to ${money(most, currency)}.`}>
                <Input inputMode="decimal" value={amount} disabled={!!ask} onChange={(e) => edit(setAmount)(e.target.value)} data-issue-amount />
              </Field>
            ) : null}
          </fieldset>
        ) : null}
        {ask ? (
          <div ref={askBox} tabIndex={-1} className="outline-none" data-issue-ask>
            <Notice tone="warn" title="A cheque has not cleared yet">
              <span className="flex flex-col gap-3"><span data-issue-ask-words>{ask}</span>
                <span className="flex flex-wrap gap-2">
                  <Button type="button" busy={busy} onClick={() => void issue("UNCLEARED")} data-issue-confirm>Issue anyway</Button>
                  <Button type="button" variant="ghost" onClick={() => { setAsk(null); uncleared.current = false; requestAnimationFrame(() => document.querySelector<HTMLElement>("#issue-form [data-issue-amount]")?.focus()); }} data-issue-back>Change the amount</Button>
                </span>
              </span>
            </Notice>
          </div>
        ) : null}
      </form>
    </Panel>
  );
}
