// FO-7s3a part 1 (concept screens/fo-7s-money/concept-payments.md (c) "Record payment"; AG-6-19 r1-3, AG-6-21 r2-3, AG-6-63 r7;
// FO-7b's `POST …/money/invoices/:id/payments`, key agent/payment:record): a right panel on an issued invoice. Method (AG-6-19's
// seven words, never "Card"), Amount in the invoice's currency, Date, Reference. One idempotency key per opening, sent with every
// submit of it; Record disables on the first click. A question the API asks (a duplicate reference: "Record anyway?") is shown in
// its words with "Record anyway", which resubmits on the same key with the API's acknowledge flag. Money over the balance is
// never refused: the API records it all and answers the extra; into operating a person chooses Keep as credit (FO-7b's choice
// route; Refund there is FO-7s4's). FO-7s3a part 2 (AG-6-69; concept-payments.md (c)): while the firm's trust answer is Yes, a
// required pick with no default, "Where did this money arrive? Operating account · Trust account", sent as `receivedInto`; a
// card terminal payment is Operating only. With any other answer (Unanswered, No) nothing about trust is shown and the API's
// default (operating) applies. Money received into trust is applied to this invoice by the API in the same step, and any extra
// stays in the payer's trust balance (no Keep as credit for it). Not here: Paid by and Note (FO-7b's route takes neither:
// contract gap, named in the PR); the "Trust first" setting (concept-settings.md) is not on main, so the pick shows whenever Yes.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { centsOf, money } from "../invoices/contract";
import { useTrustAnswer } from "../trust/question";
import { cleanReference, intoWord, METHODS, newKey, Recorded, recordedWords, type Into, type Method } from "./contract";
import { sureOr, onceSure } from "@/components/ui/confirm-dialog";   // IR-15: the app's own confirm, not window.confirm

type Props = { open: boolean; onOpenChange: (o: boolean) => void; invoiceId: string; number: string; currency: string; dueMinor: number; party: string; returnFocus: () => HTMLElement | null };
/** The API's questions a person may answer "Record anyway" to, and the flag that answers each (FO-7b's PaymentIn). */
const ASKS: Record<string, "duplicateReferenceAcknowledged" | "unclearedAcknowledged"> = { DUPLICATE_REFERENCE: "duplicateReferenceAcknowledged", UNCLEARED: "unclearedAcknowledged" };
/** FO-7b refuses a day after its own (UTC) today, so the latest day offered is that one; the default is the person's own day
 *  when it is not later (break M2: west of UTC in the evening, the UTC day is already tomorrow). */
const latestDay = () => new Date().toISOString().slice(0, 10);
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const defaultDay = () => (localDay() < latestDay() ? localDay() : latestDay());
const MINOR_MAX = 2_147_483_647;   // FO-7b's limit (ports/client-money.ts MINOR_MAX)

