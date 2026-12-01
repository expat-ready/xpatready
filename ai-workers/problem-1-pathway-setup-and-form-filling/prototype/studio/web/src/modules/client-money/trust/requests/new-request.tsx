// FO-7s3a part 3 (R1.58; concept-trust.md walk step 3; AG-6-62 §6, AG-6-71 r4; BR-5; FO-7t's `POST …/trust/requests`): New
// trust request, a dialog on a client's Money page. Amount, currency, purpose, and for a person an optional case (the cases
// the reader sees, from FO-7tm's picker read). The API creates and sends it in one step, emailed with the firm's trust
// account details: never a card or a pay link. With the trust details empty it is saved unsent, in the API's words. The
// route takes no idempotency key (gap G20), so the dialog sends once per click (a ref guard) and closes on success.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { centsOf, money } from "../../invoices/contract";
import { Created, CURRENCIES, emailWords, requestPath } from "./contract";

const Cases = z.object({ items: z.array(z.object({ caseId: z.string(), caseLabel: z.string().nullable() })) });

export function NewTrustRequest({ personId, companyId, name }: { personId: string | null; companyId: string | null; name: string }) {
  const token = useStaffToken(), qc = useQueryClient(), go = useNavigate(), opener = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false), [amount, setAmount] = React.useState(""), [currency, setCurrency] = React.useState("CAD"), [purpose, setPurpose] = React.useState(""), [caseId, setCaseId] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | null>>({}), [failed, setFailed] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState<(Created & { amountMinor: number; currency: string }) | null>(null), sending = React.useRef(false);
  const cases = useQuery({ queryKey: ["fo", "money", "trust", "move-cases", token, personId], enabled: !!token && open && !!personId, retry: false,
    queryFn: async () => Cases.parse(await staffApi(`/front-office/money/trust/moves-to-case/cases?${new URLSearchParams({ personId: personId! })}`)) });
  const start = () => { setAmount(""); setCurrency("CAD"); setPurpose(""); setCaseId(""); setErrors({}); setFailed(null); setOpen(true); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    const cents = centsOf(amount), next = { amount: "error" in cents ? cents.error : null, purpose: purpose.trim() ? null : "Say what the money is for, for example: deposit for the work permit application." };
    setErrors(next); setFailed(null);
    if (next.amount || next.purpose || "error" in cents) { requestAnimationFrame(() => document.querySelector<HTMLElement>('#new-trust-request [aria-invalid="true"]')?.focus()); return; }
    sending.current = true; setBusy(true);
    try {
      const c = Created.parse(await staffApi("/front-office/money/trust/requests", { method: "POST", json: { ...(personId ? { personId } : { companyId }), ...(caseId ? { caseId } : {}), amountMinor: cents.cents, currency, purpose: purpose.trim() } }));
      setDone({ ...c, amountMinor: cents.cents, currency }); setOpen(false);
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (err) {
      const x = err instanceof StaffApiError ? err : null;
      if (x?.status === 422) setErrors({ amount: x.field("amountMinor"), purpose: x.field("purpose"), caseId: x.field("caseId") });
      // No key on this route (G20): after no answer the request may exist; the person is told to look before trying again.
      setFailed(x && x.status < 500 ? x.message : "We could not confirm the request: it may have been made and emailed to the client. Check before sending it again (there is no list of trust requests yet).");
    } finally { sending.current = false; setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-2">
      <div><Button ref={opener} variant="outline" className="max-sm:h-11" onClick={start} data-new-request>New trust request…</Button></div>
      {done ? (
        <Notice tone={done.number ? "ok" : "warn"} title={done.number ? `${done.number} sent` : "Saved, not sent"}>
          <span data-request-done>{done.number ? `${money(done.amountMinor, done.currency)} requested · ${emailWords(done.email, name)}.` : done.message ?? "Not sent yet."}</span>{" "}
          <button type="button" className="text-text-link underline underline-offset-2" onClick={() => go(requestPath(done.id))} data-request-open>Open the request</button>
        </Notice>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen} guard title="New trust request" returnFocus={() => opener.current}
        description={<>Asks {name} to pay money into your trust account before the work. It is emailed with your trust account's details; there is no card or pay link.</>}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="new-trust-request" busy={busy} disabled={busy} data-request-send>Send request</Button></>}>
        <form id="new-trust-request" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {personId ? (<>
            <Field label="Case (optional)" error={errors.caseId} hint="Leave empty for money held before a case.">
              <Select value={caseId} onChange={(e) => setCaseId(e.target.value)} disabled={!cases.data?.items.length} data-request-case>
                <option value="">{cases.data ? (cases.data.items.length ? "Before a case" : "No case: before a case") : cases.isError ? "Before a case" : "Loading cases…"}</option>
                {cases.data?.items.map((c) => <option key={c.caseId} value={c.caseId}>{c.caseLabel ?? "A case"}</option>)}
              </Select>
            </Field>
            {cases.isError ? <p className="text-sm" data-request-cases-error>This client's cases could not be loaded, so the request would be for money before a case. <button type="button" className="text-text-link underline underline-offset-2" onClick={() => void cases.refetch()} data-request-cases-retry>Try again</button></p> : null}
          </>) : null}
          <Field label="Currency"><Select value={currency} onChange={(e) => setCurrency(e.target.value)} data-request-currency>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
          <Field label={`Amount (${currency})`} error={errors.amount} hint={(() => { const p = centsOf(amount); return amount && "cents" in p ? <>Requested as <strong data-request-reads>{money(p.cents, currency)}</strong>.</> : "For example 1,130.00."; })()}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-request-amount />
          </Field>
          <Field label="What it is for" error={errors.purpose}>
            <Input value={purpose} maxLength={500} onChange={(e) => setPurpose(e.target.value)} data-request-purpose />
          </Field>
          {failed ? <p role="alert" className="text-sm text-text-danger" data-request-error>{failed}</p> : null}
        </form>
      </Dialog>
    </div>
  );
}
