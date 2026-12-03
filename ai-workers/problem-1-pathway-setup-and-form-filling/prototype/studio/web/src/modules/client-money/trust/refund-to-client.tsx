// FO-7s3b part 1c (R1.58; concept screens/fo-7s-money/concept-trust.md (e) "Refund to client…"; AG-6-23 trust refund,
// AG-6-60 r1-r4, AG-6-68's two ways out; P-603): the second way money leaves trust, on a client's Money page (party.tsx),
// the one caller of FO-7t part 2's POST /front-office/money/trust/refunds (agent/refund:create, the key from
// GET /platform/me: there is no allowedActions off the invoice detail, concept (e), gap G22).
// One panel per currency: where the money is held (a case, or before a case), the amount up to what this client holds
// there, the method (offline only, never card), the date (today by default, never later), the reference and the reason
// (both required). The payee is the client unless "Someone else" is chosen; then a name and a reason for paying someone
// other than the payer are required ("Refunding to someone other than the payer").
// Every limit is the server's, read under the client's lock: "Only CAD X is available.", the same reference twice
// ("… Record anyway?", which names the entry it asked about) and a cheque not yet cleared ("… Refund anyway?"). The panel
// keeps every answer given for these entries and sends them again (the server may ask one, then the other); any change
// to the entries drops them. No answer or a 5xx never says "not refunded": the refund may be recorded. Unconfirmed: no counsel.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Field, Input, Notice, Panel, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { centsOf, money } from "../invoices/contract";

export const REFUND_KEY = "agent/refund:create";
/** What the client holds in one place (a case, or before a case: caseId null), in the panel's currency. */
export type Place = { caseId: string | null; caseLabel: string | null; heldMinor: number };
const METHODS = [["BANK_TRANSFER", "Bank transfer"], ["E_TRANSFER", "e-Transfer"], ["WIRE", "Wire"], ["CHEQUE", "Cheque"], ["CASH", "Cash"], ["OTHER", "Another method"]] as const;
const Refunded = z.object({ entryId: z.string(), amountMinor: z.number().int(), currency: z.string(), balanceMinor: z.number().int() });
type Ask = { code: "UNCLEARED" | "DUPLICATE_REFERENCE"; words: string; duplicateOf?: string };
const placeKey = (p: Place) => p.caseId ?? "before";
const placeWord = (p: Place) => (p.caseId ? p.caseLabel ?? "A case" : "Before a case");

