// PF-5s part 2 (concept pf-5s-saas r2 §7b B1, M5; BR-7's address): the Business address panel. It saves through PF-5
// part 2's PUT /api/platform/billing/address (Owner or Admin; it works on hold), and opens by itself before any button
// that sends the firm to Stripe while the address is missing. The server's field words show on their fields (422).
import * as React from "react";
import { Button, Field, Input, Panel, Select } from "@/components/ui/controls";
import { ErrorSummary, optional, PanelGroup, type Problem } from "@/components/ui/form-panel";   // UI-8b: the panel pattern of Open a case
import { staffApi, StaffApiError } from "../session";
import { PROVINCES, SetAddressAnswer, WORDS, type AddressValue } from "./billing-contract";

type Form = { unit: string; street_number: string; street_name: string; city: string; province_state: string; postal_code: string };
const LABEL: Record<string, string> = { unit: "Unit", street_number: "Street number", street_name: "Street name", city: "City", province_state: "Province or territory", postal_code: "Postal code" };
const ORDER = ["unit", "street_number", "street_name", "city", "province_state", "postal_code"];
/** UI-8b review I1 (BIC-13): the server's field words are generic ("This is required."), so the panel names the field, in
 *  the same words on the field and in the summary: "Enter the city.", "Postal code is not in the expected format." */
const ENTER: Record<string, string> = { unit: "Enter the unit.", street_number: "Enter the street number.", street_name: "Enter the street name.", city: "Enter the city.", province_state: "Choose the province or territory.", postal_code: "Enter the postal code." };
// Round 2 Nit: a refused postal code says what is expected, since the error hides the field's "Like A1A 1A1" hint.
const named = (k: string, m: string) => (/^This is required\.?$/.test(m.trim()) ? ENTER[k] ?? m
  : k === "postal_code" && /expected format/.test(m) ? "Enter a postal code like A1A 1A1." : m.replace(/^This\b/, LABEL[k] ?? "This"));
/** UI-8b: each field's id, so a line of the problem summary can focus it. */
const idOf = (k: string) => `address-${k.replace("_", "-")}`;
const formOf = (a: AddressValue | null): Form => ({ unit: a?.unit ?? "", street_number: a?.street_number ?? "", street_name: a?.street_name ?? "", city: a?.city ?? "", province_state: a?.province_state ?? "", postal_code: a?.postal_code ?? "" });

export function AddressPanel({ open, onOpenChange, current, beforeStripe, retry = false, onSaved, returnFocus }: {
  open: boolean; onOpenChange: (o: boolean) => void; current: AddressValue | null;
  /** Opened by a button that goes on to Stripe: the panel says why, and its save button says what follows. */
  beforeStripe: boolean;
  /** Opened again because the last save did not reach Stripe: the panel says so. */
  retry?: boolean;
  onSaved: (next: string | null) => void; returnFocus: () => HTMLElement | null }) {
  const [f, setF] = React.useState<Form>(() => formOf(current));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<StaffApiError | null>(null);
  const [failed, setFailed] = React.useState<Problem[]>([]);
  const [refused, setRefused] = React.useState(0);
  React.useEffect(() => { if (open) { setF(formOf(current)); setError(null); setFailed([]); } }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps -- reset on each opening only
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null); setFailed([]);
    try {
      const body = { ...f, unit: f.unit.trim() ? f.unit : null };
      const r = SetAddressAnswer.parse(await staffApi("/platform/billing/address", { method: "PUT", json: body }));
      onSaved(r.next ?? null);
    } catch (x) {
      if (x instanceof StaffApiError) {
        setError(x);
        // UI-8b (§11.1, G21; was review m6's focus on the first refused field): "There is a problem" lists each refused
        // field in the form's order with the words shown under it, each line a link to its field; focus moves to it.
        const bad = ORDER.filter((k) => k in (x.problem.fields ?? {}));
        setFailed(bad.length ? bad.map((k) => ({ message: named(k, x.field(k) ?? ""), target: idOf(k), key: k })) : [{ message: x.message }]);
      } else setFailed([{ message: "The address was not saved. Try again in a minute." }]);
      setRefused((n) => n + 1);
    } finally { setBusy(false); }
  };
  // Break m5, R2-m2: one question before a typed address is thrown away, whichever way the panel is closed (Escape, the
  // X, the overlay or the footer's Close).
  const mayClose = () => JSON.stringify(f) === JSON.stringify(formOf(current)) || window.confirm("Discard the address you typed?");
  const fieldError = (k: string) => { const m = error?.field(k); return m ? named(k, m) : null; };
  return (
    <Panel open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} confirmClose={mayClose} title="Business address"
      description={retry ? WORDS.retryStripe : beforeStripe ? WORDS.beforeCard : WORDS.addressNeeded}
      footer={<><Button type="button" variant="secondary" onClick={() => { if (mayClose()) onOpenChange(false); }}>Cancel</Button><Button type="submit" form="pf5s-address" busy={busy} data-address-save>{beforeStripe ? "Save and continue to Stripe" : "Save address"}</Button></>}>
      <form id="pf5s-address" className="flex flex-col gap-4" onSubmit={save} noValidate data-address-form>
        {failed.length ? <div data-address-error><ErrorSummary problems={failed} shown={refused} /></div> : null}
        {/* UI-8b (§11.1): two bordered groups, each with one line of purpose. */}
        <PanelGroup name="street" legend="Street" purpose="The unit, if there is one, and the street.">
          <Field id={idOf("unit")} label={optional("Unit")} error={fieldError("unit")}><Input value={f.unit} onChange={set("unit")} autoComplete="address-line2" data-address-field="unit" /></Field>
          <Field id={idOf("street_number")} label="Street number" error={fieldError("street_number")}><Input value={f.street_number} onChange={set("street_number")} autoComplete="address-line1" required data-address-field="street_number" /></Field>
          <Field id={idOf("street_name")} label="Street name" error={fieldError("street_name")}><Input value={f.street_name} onChange={set("street_name")} autoComplete="address-line1" required data-address-field="street_name" /></Field>
        </PanelGroup>
        <PanelGroup name="place" legend="City and province" purpose="Country: Canada.">
          <Field id={idOf("city")} label="City" error={fieldError("city")}><Input value={f.city} onChange={set("city")} autoComplete="address-level2" required data-address-field="city" /></Field>
          <Field id={idOf("province_state")} label="Province or territory" error={fieldError("province_state")}>
            <Select value={f.province_state} onChange={set("province_state")} required data-address-field="province_state">
              <option value="">Choose…</option>
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </Field>
          <Field id={idOf("postal_code")} label="Postal code" hint="Like A1A 1A1" error={fieldError("postal_code")}><Input value={f.postal_code} onChange={set("postal_code")} autoComplete="postal-code" required data-address-field="postal_code" /></Field>
        </PanelGroup>
      </form>
    </Panel>
  );
}
