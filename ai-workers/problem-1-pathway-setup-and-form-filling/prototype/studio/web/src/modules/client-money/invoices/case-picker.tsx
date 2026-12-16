// QA1321-INVOICE-CASE (R1.56, R1.62; qa QA-1321): the "Case" picker of an invoice draft. `CaseSelect` is the one control
// (a labelled list of the client's own cases, "No case" first), which FO-7s1 part 2's builder reuses; `DraftCase` wires it
// to a saved draft on the detail page: the choices are GET …/money/invoices/:id/cases (the client's cases the reader
// sees), Save is PUT …/money/invoices/:id/case. The server decides: another client's case is refused at the field in its
// words, an issued invoice in a notice. Nothing is saved on choosing; only Save case writes (WCAG 3.2.2).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Notice, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { CaseChoices, type CaseChoice } from "./contract";

export const CASE_HINT = "The client's portal shows an issued invoice as a payment to do only when the invoice has a case.";

/** The control alone: "" is "No case". A case the list does not hold (the saved one, no longer offered) stays choosable. */
export function CaseSelect({ choices, value, onChange, error, disabled, current }: { choices: CaseChoice[]; value: string; onChange: (caseId: string) => void; error?: string | null; disabled?: boolean;
  current?: { caseId: string; caseLabel: string | null } | null }) {
  const items = current && !choices.some((c) => c.caseId === current.caseId) ? [current, ...choices] : choices;
  return (
    <Field label="Case" hint={CASE_HINT} error={error}>
      <Select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} data-case-select className="max-sm:h-11">
        <option value="">No case</option>
        {items.map((c) => <option key={c.caseId} value={c.caseId}>{c.caseLabel ?? "A case (no number on file)"}</option>)}
      </Select>
    </Field>
  );
}

/** A saved draft's case, on its detail page (shown only while the reader may edit the draft: EDIT in allowedActions). */
export function DraftCase({ invoiceId, caseId, caseLabel }: { invoiceId: string; caseId: string | null; caseLabel: string | null }) {
  const token = useStaffToken(), qc = useQueryClient();
  // What the person chose and has not saved yet; null shows the draft's own case (so a fresh read never needs an effect).
  const [choice, setPicked] = React.useState<string | null>(null), picked = choice ?? caseId ?? "", [error, setError] = React.useState<string | null>(null), [failed, setFailed] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false), [done, setDone] = React.useState<string | null>(null), saveButton = React.useRef<HTMLButtonElement>(null);
  const cases = useQuery({ queryKey: ["fo", "money", "invoice-cases", token, invoiceId], enabled: !!token, retry: false,
    queryFn: async () => CaseChoices.parse(await staffApi(`/front-office/money/invoices/${encodeURIComponent(invoiceId)}/cases`)) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setFailed(null); setDone(null);
    // Always asked of the server (break F1): the page's own copy of the case may be stale, and the same case again writes nothing there.
    setBusy(true);
    try {
      await staffApi(`/front-office/money/invoices/${encodeURIComponent(invoiceId)}/case`, { method: "PUT", json: { caseId: picked || null } });
      const label = cases.data?.items.find((c) => c.caseId === picked)?.caseLabel;
      setDone(picked ? `Saved: this draft is for case ${label ?? "chosen"}.` : "Saved: this draft has no case.");
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      setPicked(null);   // the draft read again now holds it
    } catch (err) {
      const x = err instanceof StaffApiError ? err : null, atField = x?.status === 422 ? x.field("caseId") : null;
      if (atField) setError(atField); else setFailed(x?.message ?? "We could not save the case. Check your connection and try again.");
      // The page is not read again here (review Nit 3): a draft issued meanwhile would hide this picker and its notice with
      // it, leaving the person no reason. The server's words stay on screen; the next read shows the invoice as it is.
    } finally { setBusy(false); requestAnimationFrame(() => saveButton.current?.focus()); }   // break F3: the button is disabled while busy, so focus is given back (WCAG 2.4.3)
  };
  if (cases.isError) return <Notice tone="danger" title="Could not load this client's cases"><span data-case-error>{cases.error instanceof StaffApiError ? cases.error.message : "Please reload the page."}</span></Notice>;
  if (!cases.data) return <p className="text-sm text-text-muted" data-case-loading>Loading this client's cases…</p>;
  if (!cases.data.items.length && !caseId) return <p className="text-sm text-text-muted" data-case-none>Case: this client has no case you can see yet. {CASE_HINT}</p>;
  return (
    <form onSubmit={save} className="flex max-w-xl flex-col gap-2" data-draft-case noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60"><CaseSelect choices={cases.data.items} value={picked} onChange={(v) => { setPicked(v); setError(null); setDone(null); }} error={error} current={caseId ? { caseId, caseLabel } : null} /></div>
      </div>
      <div><Button ref={saveButton} type="submit" variant="outline" className="max-sm:h-11" busy={busy} data-case-save>Save case</Button></div>
      {failed ? <Notice tone="danger" title="The case was not saved"><span data-case-failed>{failed}</span></Notice> : null}
      <p role="status" className={done ? "text-sm text-text" : "sr-only"} data-case-done>{done ?? ""}</p>
    </form>
  );
}
