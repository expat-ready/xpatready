// FO-7s3a part 3 (R1.58 j_58 W1 by screens; concept-trust.md walk step 4; AG-6-62, AG-6-63 r1, r7; P-567 (3); FO-7t's
// `POST …/trust/deposits`): Record trust deposit, a right panel opened from a trust request (its client, case and currency
// fixed) or from a client's Money page (before a case). Offline methods only, never Card or Card terminal; Amount; Reference
// (optional). One idempotency key per opening, sent with every submit of it, so a double click or a retry is one deposit; a
// lost answer (no answer, or a 5xx) keeps the fields as sent and the key, and Record resends it (the API replays it, never a
// second deposit). A duplicate reference is the API's question, answered with "Record anyway" on the same key. The answer
// names its TRUST receipt (R-…). Not here: the evidence file (gap G14: no upload route for it).
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { cleanReference } from "../../payments/contract";
import { centsOf, money } from "../../invoices/contract";
import { CURRENCIES, Deposited, DEPOSIT_METHODS, newDepositKey } from "./contract";
import { sureOr, onceSure } from "@/components/ui/confirm-dialog";   // IR-15: the app's own confirm, not window.confirm

const MINOR_MAX = 2_147_483_647;
type Props = {
  open: boolean; onOpenChange: (o: boolean) => void; returnFocus: () => HTMLElement | null;
  party: { personId: string | null; companyId: string | null; name: string };
  request?: { id: string; number: string | null; currency: string; caseId: string | null; openMinor: number } | null;
};

