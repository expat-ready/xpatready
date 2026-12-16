// PF-22s part 4 (R1.95; concept §4 "Record panel", approved by Lead 14 on #3862, 4 Dec): the shared custom-fields section a
// record page embeds (FO-4's prospect and lead pages; later the case side) with one line. It reads each record's active fields
// and values (GET /api/platform/custom-fields/values/:kind/:id) and lists them as label and value; "Edit fields" opens a right
// panel with every field by its type. A wrong value is said at the field as the person leaves it, and again on Save with a
// summary at the top (nothing is sent). A required field left blank never blocks (Lead 14: EXPERIENCE §2.9 "warn, don't
// block"): Save saves what is valid, the field stays marked "Required, not filled in" and the line says "Saved. 1 required field
// is still empty." A save on an old version (409 STALE_VERSION) reads the record again, shows each value someone else saved
// under the person's own, and a second Save keeps theirs. The section draws nothing when no record has a field; a person who may
// not change the record sees no Edit (the server's canEdit), and one who may not see it gets the record's own 404 page.
import * as React from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { Button, Notice, Panel, Pill } from "@/components/ui/controls";
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { blankDraft, draftIssue, draftValue, fromDraft, REQUIRED_MARK, RecordValues, savedLine, STALE_VALUES, toDraft, valueText, type Draft, type RecordField, type Value } from "./contract";
import { FieldInput } from "./field-input";
import { sureOr, whenSure } from "@/components/ui/confirm-dialog";   // IR-15: the app's own confirm, not window.confirm

