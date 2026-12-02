// FO-7s3b part 1b (R1.58; concept screens/fo-7s-money/concept-trust.md (e) "Pay from trust…"; AG-6-68 r1-r3, r5, r7, r10;
// P-603): the right panel on an issued invoice, the one screen caller of FO-7t part 2's POST …/money/trust/applications
// (agent/invoice:issue). Offered only when the invoice detail's allowedActions has PAY_FROM_TRUST (BR-10), which FO-7q gives
// while trust shows, the invoice is owing and the Bill-to holds money for it now (`trustAvailableMinor`).
// * Same payer only (AG-6-68 r2): the Bill-to's own money on the invoice's case, or before a case when the invoice has none.
//   Another case's or another payer's money (the deliberate pick, r4) is FO-7s3b part 3; this panel never sends `pick`.
// * The amount is prefilled at the lower of available and the balance due (r3) and may be lowered. Every limit is the
//   server's: it reads the balance again under the party's lock (r7), so of two people at once the second is refused in its
//   words, "Only CAD 130.00 is available.", and the panel shows the new available figure from the refusal.
// * The two asks (r5 an uncleared cheque, and a repeat within 2 minutes) show the server's words with one confirm button,
//   which resends with its acknowledge field (`unclearedAcknowledged`, `duplicateOf`). Pay disables on the first click.
// * Success (r10): "Paid from trust: CAD X · Balance due: CAD Y", from the server's answer, and the invoice is read again.
// Legal reading of the trust rules: Unconfirmed: no counsel.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Field, Input, Notice, Panel } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { centsOf, money } from "../invoices/contract";
import { paidWords } from "./contract";