export function RecordDepositPanel({ open, onOpenChange, returnFocus, party, request }: Props) {
  const qc = useQueryClient();
  const [method, setMethod] = React.useState(""), [amount, setAmount] = React.useState(""), [currency, setCurrency] = React.useState<string>("CAD"), [reference, setReference] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({}), [problem, setProblem] = React.useState<string | null>(null);
  const [ask, setAsk] = React.useState<string | null>(null), [ack, setAck] = React.useState(false), [busy, setBusy] = React.useState(false), [unsure, setUnsure] = React.useState(false), [done, setDone] = React.useState<Deposited | null>(null);
  const sending = React.useRef(false), doneBox = React.useRef<HTMLDivElement>(null);
  const [focusErr, setFocusErr] = React.useState(0);
  React.useEffect(() => { if (focusErr) document.querySelector<HTMLElement>('#record-deposit-form [aria-invalid="true"]')?.focus(); }, [focusErr]);
  // A new opening resets the panel and takes a new key: noticed while rendering (never on a later read of the request, which
  // turns Paid after a deposit and must not clear the answer shown).
  const [wasOpen, setWasOpen] = React.useState(false), [depKey, setDepKey] = React.useState("");
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDepKey(newDepositKey());
      setMethod(""); setAmount(request && request.openMinor > 0 ? (request.openMinor / 100).toFixed(2) : ""); setCurrency(request?.currency ?? "CAD"); setReference("");
      setErrors({}); setProblem(null); setAsk(null); setAck(false); setUnsure(false); setDone(null);
    }
  }
  const cur = request?.currency ?? currency;
  const dirty = !done && (!!method || !!reference || (!!amount && !request));
  const mayClose = () => !busy && sureOr(!dirty, unsure ? { message: "This deposit may already be recorded. Close anyway?", detail: "The client's trust ledger shows it if it was.", yes: "Close anyway", no: "Stay" } : "Discard this deposit?");

  const send = async (acknowledge = ack) => {
    if (sending.current) return;
    const parsed = centsOf(amount);
    const bad = { method: method ? undefined : "Choose how the money was paid.", amount: "error" in parsed ? parsed.error : parsed.cents > MINOR_MAX ? `That amount is too large: at most ${money(MINOR_MAX, cur)}.` : undefined };
    if (bad.method || bad.amount) { setErrors(bad); setProblem(null); setFocusErr((n) => n + 1); return; }
    sending.current = true; setBusy(true); setErrors({}); setProblem(null); setAsk(null);
    try {
      const ref = cleanReference(reference);
      const body = { ...(party.personId ? { personId: party.personId } : { companyId: party.companyId }), ...(request ? { trustRequestId: request.id } : {}), ...(request?.caseId ? { caseId: request.caseId } : {}),
        method, amountMinor: (parsed as { cents: number }).cents, currency: cur, ...(ref ? { reference: ref } : {}), idempotencyKey: depKey, ...(acknowledge ? { duplicateReferenceAcknowledged: true } : {}) };
      const d = Deposited.parse(await staffApi("/front-office/money/trust/deposits", { method: "POST", json: body }));
      setDone(d); setUnsure(false); requestAnimationFrame(() => doneBox.current?.focus());
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409 && x.problem.code === "DUPLICATE_REFERENCE") { setAsk(x.message); requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-dep-anyway]")?.focus()); }
      else if (unsure && x instanceof StaffApiError && x.status === 409 && x.problem.code === "KEY_USED") { setProblem(null); setAsk(null); }   // held: the warning below already says what to check
      else if (x instanceof StaffApiError && x.status < 500) {
        setUnsure(false);
        setErrors({ method: x.field("method") ?? undefined, amount: x.field("amountMinor") ?? undefined, reference: x.field("reference") ?? undefined });
        setProblem(x.message);
        await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      } else { setUnsure(true); setProblem(null); await qc.invalidateQueries({ queryKey: ["fo", "money"] }); }
    } finally { sending.current = false; setBusy(false); }
  };
  const anyway = () => { setAck(true); void send(true); };
  const where = request ? `On ${request.number ?? "this trust request"} for ${party.name}.` : `For ${party.name}, before a case.`;
  const receiptLine = (d: Deposited) => `${d.receiptNumber} (trust receipt) recorded · ${d.receiptEmail === "SENT" ? `Receipt emailed to ${party.name}` : d.receiptEmail === "NO_ADDRESS" ? `No email address on file for ${party.name}: the receipt was not emailed` : "The receipt email could not be sent now"}`;

  return (
    <Panel open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} confirmClose={mayClose}
      title="Record trust deposit" description={`${where} Money received into the trust account by an offline method.`}
      footer={done ? <Button onClick={() => onOpenChange(false)} data-dep-close>Done</Button>
        : <><Button variant="ghost" disabled={busy} onClick={() => onceSure(mayClose(), () => onOpenChange(false))}>Close</Button><Button type="submit" form="record-deposit-form" busy={busy} disabled={busy} data-dep-save>Record</Button></>}>
      {done ? (
        <div ref={doneBox} tabIndex={-1} className="flex flex-col gap-3 outline-none" data-dep-done>
          <Notice tone="ok" title="Deposit recorded"><span data-dep-receipt>{receiptLine(done)}</span></Notice>
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-text-muted">Amount</dt><dd className="text-right tabular-nums" data-figure>{money((centsOf(amount) as { cents: number }).cents ?? 0, cur)}</dd>
            <dt className="text-text-muted">Received into</dt><dd className="text-right">Trust account</dd>
          </dl>
          {!done.cleared ? <p className="text-sm" data-dep-uncleared>Not yet cleared: a cheque counts as cleared only once the bank has it.</p> : null}
        </div>
      ) : (
        <form id="record-deposit-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void send(); }} noValidate>
          {problem ? <Notice tone="danger" title="Not recorded"><span data-dep-problem>{problem}</span></Notice> : null}
          {unsure ? <Notice tone="warn" title="No answer yet"><span data-dep-unsure>No answer came back, so this deposit may already be recorded. Press Record again: it is recorded once at most. If it still does not answer, close this panel and check the client's trust ledger.</span></Notice> : null}
          {ask ? <Notice tone="warn" title="Check before recording" action={<Button busy={busy} onClick={anyway} data-dep-anyway>Record anyway</Button>}><span data-dep-ask>{ask}</span></Notice> : null}
          <Field label="Method" error={errors.method} hint="Offline methods only: card money goes to the operating account, never to trust.">
            <Select value={method} disabled={unsure} onChange={(e) => { setMethod(e.target.value); setErrors((x) => ({ ...x, method: undefined })); }} data-dep-method>
              <option value="">Choose…</option>{DEPOSIT_METHODS.map((m) => <option key={m.code} value={m.code}>{m.word}</option>)}
            </Select>
          </Field>
          {request ? null : (
            <Field label="Currency"><Select value={currency} disabled={unsure} onChange={(e) => setCurrency(e.target.value)} data-dep-currency>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
          )}
          <Field label={`Amount (${cur})`} error={errors.amount} hint={(() => { const p = centsOf(amount); return amount && "cents" in p ? <>Recorded as <strong data-dep-reads>{money(p.cents, cur)}</strong>.</> : "For example 1,000.00."; })()}>
            <Input inputMode="decimal" value={amount} readOnly={unsure} onChange={(e) => { setAmount(e.target.value); setErrors((x) => ({ ...x, amount: undefined })); }} data-dep-amount />
          </Field>
          <Field label="Reference (optional)" error={errors.reference} hint="A cheque number or the bank's reference.">
            <Input value={reference} readOnly={unsure} onChange={(e) => { setReference(e.target.value); setAsk(null); setAck(false); }} data-dep-reference />
          </Field>
        </form>
      )}
    </Panel>
  );
}