/** One record whose fields the section shows: its kind as registered (fo_prospect, fo_person, fo_company), its id, a heading. */
export type CustomFieldRecord = { kind: string; id: string; title: string };
const path = (r: CustomFieldRecord) => `/platform/custom-fields/values/${encodeURIComponent(r.kind)}/${encodeURIComponent(r.id)}`;
const queryKey = (r: CustomFieldRecord, token: string | null) => ["pf", "custom-fields", "values", r.kind, r.id, token];
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function CustomFieldsSection({ records }: { records: CustomFieldRecord[] }) {
  const token = useStaffToken();
  const reads = useQueries({ queries: records.map((r) => ({ queryKey: queryKey(r, token), enabled: !!token, retry: false, queryFn: async () => RecordValues.parse(await staffApi(path(r))) })) });
  const shown = records.map((r, i) => ({ r, q: reads[i] })).filter(({ q }) => q.isError || (q.data?.fields.length ?? 0) > 0);
  // While a record is still loading the section says so (EXPERIENCE §4; Copilot on #4876); once all have loaded, no fields means no section.
  if (!shown.length) return token && reads.some((q) => q.isPending) ? (
    <section aria-labelledby="cf-section-h" className="rounded-xl border border-border bg-surface-raised p-4" data-cf-section-loading>
      <h2 id="cf-section-h" className="text-sm font-semibold">Custom fields</h2>
      <p role="status" className="mt-2 text-sm text-text-muted">Loading the custom fields…</p>
    </section>
  ) : null;
  return (
    <section aria-labelledby="cf-section-h" className="rounded-xl border border-border bg-surface-raised p-4" data-cf-section>
      <h2 id="cf-section-h" className="text-sm font-semibold">Custom fields</h2>
      <div className="mt-2 flex flex-col gap-4">
        {shown.map(({ r, q }) => q.isError
          ? <Notice key={r.kind} tone="danger" title={`Could not load the ${r.title.toLowerCase()}`} action={<Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />
          : <RecordGroup key={r.kind} record={r} data={q.data!} single={shown.length === 1} />)}
      </div>
    </section>
  );
}

function RecordGroup({ record, data, single }: { record: CustomFieldRecord; data: RecordValues; single: boolean }) {
  const [open, setOpen] = React.useState(false), [line, setLine] = React.useState<string | null>(null), [opening, setOpening] = React.useState(0);
  const opener = React.useRef<HTMLButtonElement>(null);
  const missing = new Set(data.missing);
  return (
    <div data-cf-group={record.kind}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {single ? <span className="sr-only">{record.title}</span> : <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{record.title}</h3>}
        {data.canEdit ? <Button ref={opener} variant="outline" size="sm" className="ml-auto" onClick={() => { setLine(null); setOpening((n) => n + 1); setOpen(true); }} aria-label={`Edit fields: ${record.title}`} data-cf-edit>Edit fields</Button> : null}
      </div>
      <dl className="mt-1">
        {data.fields.map((f) => {
          const v = data.values[f.key];
          return (
            <div key={f.key} className="grid grid-cols-1 gap-x-2 gap-y-0.5 py-1.5 text-sm sm:grid-cols-[minmax(8rem,14rem)_1fr]" data-cf-row={f.key}>
              <dt className="text-text-muted [overflow-wrap:anywhere]">{f.label}</dt>
              <dd className={`min-w-0 [overflow-wrap:anywhere] ${f.type === "LONG_TEXT" ? "whitespace-pre-wrap" : ""}`} data-cf-value={f.key}>
                {v !== undefined ? valueText(f.type, v) : f.required && missing.has(f.key) ? <Pill tone="warn" className="whitespace-normal"><span data-cf-required-missing>{REQUIRED_MARK}</span></Pill> : <span className="text-text-muted">Not filled in</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <p role="status" className={line ? "mt-1 text-sm text-text-ok" : "sr-only"} data-cf-saved>{line ?? ""}</p>
      <EditPanel key={opening} open={open} onClose={() => setOpen(false)} record={record} data={data} returnFocus={() => opener.current} onSaved={(n) => setLine(savedLine(n))} />
    </div>
  );
}

type Stale = Record<string, string>;
function EditPanel({ open, onClose, record, data, returnFocus, onSaved }: { open: boolean; onClose: () => void; record: CustomFieldRecord; data: RecordValues; returnFocus: () => HTMLElement | null; onSaved: (missing: number) => void }) {
  const qc = useQueryClient(), token = useStaffToken();
  // A new opening is a new panel (its key), so its state starts from the record as read then.
  const draftsOf = (d: RecordValues) => Object.fromEntries(d.fields.map((f) => [f.key, toDraft(f.type, d.values[f.key])]));
  const [base, setBase] = React.useState<RecordValues>(data);
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>(() => draftsOf(data));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [problem, setProblem] = React.useState<string | null>(null), [stale, setStale] = React.useState<Stale | null>(null), [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false);
  const fields = base.fields;
  const changed = (f: RecordField) => { const v = draftValue(f, drafts[f.key] ?? toDraft(f.type, undefined)); return v === undefined || !same(v, base.values[f.key]); };
  const dirty = fields.some(changed);
  const check = (f: RecordField) => setErrors((e) => { const issue = draftIssue(f, drafts[f.key] ?? ""); const n = { ...e }; if (issue) n[f.key] = issue; else delete n[f.key]; return n; });
  const focusError = () => requestAnimationFrame(() => { const box = document.getElementById(`cf-form-${record.kind}`); (box?.querySelector<HTMLElement>('[aria-invalid="true"] input, [aria-invalid="true"]') ?? box?.querySelector<HTMLElement>("[data-cf-problem-box]"))?.focus(); });
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sending.current) return;
    const issues = Object.fromEntries(fields.map((f) => [f.key, draftIssue(f, drafts[f.key] ?? "")]).filter(([, v]) => v)) as Record<string, string>;
    setErrors(issues);
    if (Object.keys(issues).length) { const n = Object.keys(issues).length; setProblem(`${n === 1 ? "One field needs" : `${n} fields need`} a change. Nothing was saved.`); focusError(); return; }
    const values = Object.fromEntries(fields.filter(changed).map((f) => [f.key, fromDraft(f.type, drafts[f.key] ?? "")]));
    // Save with nothing changed still saves (an empty change), so the person hears what is still empty (j_95 W2).
    sending.current = true; setBusy(true); setProblem(null);
    try {
      const saved = RecordValues.parse(await staffApi(path(record), { method: "PUT", json: { values, version: base.version } }));
      qc.setQueryData(queryKey(record, token), saved);
      onSaved(saved.missing.length);
      onClose();
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409) {
        // The staff client keeps a problem's plain fields only, so the record is read again for its current values.
        const now = await staffApi(path(record)).then((r) => RecordValues.parse(r)).catch(() => null);
        if (now) {
          const notes: Stale = {};
          for (const f of now.fields) if (!same(now.values[f.key], base.values[f.key])) notes[f.key] = now.values[f.key] === undefined ? "Now saved: empty." : `Now saved: ${valueText(f.type, now.values[f.key] as Value)}.`;
          // Mine stay where I changed them; every other field takes the value saved meanwhile.
          const mine = new Set(fields.filter(changed).map((f) => f.key));
          setDrafts((d) => ({ ...Object.fromEntries(now.fields.map((f) => [f.key, toDraft(f.type, now.values[f.key])])), ...Object.fromEntries(Object.entries(d).filter(([k]) => mine.has(k) && now.fields.some((f) => f.key === k))) }));
          // A field I changed that is no longer on the record was archived meanwhile: said, never dropped silently (break r2-6).
          const lost = fields.filter((f) => mine.has(f.key) && !now.fields.some((g) => g.key === f.key)).map((f) => f.label);
          setBase(now); setStale(notes);
          setProblem(lost.length ? `${lost.join(", ")} ${lost.length === 1 ? "was" : "were"} archived meanwhile, so your change there is not on this record any more.` : x.problem.code === "STALE_VERSION" ? null : x.message);
          qc.setQueryData(queryKey(record, token), now);
        } else setProblem(x.message);
      } else if (x instanceof StaffApiError) {
        // A field archived meanwhile (break m1): read the record again, so the field leaves the panel and what is left can save.
        const gone = x.status === 422 ? Object.keys(x.problem.fields ?? {}).filter((k) => fields.some((f) => f.key === k)) : [];
        const now = gone.length ? await staffApi(path(record)).then((r) => RecordValues.parse(r)).catch(() => null) : null;
        const left = now ? gone.filter((k) => !now.fields.some((f) => f.key === k)) : [];
        if (now && left.length) {
          const mine = new Set(fields.filter(changed).map((f) => f.key));
          setDrafts((d) => ({ ...Object.fromEntries(now.fields.map((f) => [f.key, toDraft(f.type, now.values[f.key])])), ...Object.fromEntries(Object.entries(d).filter(([k]) => mine.has(k) && now.fields.some((f) => f.key === k))) }));
          // The server's words stay on the fields still there (break r2-5: a choice removed meanwhile).
          setBase(now); setErrors(Object.fromEntries(Object.entries(x.problem.fields ?? {}).filter(([k]) => now.fields.some((f) => f.key === k)))); qc.setQueryData(queryKey(record, token), now);
          setProblem(`${left.length === 1 ? "A field was" : `${left.length} fields were`} archived while you edited, so ${left.length === 1 ? "it is" : "they are"} no longer on this record. Your other changes are kept: save again.`);
        } else { setErrors(x.problem.fields ?? {}); setProblem(x.message); }
      }
      else setProblem("Not saved. Please try again.");
      focusError();
    } finally { sending.current = false; setBusy(false); }
  };
  const close = () => whenSure(!dirty, "Discard your changes to these fields?", onClose);
  return (
    <Panel open={open} onOpenChange={(o) => { if (!o) onClose(); }} returnFocus={returnFocus} confirmClose={() => sureOr(!dirty, "Discard your changes to these fields?")}
      title={`Edit fields: ${record.title}`} description="Changes apply when you press Save. A required field left empty is saved as empty and stays marked."
      footer={<><Button variant="ghost" onClick={close} data-cf-close>Close</Button><Button type="submit" form={`cf-form-${record.kind}`} busy={busy} data-cf-save>Save fields</Button></>}>
      <form id={`cf-form-${record.kind}`} className="flex flex-col gap-4" onSubmit={(e) => void save(e)} noValidate>
        {stale ? <Notice tone="warn" title="Changed by someone else"><span data-cf-stale>{STALE_VALUES}</span></Notice> : null}
        {problem ? <div tabIndex={-1} data-cf-problem-box className="rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Notice tone="danger" title="Not saved"><span data-cf-problem>{problem}</span></Notice></div> : null}
        {fields.map((f) => {
          const d = drafts[f.key] ?? toDraft(f.type, undefined);
          const note = stale?.[f.key] ? <span data-cf-now={f.key}>{stale[f.key]}</span> : f.required && blankDraft(d) ? <span data-cf-required-note>{REQUIRED_MARK}.</span> : null;
          return <FieldInput key={f.key} idBase={`cf-${record.kind}-${f.key}`} field={f} value={d} error={errors[f.key] ?? null} note={note}
            onChange={(v) => { setDrafts((x) => ({ ...x, [f.key]: v })); if (errors[f.key]) setErrors((e) => { const n = { ...e }; delete n[f.key]; return n; }); }} onLeave={() => check(f)} />;
        })}
      </form>
    </Panel>
  );
}