/** The route's answer (FO-7t part 2, TrustMoney.apply): the entry, and the invoice's number, status word and balance due after. */
const Applied = z.object({ entryId: z.string(), amountMinor: z.number().int(), currency: z.string(), invoice: z.object({ dueMinor: z.number().int() }) });
/** The two questions the route asks before it pays, and the field that answers each. */
type Ask = { code: "UNCLEARED" | "DUPLICATE"; words: string; duplicateOf?: string };
/** Cents as the amount box shows them: "1,130.00" → "1130.00" (centsOf reads both). */
export const typed = (minor: number) => `${Math.trunc(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;

type Props = { open: boolean; onOpenChange: (o: boolean) => void; invoiceId: string; number: string; currency: string; dueMinor: number; availableMinor: number;
  payer: string; caseLabel: string | null; returnFocus: () => HTMLElement | null };

export function PayFromTrustPanel({ open, onOpenChange, invoiceId, number, currency, dueMinor, availableMinor, payer, caseLabel, returnFocus }: Props) {
  const qc = useQueryClient(), toast = useToast();
  const [amount, setAmount] = React.useState(""), [error, setError] = React.useState<string | undefined>(), [problem, setProblem] = React.useState<string | null>(null);
  const [ask, setAsk] = React.useState<Ask | null>(null), [busy, setBusy] = React.useState(false), [available, setAvailable] = React.useState(availableMinor);
  const sending = React.useRef(false), problemBox = React.useRef<HTMLDivElement>(null), askBox = React.useRef<HTMLDivElement>(null);
  const most = Math.max(0, Math.min(available, dueMinor));
  // Reset only when the panel opens; a read again after a refusal (the invoice changed) keeps the refusal's words on screen
  // and only updates the available figure (the server's newest).
  const was = React.useRef(false);
  React.useEffect(() => {
    if (open && !was.current) { setAvailable(availableMinor); setAmount(typed(Math.max(0, Math.min(availableMinor, dueMinor)))); setError(undefined); setProblem(null); setAsk(null); }
    else if (open) setAvailable(availableMinor);
    was.current = open;
  }, [open, availableMinor, dueMinor]);
  const where = caseLabel ? `for case ${caseLabel}` : "before a case";

  const pay = async (answer?: Ask) => {
    if (sending.current) return;
    const p = centsOf(amount);
    if ("error" in p) { setError(p.error); setProblem(null); setAsk(null); requestAnimationFrame(() => document.querySelector<HTMLElement>("#pay-trust-form [data-pay-trust-amount]")?.focus()); return; }
    if (p.cents > most) { setError(`Enter an amount up to ${money(most, currency)}.`); setProblem(null); setAsk(null); requestAnimationFrame(() => document.querySelector<HTMLElement>("#pay-trust-form [data-pay-trust-amount]")?.focus()); return; }
    sending.current = true; setBusy(true); setError(undefined); setProblem(null);
    const json: Record<string, unknown> = { invoiceId, amountMinor: p.cents };
    // an answer counts only for its own question: a confirmed cheque stays confirmed when a repeat is asked next
    if (answer?.code === "UNCLEARED" || ask?.code === "UNCLEARED") json.unclearedAcknowledged = true;
    if (answer?.code === "DUPLICATE" && answer.duplicateOf) json.duplicateOf = answer.duplicateOf;
    try {
      const r = Applied.safeParse(await staffApi("/front-office/money/trust/applications", { method: "POST", json }));
      setAsk(null);
      // paid either way once the route answered 2xx: an answer this screen can't read never says "Nothing was paid"
      toast.push({ tone: "ok", text: r.success ? `${paidWords(r.data.amountMinor, r.data.invoice.dueMinor, r.data.currency, money)} on ${number}.` : `Paid from trust on ${number}. The new balance is on the invoice.` });
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      onOpenChange(false);
    } catch (x) {
      if (x instanceof StaffApiError && (x.problem.code === "UNCLEARED" || x.problem.code === "DUPLICATE")) {
        setAsk({ code: x.problem.code, words: x.message, duplicateOf: x.problem.duplicateOf });
        requestAnimationFrame(() => askBox.current?.focus());
      } else {
        setAsk(null);
        if (x instanceof StaffApiError) {
          const left = x.problem.code === "NOT_AVAILABLE" ? /([0-9][0-9,]*\.[0-9]{2})/.exec(x.message) : null;
          if (left) setAvailable(Math.round(Number(left[1].replace(/,/g, "")) * 100));   // the figure the server just read under its lock
          setError(x.field("amountMinor") ? `Enter an amount in ${currency} up to ${money(most, currency)}.` : undefined);
          setProblem(x.message);
        } else setProblem("Nothing was paid from trust. Please try again.");
        requestAnimationFrame(() => problemBox.current?.focus());
        // a refusal may mean the money or the invoice changed (another tab, another person): read it again
        await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      }
    } finally { sending.current = false; setBusy(false); }
  };

  const reads = (() => { const p = centsOf(amount); return amount && "cents" in p ? p.cents : null; })();
  return (
    <Panel open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} title="Pay from trust"
      description={<span data-pay-trust-facts>Available from {payer} {where}: <strong className="tabular-nums" data-pay-trust-available>{money(available, currency)}</strong> · Balance due: <strong className="tabular-nums" data-pay-trust-due>{money(dueMinor, currency)}</strong></span>}
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>{ask ? null : <Button type="submit" form="pay-trust-form" busy={busy} disabled={most <= 0} data-pay-trust-save>Pay from trust</Button>}</>}>
      <form id="pay-trust-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void pay(); }} noValidate>
        {problem ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="danger" title="Nothing was paid from trust"><span data-pay-trust-problem>{problem}</span></Notice></div> : null}
        <p className="text-sm text-text-muted">Only {payer}'s own money {where} pays this invoice. Unconfirmed: no counsel.</p>
        <Field label={`Amount (${currency})`} error={error}
          hint={reads !== null ? <>This payment: <strong data-pay-trust-reads>{money(reads, currency)}</strong>. Up to {money(most, currency)}.</> : `Up to ${money(most, currency)}, the lower of what is available and the balance due.`}>
          <Input inputMode="decimal" value={amount} disabled={!!ask} onChange={(e) => { setAmount(e.target.value); setError(undefined); }} data-pay-trust-amount />
        </Field>
        {ask ? (
          <div ref={askBox} tabIndex={-1} className="outline-none" data-pay-trust-ask={ask.code}>
            <Notice tone="warn" title={ask.code === "UNCLEARED" ? "A cheque has not cleared yet" : "Paid a moment ago"}>
              <span className="flex flex-col gap-3"><span data-pay-trust-ask-words>{ask.words}</span>
                <span className="flex flex-wrap gap-2">
                  <Button type="button" busy={busy} onClick={() => void pay(ask)} data-pay-trust-confirm>{ask.code === "UNCLEARED" ? "Pay anyway" : "Pay again"}</Button>
                  <Button type="button" variant="ghost" onClick={() => setAsk(null)} data-pay-trust-back>Change the amount</Button>
                </span>
              </span>
            </Notice>
          </div>
        ) : null}
      </form>
    </Panel>
  );
}
