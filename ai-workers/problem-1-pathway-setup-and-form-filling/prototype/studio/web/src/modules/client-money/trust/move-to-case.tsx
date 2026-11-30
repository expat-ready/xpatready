// FO-7tm (R1.58 W3; P-607, P-694): "Move to a case" on a client's Money page (party.tsx), the one caller of FO-7tm's
// POST /trust/moves-to-case. Shown per currency while the client holds money before a case and the reader holds
// agent/payment:record. The client's cases come from GET /trust/moves-to-case/cases (the ones the reader sees). The server
// decides what is available (never more than held before a case or in all) and says so in words; one idempotency key per
// opening, so a double click or a retry moves once. Unconfirmed: no counsel.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { centsOf, money } from "../invoices/contract";

export const MOVE_KEY = "agent/payment:record";
const Cases = z.object({ items: z.array(z.object({ caseId: z.string(), caseLabel: z.string().nullable() })) });
const Moved = z.object({ amountMinor: z.number().int(), currency: z.string(), caseId: z.string(), beforeCaseMinor: z.number().int(), onCaseMinor: z.number().int() });
const dollars = (minor: number) => `${Math.trunc(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
const newKey = () => `move-${crypto.randomUUID()}`;

export function MoveToCase({ personId, currency, availableMinor }: { personId: string; currency: string; availableMinor: number }) {
  const token = useStaffToken(), qc = useQueryClient(), opener = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false), [caseId, setCaseId] = React.useState(""), [amount, setAmount] = React.useState(""), [reason, setReason] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | null>>({}), [failed, setFailed] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false), [done, setDone] = React.useState<string | null>(null);
  const key = React.useRef(newKey());
  const cases = useQuery({ queryKey: ["fo", "money", "trust", "move-cases", token, personId], enabled: !!token && open, retry: false,
    queryFn: async () => Cases.parse(await staffApi(`/front-office/money/trust/moves-to-case/cases?${new URLSearchParams({ personId })}`)) });
  const start = () => { key.current = newKey(); setCaseId(""); setAmount(dollars(availableMinor)); setReason(""); setErrors({}); setFailed(null); setDone(null); setOpen(true); };
  const chosen = caseId || (cases.data?.items.length === 1 ? cases.data.items[0].caseId : "");   // one case: it is the one

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = centsOf(amount), next: Record<string, string | null> = {
      caseId: chosen ? null : "Choose the case to move the money to.", amount: "error" in cents ? cents.error : null, reason: reason.trim() ? null : "Say why the money moves to this case.",
    };
    setErrors(next); setFailed(null);
    if (Object.values(next).some(Boolean) || "error" in cents) return;
    setBusy(true);
    try {
      const m = Moved.parse(await staffApi("/front-office/money/trust/moves-to-case", { method: "POST", json: { personId, caseId: chosen, currency, amountMinor: cents.cents, reason: reason.trim(), idempotencyKey: key.current } }));
      const label = cases.data?.items.find((c) => c.caseId === m.caseId)?.caseLabel ?? "the case";
      setOpen(false); setDone(`${money(m.amountMinor, m.currency)} moved to ${label}. ${money(m.beforeCaseMinor, m.currency)} is still held before a case.`);
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (err) {
      const x = err instanceof StaffApiError ? err : null;
      if (x?.status === 422) setErrors({ caseId: x.field("caseId"), amount: x.field("amountMinor"), reason: x.field("reason") });
      // Review r1 #1 (record-payment.tsx's break round 2 M1): a 5xx or a lost answer may come after the move was made, so
      // the key is kept and a retry gets the same move back (200), never a second pair. Only a refusal (4xx, nothing
      // written) makes the next try a new move.
      const refused = !!x && x.status >= 400 && x.status < 500;
      setFailed(refused ? x!.message : "We could not confirm the move: it may have been made. Check the ledger below, or press Move to the case again: the same move is never made twice.");
      if (refused && x!.status !== 422) key.current = newKey();
      void qc.invalidateQueries({ queryKey: ["fo", "money"] });   // review r1 #4: the limit shown is read again
    } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-2" data-move-to-case={currency}>
      <div><Button ref={opener} variant="outline" onClick={start} data-move-open>Move to a case</Button></div>
      {done ? <p role="status" className="text-sm text-text" data-move-done>{done}</p> : null}
      <Dialog open={open} onOpenChange={setOpen} guard title={`Move ${currency} trust money to a case`} returnFocus={() => opener.current}
        description={<>Money held for this client before a case is moved to one of their cases. It stays in trust. Up to {money(availableMinor, currency)} can be moved. Unconfirmed: no counsel.</>}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form={`move-${currency}`} busy={busy} data-move-submit>Move to the case</Button></>}>
        <form id={`move-${currency}`} onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {cases.isError ? <Notice tone="danger" title="Could not load this client's cases"><span>{cases.error instanceof StaffApiError ? cases.error.message : "Please try again."}</span></Notice> : null}
          {cases.data && !cases.data.items.length ? <Notice tone="info" title="No case to move to"><span data-move-no-case>This client has no case you can see. Open a case for them first.</span></Notice> : null}
          <Field label="Case" error={errors.caseId}>
            <Select value={chosen} onChange={(e) => setCaseId(e.target.value)} disabled={!cases.data?.items.length} data-move-case>
              <option value="">{cases.data ? "Choose a case" : "Loading cases…"}</option>
              {cases.data?.items.map((c) => <option key={c.caseId} value={c.caseId}>{c.caseLabel ?? "A case"}</option>)}
            </Select>
          </Field>
          <Field label={`Amount (${currency})`} error={errors.amount} hint={`At most ${money(availableMinor, currency)}.`}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-move-amount />
          </Field>
          <Field label="Reason" error={errors.reason}>
            <Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="For example: retainer signed for this case" data-move-reason />
          </Field>
          {failed ? <p role="alert" className="text-sm text-text-danger" data-move-error>{failed}</p> : null}
        </form>
      </Dialog>
    </div>
  );
}
