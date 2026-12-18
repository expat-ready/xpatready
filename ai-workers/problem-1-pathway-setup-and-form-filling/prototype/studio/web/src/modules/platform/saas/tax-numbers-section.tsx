// SA4-TAXNUM (R1.21; SA-4-60; QA-1068): the firm's sales tax numbers on Plan and billing. A Canadian firm records its
// GST/HST number (a Quebec address also its QST number) or declares it is not registered; a firm outside Canada does not
// see this section. Only the Owner edits (agent/subscription:cancel); others read. It saves through
// PUT /api/platform/billing/tax-numbers; the server's field words show on their fields (422), and focus moves to the
// first refused field. Shown before the first invoice (trial) as "Needed before your first invoice". Wording Sample;
// what an invoice must carry: Unconfirmed: no counsel.
import * as React from "react";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "../session";
import { SetTaxNumbersAnswer, TAX_WORDS, type Billing } from "./billing-contract";

type T = NonNullable<Billing["taxNumbers"]>;
const LABEL: Record<string, string> = { gstHstNumber: "GST/HST number", qstNumber: "QST number", notRegistered: "Not registered" };

export function TaxNumbersSection({ t: read, canEdit, onSaved }: { t: T | undefined; canEdit: boolean; onSaved: () => void }) {
  // The save's own answer shows at once (no flash of the old numbers while the page reads again); a new read replaces it.
  const [answer, setAnswer] = React.useState<{ over: T | undefined; value: T } | null>(null);
  const t = answer && answer.over === read ? answer.value : read;
  const [editing, setEditing] = React.useState(false);
  const [gst, setGst] = React.useState(""), [qst, setQst] = React.useState(""), [none, setNone] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<StaffApiError | null>(null), [failed, setFailed] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<string | null>(null), [stale, setStale] = React.useState(false);
  const form = React.useRef<HTMLFormElement>(null), editButton = React.useRef<HTMLButtonElement>(null), noteBox = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (note) noteBox.current?.focus(); }, [note]);
  if (!t || !t.asked) return null;
  const open = () => { setGst(t.gstHstNumber ?? ""); setQst(t.qstNumber ?? ""); setNone(t.notRegistered); setError(null); setFailed(null); setNote(null); setEditing(true); window.setTimeout(() => form.current?.querySelector<HTMLElement>("input")?.focus(), 0); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null); setFailed(null);
    try {
      const body = { ...(none ? { notRegistered: true, gstHstNumber: null, qstNumber: null } : { notRegistered: false, gstHstNumber: gst.trim() || null, qstNumber: qst.trim() || null }), version: t.version };
      const r = SetTaxNumbersAnswer.parse(await staffApi("/platform/billing/tax-numbers", { method: "PUT", json: body }));
      if (r.taxNumbers) setAnswer({ over: read, value: r.taxNumbers });
      setEditing(false); setStale(false); setNote(r.changed ? (r.next ?? "Saved.") : "Nothing changed."); onSaved();
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409) {   // STALE: changed meanwhile; show what is there now, in words
        setEditing(false); setStale(true); setNote(x.message); onSaved();
      } else if (x instanceof StaffApiError) {
        setError(x);
        const bad = Object.keys(x.problem.fields ?? {}).filter((k) => k in LABEL);
        setFailed(bad.length ? `Check these: ${bad.map((k) => LABEL[k]).join(", ")}.` : x.message);
        if (bad.length) window.setTimeout(() => form.current?.querySelector<HTMLElement>(`[data-tax-field="${bad[0]}"]`)?.focus(), 0);
      } else setFailed("Your tax numbers were not saved. Try again in a minute.");
    } finally { setBusy(false); }
  };
  const shown = t.notRegistered ? <p data-tax-shown>{TAX_WORDS.notRegistered.replace("My firm is", "Your firm declared it is")}.</p>
    : <dl className="grid grid-cols-[max-content_1fr] gap-x-3" data-tax-shown>
        <dt className="text-text-muted">GST/HST number</dt><dd data-tax-gst>{t.gstHstNumber ?? TAX_WORDS.missing}</dd>
        {t.quebec || t.qstNumber ? <><dt className="text-text-muted">QST number</dt><dd data-tax-qst>{t.qstNumber ?? TAX_WORDS.missing}</dd></> : null}
      </dl>;
  return (
    <section aria-labelledby="sa4-tax-h" className="mt-6" data-tax-numbers>
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="sa4-tax-h" className="text-base font-semibold">Sales tax numbers</h2>
        {canEdit && t.addressSaved && !editing ? <Button ref={editButton} variant="outline" size="sm" onClick={open} data-tax-edit>{t.recorded ? "Edit tax numbers" : "Add numbers"}</Button> : null}
      </div>
      <p className="mt-1 text-sm text-text-muted">{TAX_WORDS.why}</p>
      {!t.addressSaved ? <p className="mt-1 text-sm text-text-muted" data-tax-address-first>{TAX_WORDS.addressFirst}</p>
        : !t.recorded && !editing ? <Notice tone="warn" className="mt-2"><span data-tax-needed>{TAX_WORDS.missing} {canEdit ? "" : TAX_WORDS.ownerOnly}</span></Notice> : null}
      {t.addressSaved && !editing ? <div className="mt-1 text-sm [overflow-wrap:anywhere]">{shown}{canEdit || !t.recorded ? null : <p className="text-xs text-text-muted">{TAX_WORDS.ownerOnly}</p>}</div> : null}
      {editing ? (
        <form ref={form} className="mt-2 flex max-w-md flex-col gap-3" onSubmit={save} noValidate data-tax-form>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={none} onChange={(e) => setNone(e.target.checked)} data-tax-field="notRegistered" aria-describedby={error?.field("notRegistered") ? "sa4-tax-none-err" : undefined} />{TAX_WORDS.notRegistered}</label>
          {error?.field("notRegistered") ? <p id="sa4-tax-none-err" role="alert" className="text-xs text-text-danger">{error.field("notRegistered")}</p> : null}
          {!none ? <>
            <Field label="GST/HST number" hint={TAX_WORDS.gstHint} error={error?.field("gstHstNumber") ?? null}><Input value={gst} onChange={(e) => setGst(e.target.value)} autoComplete="off" spellCheck={false} data-tax-field="gstHstNumber" /></Field>
            <Field label={t.quebec ? "QST number" : "QST number (optional)"} hint={TAX_WORDS.qstHint} error={error?.field("qstNumber") ?? null}><Input value={qst} onChange={(e) => setQst(e.target.value)} autoComplete="off" spellCheck={false} data-tax-field="qstNumber" /></Field>
          </> : null}
          {failed ? <Notice tone="danger" title="Not saved"><span data-tax-error>{failed}</span></Notice> : null}
          <div className="flex gap-2"><Button type="submit" busy={busy} data-tax-save>Save numbers</Button><Button type="button" variant="outline" onClick={() => { setEditing(false); window.setTimeout(() => editButton.current?.focus(), 0); }}>Cancel</Button></div>
        </form>) : null}
      {note ? <div ref={noteBox} tabIndex={-1} className="mt-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Notice tone={stale ? "warn" : "ok"}><span data-tax-saved data-tax-stale={stale || undefined}>{note}</span></Notice></div> : null}
    </section>
  );
}
