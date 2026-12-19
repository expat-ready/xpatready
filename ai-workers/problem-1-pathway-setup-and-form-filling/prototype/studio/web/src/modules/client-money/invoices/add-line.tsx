// INVOICE-BUILDER (FO-7s1 part 2, R1.56, QA-1549; concept-invoices.md (b) "Builder" step 3; AG-6-4 r3, P-607 (7)): "Add a
// line" on a draft (shown when the read's allowedActions has EDIT and the person holds agent/invoice:create). Kind Fee ·
// Disbursement · Government fee, description, quantity and unit amount; a Taxable switch on Fee and Disbursement (on: the
// server's default rate for the Bill-to province; off: no tax); a Government fee line has no tax control and says why. The
// line's amount, its tax and the invoice's totals come back in the invoice read (FO-7b's POST …/:id/lines): nothing is added
// up here (BR-4). Refusals show the API's words, at the field where it names one.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { KIND_WORD, LINE_KINDS, lineBody, money, quantityOf, unitOf, type Line } from "./contract";

type Errors = { description?: string; quantity?: string; unit?: string };

export function AddLine({ invoiceId, currency }: { invoiceId: string; currency: string }) {
  const qc = useQueryClient(), toast = useToast();
  const [kind, setKind] = React.useState<Line["kind"]>("FEE"), [description, setDescription] = React.useState(""), [quantity, setQuantity] = React.useState("1");
  const [unit, setUnit] = React.useState(""), [taxable, setTaxable] = React.useState(true);
  const [errors, setErrors] = React.useState<Errors>({}), [problem, setProblem] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false), first = React.useRef<HTMLSelectElement>(null), form = React.useRef<HTMLFormElement>(null);
  const gov = kind === "GOVERNMENT_FEE";
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    const q = quantityOf(quantity), u = unitOf(unit);
    const bad: Errors = { description: description.trim() ? undefined : "Describe the line, for example Consultation.", quantity: "error" in q ? q.error : undefined, unit: "error" in u ? u.error : undefined };
    if (bad.description || bad.quantity || bad.unit) { setErrors(bad); setProblem(null); requestAnimationFrame(() => document.querySelector<HTMLElement>('#add-line-form [aria-invalid="true"]')?.focus()); return; }
    sending.current = true; setBusy(true); setErrors({}); setProblem(null);
    try {
      await staffApi(`/front-office/money/invoices/${encodeURIComponent(invoiceId)}/lines`, { method: "POST", json: lineBody({ kind, description, quantity: (q as { n: number }).n, unitMinor: (u as { cents: number }).cents, taxable }) });
      toast.push({ tone: "ok", text: `${KIND_WORD[kind]} line added.` });
      setDescription(""); setQuantity("1"); setUnit(""); setTaxable(true);
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      first.current?.focus();
    } catch (x) {
      if (x instanceof StaffApiError) {
        // break m4: a field the API names shows the API's own words (a unit over the limit is caught here first, break m3)
        const d = x.field("description"), q2 = x.field("quantity"), u2 = x.field("unitMinor");
        setErrors({ description: d ? x.message : undefined, quantity: q2 ?? undefined, unit: u2 ? x.message : undefined });   // re-review Nit A: the server's reason (e.g. quantity × unit over the limit)
        setProblem(x.message);
      } else setProblem("Nothing was saved. Please try again.");
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });   // a refusal may mean the draft changed (issued in another tab)
      // break m2 (re-check N2): only when the refusal closed this form (the draft was issued in another tab) are its words
      // also said in a toast, and the focus goes to the page's heading; a refusal shown in place gets no toast (QA-286)
      const words = x instanceof StaffApiError ? x.message : "nothing was saved. Please try again.";
      requestAnimationFrame(() => { if (!form.current?.isConnected) { toast.push({ tone: "danger", text: `Line not added: ${words}` }); document.querySelector<HTMLElement>("h1[tabindex]")?.focus(); } });
    } finally { sending.current = false; setBusy(false); }
  };
  const u = unitOf(unit), q = quantityOf(quantity);
  return (
    <form ref={form} id="add-line-form" aria-labelledby="add-line-h" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4" noValidate onSubmit={(e) => void add(e)} data-add-line>
      <h3 id="add-line-h" className="text-base font-semibold">Add a line</h3>
      {problem ? <Notice tone="danger" title="Line not added"><span data-add-line-problem>{problem}</span></Notice> : null}
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <Field label="Kind"><Select ref={first} value={kind} onChange={(e) => setKind(e.target.value as Line["kind"])} data-line-kind>{LINE_KINDS.map((k) => <option key={k} value={k}>{KIND_WORD[k]}</option>)}</Select></Field>
        <Field label="Description" error={errors.description}><Input value={description} onChange={(e) => { setDescription(e.target.value); setErrors((x) => ({ ...x, description: undefined })); }} maxLength={500} data-line-description /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-[8rem_12rem_1fr]">
        <Field label="Quantity" error={errors.quantity}><Input inputMode="numeric" value={quantity} onChange={(e) => { setQuantity(e.target.value); setErrors((x) => ({ ...x, quantity: undefined })); }} data-line-quantity /></Field>
        <Field label={`Unit amount (${currency})`} error={errors.unit} hint={unit && "cents" in u ? <>Reads as <strong data-line-reads>{money(u.cents, currency)}</strong>{"n" in q && q.n > 1 ? ` × ${q.n}` : ""}</> : "For example 250.00"}>
          <Input inputMode="decimal" value={unit} onChange={(e) => { setUnit(e.target.value); setErrors((x) => ({ ...x, unit: undefined })); }} data-line-unit />
        </Field>
        <div className="flex flex-col justify-end pb-1 text-sm">
          {gov ? <p className="text-text-muted" data-line-gov-hint>Government fees are never taxed.</p>
            : <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} data-line-taxable /> Taxable <span className="text-xs text-text-muted">(the tax for this invoice's Bill-to province, when your firm is registered for tax)</span></label>}
        </div>
      </div>
      <div><Button type="submit" variant="secondary" busy={busy} data-line-add>Add line</Button><span className="ml-3 text-xs text-text-muted">The amount, the tax and the totals are worked out when the line is saved.</span></div>
    </form>
  );
}