export function RefundToClient({ party, name, currency, places, today }: { party: { personId: string } | { companyId: string }; name: string; currency: string; places: Place[]; today: string }) {
  const qc = useQueryClient(), toast = useToast(), opener = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false), [where, setWhere] = React.useState(""), [amount, setAmount] = React.useState(""), [method, setMethod] = React.useState("");
  const [on, setOn] = React.useState(today), [reference, setReference] = React.useState(""), [reason, setReason] = React.useState("");
  const [other, setOther] = React.useState(false), [payeeName, setPayeeName] = React.useState(""), [payeeReason, setPayeeReason] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | null>>({}), [problem, setProblem] = React.useState<string | null>(null), [unsure, setUnsure] = React.useState(false);
  const [ask, setAsk] = React.useState<Ask | null>(null), [busy, setBusy] = React.useState(false), [limit, setLimit] = React.useState<{ key: string; minor: number } | null>(null);
  const acks = React.useRef<{ uncleared?: true; duplicateOf?: string }>({}), sending = React.useRef(false);
  const problemBox = React.useRef<HTMLDivElement>(null), askBox = React.useRef<HTMLDivElement>(null);
  // The place is the person's choice, kept by its key: a place emptied by someone else stays chosen and shows CAD 0.00
  // ("no longer holds money"), never the one left (breaker M1). One place is chosen for them only when the panel opens.
  const held = places.filter((p) => p.heldMinor > 0), chosen = places.find((p) => placeKey(p) === where);
  const offered = places.filter((p) => p.heldMinor > 0 || placeKey(p) === where);
  // the server's "Only CAD X is available." is for the place it was read for (breaker m1)
  const most = chosen ? Math.max(0, Math.min(chosen.heldMinor, limit && limit.key === placeKey(chosen) ? limit.minor : chosen.heldMinor)) : 0;
  const same = (a: string, b: string) => a.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase() === b.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

  const start = () => {
    setWhere(held.length === 1 ? placeKey(held[0]) : ""); setAmount(""); setMethod(""); setOn(today); setReference(""); setReason(""); setOther(false); setPayeeName(""); setPayeeReason("");
    setErrors({}); setProblem(null); setUnsure(false); setAsk(null); setLimit(null); acks.current = {}; setOpen(true);
  };
  /** Any change to what is being refunded: the answers given were for the old entries (as Pay from trust, breaker m1). */
  const edit = <T,>(set: (v: T) => void) => (v: T) => { set(v); acks.current = {}; };
  // review I1: a refusal on the panel moves focus to the first field in error (as Pay from trust and New trust request)
  const [invalid, setInvalid] = React.useState(0);
  React.useEffect(() => { if (invalid) document.querySelector<HTMLElement>(`#refund-${currency} [aria-invalid="true"]`)?.focus(); }, [invalid, currency]);
  React.useEffect(() => { if (ask) askBox.current?.focus(); }, [ask]);
  React.useEffect(() => { if (problem || unsure) problemBox.current?.focus(); }, [problem, unsure]);

  const refund = async (answer?: Ask) => {
    if (sending.current) return;
    const p = centsOf(amount), next: Record<string, string | null> = {
      where: chosen ? null : "Choose where the money is held.",
      amount: "error" in p ? p.error : chosen && p.cents > most ? `Enter an amount up to ${money(most, currency)}.` : null,
      method: method ? null : "Choose how the money was sent back.",
      on: !on ? "Enter the date the refund was made." : on > today ? "A refund is recorded once it is made: the date can't be in the future." : null,
      reference: reference.trim() ? null : "Enter the bank, cheque or transfer reference.",
      reason: reason.trim() ? null : "Say why the money is refunded.",
      payeeName: other && !payeeName.trim() ? "Name the person or company the money went to." : other && same(payeeName, name) ? `This is the client: choose "${name} (the client who paid)" instead.` : null,
      payeeReason: other && !payeeReason.trim() ? "Refunding to someone other than the payer needs a reason." : null,
    };
    if (Object.values(next).some(Boolean) || "error" in p || !chosen) { setErrors(next); setProblem(null); setUnsure(false); setAsk(null); setInvalid((n) => n + 1); return; }
    sending.current = true; setBusy(true); setErrors({}); setProblem(null); setUnsure(false);
    if (answer?.code === "UNCLEARED") acks.current.uncleared = true;
    if (answer?.code === "DUPLICATE_REFERENCE" && answer.duplicateOf) acks.current.duplicateOf = answer.duplicateOf;
    const json: Record<string, unknown> = { ...party, ...(chosen.caseId ? { caseId: chosen.caseId } : {}), currency, amountMinor: p.cents, method, refundedOn: on,
      reference: reference.trim(), reason: reason.trim(), ...(other ? { payee: { name: payeeName.trim(), reason: payeeReason.trim() } } : {}),
      ...(acks.current.uncleared ? { unclearedAcknowledged: true } : {}), ...(acks.current.duplicateOf ? { duplicateOf: acks.current.duplicateOf } : {}) };
    try {
      const r = Refunded.safeParse(await staffApi("/front-office/money/trust/refunds", { method: "POST", json }));
      setAsk(null); setOpen(false);
      // refunded either way once the route answered 2xx: an answer this screen can't read never says "not refunded"
      toast.push({ tone: "ok", text: r.success ? `Refunded ${money(r.data.amountMinor, r.data.currency)} from trust to ${other ? payeeName.trim() : name}. Still held ${chosen.caseId ? `for ${placeWord(chosen)}` : "before a case"}: ${money(r.data.balanceMinor, r.data.currency)}.` : `Refunded from trust to ${other ? payeeName.trim() : name}. The new balance is in the ledger.` });
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (x) {
      if (x instanceof StaffApiError && (x.problem.code === "UNCLEARED" || x.problem.code === "DUPLICATE_REFERENCE")) {
        setAsk({ code: x.problem.code, words: x.message, duplicateOf: x.problem.duplicateOf });
      } else {
        setAsk(null);
        if (x instanceof StaffApiError && x.status < 500) {
          if (x.problem.code === "NOT_AVAILABLE" && typeof x.problem.availableMinor === "number") setLimit({ key: placeKey(chosen), minor: x.problem.availableMinor });   // read by the server under its lock
          if (x.status === 422) setErrors({ amount: x.field("amountMinor"), method: x.field("method"), on: x.field("refundedOn"), reference: x.field("reference"), reason: x.field("reason"), payeeName: x.field("payee") ?? x.field("payeeName"), payeeReason: x.field("payeeReason") });
          setProblem(x.message);
        } else setUnsure(true);   // no answer or a 5xx: the refund may have been recorded
        await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      }
    } finally { sending.current = false; setBusy(false); }
  };

  if (!held.length) return null;
  const id = `refund-${currency}`;
  return (
    <div data-refund={currency}>
      <Button ref={opener} variant="outline" onClick={start} data-refund-open>Refund to client…</Button>
      <Panel open={open} onOpenChange={setOpen} returnFocus={() => opener.current} title={`Refund ${currency} trust money to the client`}
        description={<span data-refund-facts>{chosen ? <>Held for <span className="[overflow-wrap:anywhere]">{name}</span> {chosen.caseId ? <>for <span className="[overflow-wrap:anywhere]">{placeWord(chosen)}</span></> : "before a case"}: <strong className="tabular-nums" data-refund-held>{money(most, currency)}</strong></> : <>Choose where the money is held.</>}</span>}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>{ask ? null : <Button type="submit" form={id} busy={busy} data-refund-save>Refund from trust</Button>}</>}>
        <form id={id} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void refund(); }} noValidate>
          {problem ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="danger" title="Not refunded"><span data-refund-problem>{problem}</span></Notice></div> : null}
          {unsure ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="warn" title="No answer yet"><span data-refund-unsure>We could not confirm whether this refund was recorded. Check the ledger on this page before you try again: the same reference is asked about first.</span></Notice></div> : null}
          <p className="text-sm text-text-muted">Money leaves trust only to an invoice or back to the client. A refund can't be undone here. Unconfirmed: no counsel.</p>
          <Field label="Held" error={errors.where}>
            <Select value={chosen ? placeKey(chosen) : ""} disabled={!!ask} onChange={(e) => edit(setWhere)(e.target.value)} data-refund-where>
              {offered.length > 1 || !chosen ? <option value="">Choose where the money is held</option> : null}
              {offered.map((p) => <option key={placeKey(p)} value={placeKey(p)}>{placeWord(p)}: {money(p.heldMinor, currency)}</option>)}
            </Select>
          </Field>
          {chosen && chosen.heldMinor <= 0 ? <Notice tone="warn" title="Nothing held here now"><span data-refund-empty>{placeWord(chosen)} no longer holds money for {name}: someone else used or refunded it. Choose where the money is held.</span></Notice> : null}
          <Field label={`Amount (${currency})`} error={errors.amount} hint={chosen ? `Up to ${money(most, currency)}.` : undefined}>
            <Input inputMode="decimal" value={amount} disabled={!!ask} onChange={(e) => edit(setAmount)(e.target.value)} data-refund-amount />
          </Field>
          <Field label="Method" error={errors.method}>
            <Select value={method} disabled={!!ask} onChange={(e) => edit(setMethod)(e.target.value)} data-refund-method>
              <option value="">Choose how it was sent back</option>
              {METHODS.map(([v, w]) => <option key={v} value={v}>{w}</option>)}
            </Select>
          </Field>
          <Field label="Date refunded" error={errors.on}>
            <Input type="date" value={on} max={today} disabled={!!ask} onChange={(e) => edit(setOn)(e.target.value)} data-refund-on />
          </Field>
          <Field label="Reference" error={errors.reference} hint="The bank, cheque or transfer reference.">
            <Input value={reference} maxLength={100} disabled={!!ask} onChange={(e) => edit(setReference)(e.target.value)} data-refund-reference />
          </Field>
          <Field label="Reason" error={errors.reason}>
            <Input value={reason} maxLength={200} disabled={!!ask} onChange={(e) => edit(setReason)(e.target.value)} placeholder="For example: the case was withdrawn" data-refund-reason />
          </Field>
          <fieldset className="flex flex-col gap-2" disabled={!!ask}>
            <legend className="mb-1 text-sm font-medium">Refund to</legend>
            <label className="flex items-center gap-2 text-sm"><input type="radio" name={`${id}-payee`} checked={!other} onChange={() => edit(setOther)(false)} data-refund-payee="client" /><span className="[overflow-wrap:anywhere]">{name} (the client who paid)</span></label>
            <label className="flex items-center gap-2 text-sm"><input type="radio" name={`${id}-payee`} checked={other} onChange={() => edit(setOther)(true)} data-refund-payee="other" />Someone else</label>
          </fieldset>
          {other ? (
            <div className="flex flex-col gap-4" data-refund-other>
              <Notice tone="warn" title="Refunding to someone other than the payer"><span>Say who received the money and why it did not go back to {name}.</span></Notice>
              <Field label="Paid to" error={errors.payeeName}><Input value={payeeName} maxLength={200} disabled={!!ask} onChange={(e) => edit(setPayeeName)(e.target.value)} data-refund-payee-name /></Field>
              <Field label="Why someone else" error={errors.payeeReason}><Input value={payeeReason} maxLength={200} disabled={!!ask} onChange={(e) => edit(setPayeeReason)(e.target.value)} data-refund-payee-reason /></Field>
            </div>
          ) : null}
          {ask ? (
            <div ref={askBox} tabIndex={-1} className="outline-none" data-refund-ask={ask.code}>
              <Notice tone="warn" title={ask.code === "UNCLEARED" ? "A cheque has not cleared yet" : "This reference is already recorded"}>
                <span className="flex flex-col gap-3"><span data-refund-ask-words>{ask.words}</span>
                  <span className="flex flex-wrap gap-2">
                    <Button type="button" busy={busy} onClick={() => void refund(ask)} data-refund-confirm>{ask.code === "UNCLEARED" ? "Refund anyway" : "Record anyway"}</Button>
                    <Button type="button" variant="ghost" onClick={() => { setAsk(null); acks.current = {}; requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${id} [data-refund-amount]`)?.focus()); }} data-refund-back>Change the refund</Button>
                  </span>
                </span>
              </Notice>
            </div>
          ) : null}
        </form>
      </Panel>
    </div>
  );
}