export function RecordPaymentPanel({ open, onOpenChange, invoiceId, number, currency, dueMinor, party, returnFocus }: Props) {
  const qc = useQueryClient();
  const [method, setMethod] = React.useState<Method | "">(""), [amount, setAmount] = React.useState(""), [on, setOn] = React.useState(defaultDay()), [reference, setReference] = React.useState("");
  const [into, setInto] = React.useState<Into | "">("");
  const [errors, setErrors] = React.useState<{ method?: string; amount?: string; on?: string; reference?: string; into?: string }>({});
  // AG-6-69: "Received into" only while the answer is Yes (never Unanswered, never No); a card terminal is operating only.
  // Review I1: an answer not yet known (loading, refreshing for this opening, or failed) never lets a payment through without the
  // pick: Record waits, and a failed read says so in neutral words (no trust word: the answer may not be Yes) with Try again.
  // Part 3 (break n2): "known" is this opening's own read of the answer, finished and successful; a background refresh
  // afterwards (after any refusal the money keys are read again) never hides the pick or turns Record off.
  // Known = a successful read that landed after this opening began (its time is past the opening's baseline); failed = this
  // opening's read failed with no success since. The opening is noticed while rendering, never by a state change in an effect.
  const answer = useTrustAnswer(open), [base, setBase] = React.useState({ open: false, data: 0, error: 0 });
  if (open !== base.open) setBase({ open, data: answer.dataUpdatedAt, error: answer.errorUpdatedAt });
  const answerKnown = open === base.open && answer.isSuccess && answer.dataUpdatedAt > base.data;
  const read: "pending" | "ok" | "failed" = answerKnown ? "ok" : open === base.open && answer.errorUpdatedAt > base.error && !answer.isFetching ? "failed" : "pending";
  const readAnswer = React.useCallback(async () => { const r = await answer.refetch(); return r.isSuccess ? r.data : undefined; }, [answer]);
  React.useEffect(() => { if (open) void answer.refetch(); }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps -- read afresh on each opening only
  const trustOn = answerKnown && answer.data?.answer === "YES", cardTerminal = method === "CARD_TERMINAL", sentInto: Into | "" = cardTerminal ? "OPERATING" : into;
  const [problem, setProblem] = React.useState<string | null>(null), [ask, setAsk] = React.useState<{ code: string; words: string } | null>(null);
  const [acks, setAcks] = React.useState<Record<string, boolean>>({}), [busy, setBusy] = React.useState(false), [done, setDone] = React.useState<Recorded | null>(null);
  const [kept, setKept] = React.useState<string | null>(null), [keeping, setKeeping] = React.useState(false);
  // Break M1: no answer came back (the network, not the API): the payment may be recorded. The fields are then held as sent and
  // Record sends the same payment on the same key, which the API answers once (a replay), never twice.
  const [unsure, setUnsure] = React.useState(false);
  const key = React.useRef(""), sending = React.useRef(false), doneBox = React.useRef<HTMLDivElement>(null);
  // Break m1 (part 2): where the money went, as first sent on this key; a retry after "No answer yet" sends exactly that again,
  // never a value rebuilt from a trust answer that changed meanwhile.
  const sentIntoRef = React.useRef<Into | null>(null);
  const [maybeDone, setMaybeDone] = React.useState(false);
  // Review round 2: the first field in error is focused after it renders (an effect, not a frame that may run before it).
  const [focusErr, setFocusErr] = React.useState(0);
  React.useEffect(() => { if (focusErr) document.querySelector<HTMLElement>('#record-payment-form [aria-invalid="true"]')?.focus(); }, [focusErr]);
  // RETRY-FIX (R1.3), break m4: Record anyway takes the focus once the warning has rendered and the button is no longer
  // busy (a busy Button is disabled), in an effect: the frame used before could run before the warning existed, and the
  // focus was then lost (merge batch 10 Dec; 1 in 20 runs on a fresh copy). Once per warning, never on a later re-render.
  const askFocus = React.useRef(false), anywayBtn = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { if (ask && !busy && askFocus.current) { askFocus.current = false; anywayBtn.current?.focus(); } }, [ask, busy]);
  React.useEffect(() => {
    if (!open) return;
    key.current = newKey();   // a new opening is a new payment (FO-7s3a DW4)
    setMethod(""); setAmount(""); setOn(defaultDay()); setReference(""); setInto(""); setErrors({}); setProblem(null); setAsk(null); setAcks({}); setDone(null); setKept(null); setUnsure(false); sentIntoRef.current = null; setMaybeDone(false);
  }, [open]);
  const dirty = !done && (!!method || !!amount || !!reference || !!into);
  /** Asked before any close (Close, Escape, X): never while Record is busy; after "No answer yet" it says what may have happened. */
  const mayClose = () => !busy && sureOr(!dirty, unsure ? { message: "This payment may already be recorded. Close anyway?", detail: "The invoice shows it if it was.", yes: "Close anyway", no: "Stay" } : "Discard this payment?");
  const close = () => onceSure(mayClose(), () => onOpenChange(false));   // break m1: the footer's Close asks too

  const send = async (extraAcks: Record<string, boolean> = acks) => {
    if (sending.current || (!answerKnown && !unsure)) return;   // review N3: a retry after "No answer yet" sends what it first sent
    const parsed = centsOf(amount);
    const bad = { method: method ? undefined : "Choose how the money was paid.", amount: "error" in parsed ? parsed.error : parsed.cents > MINOR_MAX ? `That amount is too large: at most ${money(MINOR_MAX, currency)}.` : undefined, on: on ? undefined : "Enter the date the money was received.",
      into: trustOn && !sentInto ? "Choose where the money arrived: the operating account or the trust account." : undefined };
    if (bad.method || bad.amount || bad.on || bad.into) { setErrors(bad); setProblem(null); setAsk(null); setFocusErr((n) => n + 1); return; }
    sending.current = true; setBusy(true); setErrors({}); setProblem(null); setAsk(null);
    try {
      // Part 3 (break m5): the answer may have changed while the panel was open (No → Yes elsewhere): it is read again before a
      // new payment is sent, and a Yes the panel had not shown stops here and asks where the money arrived.
      let yesNow = false;
      if (!unsure) {
        const fresh = await readAnswer();
        if (!fresh) { setProblem(null); return; }
        yesNow = fresh.answer === "YES";
        if (yesNow && !sentInto) { setErrors({ into: "Choose where the money arrived: the operating account or the trust account." }); setFocusErr((n) => n + 1); return; }
      }
      // Review I1 (part 3): an explicit Trust pick is always sent, even if the answer turned No meanwhile, so the API refuses it
      // in its words (TRUST_OFF, nothing saved); it is never dropped into operating without a word.
      const intoNow: Into | null = unsure ? sentIntoRef.current : (yesNow || into === "TRUST") && sentInto ? sentInto : null;
      sentIntoRef.current = intoNow;
      const body = { method, amountMinor: (parsed as { cents: number }).cents, currency, receivedOn: on, ...(cleanReference(reference) ? { reference: cleanReference(reference) } : {}), ...(intoNow ? { receivedInto: intoNow } : {}), idempotencyKey: key.current, ...extraAcks };
      const r = Recorded.parse(await staffApi(`/front-office/money/invoices/${invoiceId}/payments`, { method: "POST", json: body }));
      setDone(r); setUnsure(false); requestAnimationFrame(() => doneBox.current?.focus());
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409 && x.problem.code && ASKS[x.problem.code]) { askFocus.current = true; setAsk({ code: x.problem.code, words: x.message }); }   // break m4: focused by the effect above
      // Break m1 (part 2): after "No answer yet", the key already used means this opening's payment was most likely recorded:
      // never "Nothing was saved" with the fields unlocked; it stays held and says to check the invoice.
      else if (unsure && x instanceof StaffApiError && x.status === 409 && x.problem.code === "KEY_USED") {
        setProblem(null); setMaybeDone(true);   // break m7: said under "No answer yet" (warn), never under "Not recorded"
        await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      }
      // Break round 2 M1: a 5xx may come after the payment was saved (a gateway time-out, the answer's own read): not a refusal
      else if (x instanceof StaffApiError && x.status < 500) {
        setUnsure(false);
        setErrors({ method: x.field("method") ?? undefined, amount: x.field("amountMinor") ? `Enter an amount in ${currency}, for example 100.00.` : undefined, on: x.field("receivedOn") ?? undefined, reference: x.field("reference") ?? undefined, into: x.field("receivedInto") ?? undefined });
        setProblem(x.message);
        void qc.invalidateQueries({ queryKey: ["fo", "money"] });   // a refusal may mean the invoice changed elsewhere: read it again (part 3, n2: Record is not held while it is read)
      } else { setUnsure(true); setProblem(null); await qc.invalidateQueries({ queryKey: ["fo", "money"] }); }
    } finally { sending.current = false; setBusy(false); }
  };
  const anyway = () => { if (!ask) return; const next = { ...acks, [ASKS[ask.code]]: true }; setAcks(next); void send(next); };
  const keep = async () => {
    if (!done || keeping) return;
    setKeeping(true); setProblem(null);
    try {
      await staffApi(`/front-office/money/payments/${done.id}/extra`, { method: "POST", json: { choice: "KEEP_AS_CREDIT" } });
      setKept(`${money(done.extra?.waitingMinor ?? 0, done.currency)} kept as credit for ${party}.`);
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (x) { setProblem(x instanceof StaffApiError ? x.message : "Not saved. Please try again."); } finally { setKeeping(false); }
  };

  const extra = done?.extra ?? null, waiting = !!extra && extra.waitingMinor > 0 && extra.choices.includes("KEEP_AS_CREDIT") && !kept;
  return (
    <Panel open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} confirmClose={mayClose}
      title="Record payment" description={`On ${number}. Balance due: ${money(dueMinor, currency)}. Money over the balance is recorded in full.`}
      footer={done ? <Button onClick={() => onOpenChange(false)} data-pay-close>Done</Button>
        : <><Button variant="ghost" disabled={busy} onClick={close}>Close</Button><Button type="submit" form="record-payment-form" busy={busy || (read === "pending" && !unsure)} disabled={busy || maybeDone || (!answerKnown && !unsure)} data-pay-save>Record</Button></>}>
      {done ? (
        <div ref={doneBox} tabIndex={-1} className="flex flex-col gap-3 outline-none" data-pay-done>
          <Notice tone="ok" title="Payment recorded"><span data-pay-receipt>{recordedWords(done, party)}</span></Notice>
          {done.replayed ? <p className="text-sm" data-pay-replayed>This payment was already recorded from this panel: it was not recorded twice.</p> : null}
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-text-muted">Amount</dt><dd className="text-right tabular-nums" data-figure>{money(done.amountMinor, done.currency)}</dd>
            <dt className="text-text-muted">{done.invoice.number ?? number}</dt><dd className="text-right" data-pay-invoice-status>{done.invoice.statusWord} · Balance due <span className="tabular-nums" data-figure>{money(done.invoice.dueMinor, done.currency)}</span></dd>
          </dl>
          {done.receivedInto === "TRUST" && done.trust ? (
            <dl className="grid grid-cols-2 gap-y-1 text-sm" data-pay-trust>
              <dt className="text-text-muted">Received into</dt><dd className="text-right" data-pay-received-into>{intoWord(done.receivedInto)}</dd>
              <dt className="text-text-muted">Paid from it to {done.invoice.number ?? number}</dt><dd className="text-right tabular-nums" data-figure data-pay-trust-applied>{money(done.trust.appliedMinor, done.currency)}</dd>
              <dt className="text-text-muted">{party}'s trust balance after</dt><dd className="text-right tabular-nums" data-figure data-pay-trust-balance>{money(done.trust.balanceMinor, done.currency)}</dd>
            </dl>
          ) : trustOn ? <p className="text-sm" data-pay-received-into>Received into: {intoWord(done.receivedInto)}</p> : null}
          {!done.cleared ? <p className="text-sm" data-pay-uncleared>Not yet cleared: a cheque counts as cleared only once the bank has it.</p> : null}
          {extra && extra.amountMinor > 0 ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3" data-pay-extra>
              <p className="text-sm font-medium"><span data-figure>{money(extra.amountMinor, done.currency)}</span> extra{extra.note ? ` · ${extra.note}` : ""}</p>
              {done.receivedInto === "TRUST" ? <p className="text-sm" data-pay-extra-trust>It stays in {party}'s trust balance.</p> : waiting ? <>
                <p className="text-sm text-text-muted">More than was due was received. Choose what happens to it.</p>
                <div><Button variant="outline" busy={keeping} onClick={() => void keep()} data-pay-keep>Keep as credit</Button></div>
              </> : kept ? <p className="text-sm" data-pay-kept>{kept}</p> : null}
            </div>
          ) : null}
          {problem ? <Notice tone="danger" title="Not saved"><span data-pay-problem>{problem}</span></Notice> : null}
        </div>
      ) : (
        <form id="record-payment-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void send(); }} noValidate>
          {problem ? <Notice tone="danger" title="Not recorded"><span data-pay-problem>{problem}</span></Notice> : null}
          {read === "failed" && !unsure ? <Notice tone="danger" title="Not ready to record" action={<Button variant="outline" onClick={() => void readAnswer()} data-pay-settings-retry>Try again</Button>}><span data-pay-settings-error>This firm's payment settings could not be loaded, so this payment can't be recorded yet. Nothing was saved.</span></Notice> : null}
          {unsure ? <Notice tone="warn" title="No answer yet"><span data-pay-unsure>{maybeDone ? "This payment may already be recorded: the invoice shows it if it was. Close this panel and check the invoice before recording it again." : "No answer came back, so this payment may already be recorded. Press Record again: it is recorded once at most. The fields stay as they were sent."}</span></Notice> : null}
          {ask ? <Notice tone="warn" title="Check before recording" action={<Button ref={anywayBtn} busy={busy} onClick={anyway} data-pay-anyway>Record anyway</Button>}><span data-pay-ask={ask.code}>{ask.words}</span></Notice> : null}
          <Field label="Method" error={errors.method}>
            <Select value={method} disabled={unsure} onChange={(e) => { const m = e.target.value as Method; setMethod(m); if (m === "CARD_TERMINAL") setInto((i) => (i === "TRUST" ? "" : i)); setErrors((x) => ({ ...x, method: undefined })); setAsk(null); }} data-pay-method>
              <option value="">Choose…</option>{METHODS.map((m) => <option key={m.code} value={m.code}>{m.word}</option>)}
            </Select>
          </Field>
          <Field label={`Amount (${currency})`} error={errors.amount} hint={(() => { const p = centsOf(amount); return amount && "cents" in p ? <>Recorded as <strong data-pay-reads>{money(p.cents, currency)}</strong>.</> : `For example 1,000.00. Balance due ${money(dueMinor, currency)}.`; })()}>
            <Input inputMode="decimal" value={amount} readOnly={unsure} onChange={(e) => { setAmount(e.target.value); setErrors((x) => ({ ...x, amount: undefined })); setAsk(null); }} data-pay-amount />
          </Field>
          {trustOn ? (
            <fieldset className="flex flex-col gap-2" data-pay-into-group aria-describedby={errors.into ? "pay-into-error" : "pay-into-hint"}>
              <legend className="text-sm font-medium">Received into: where did this money arrive?</legend>
              {(["OPERATING", "TRUST"] as const).map((v) => {
                const off = v === "TRUST" && cardTerminal;
                return (
                  <label key={v} className={`flex min-h-9 items-center gap-2 text-sm ${off ? "text-text-muted" : ""}`}>
                    <input type="radio" name="pay-into" value={v} checked={sentInto === v} disabled={off || unsure} aria-invalid={errors.into && !off ? "true" : undefined} onChange={() => { setInto(v); setErrors((x) => ({ ...x, into: undefined })); setAsk(null); }} data-pay-into={v} />
                    {intoWord(v)}
                  </label>
                );
              })}
              {errors.into ? <p id="pay-into-error" role="alert" className="text-xs text-text-danger" data-pay-into-error>{errors.into}</p>
                : <p id="pay-into-hint" className="text-xs text-text-muted">{cardTerminal ? "A card terminal payment goes to the operating account only." : "Where the money actually arrived. Into trust, it pays this invoice from the client's trust balance in the same step."}</p>}
            </fieldset>
          ) : null}
          <Field label="Date received" error={errors.on}><Input type="date" value={on} max={latestDay()} readOnly={unsure} onChange={(e) => { setOn(e.target.value); setErrors((x) => ({ ...x, on: undefined })); }} data-pay-date /></Field>
          <Field label="Reference (optional)" error={errors.reference} hint="A cheque number or the bank's reference, for example 4471.">
            <Input value={reference} readOnly={unsure} onChange={(e) => { setReference(e.target.value); setErrors((x) => ({ ...x, reference: undefined })); setAsk(null); setAcks({}); }} data-pay-reference />
          </Field>
        </form>
      )}
    </Panel>
  );
}
