// PF-22s part 4 (concept §4 "Settings → Custom fields": Add and Edit in a 560 px right panel with a live preview; §5 copy; BR-2,
// BR-3, BR-4): add or change one field. Name, type (plain names, one line each), choices for "Choose one" and "Choose several"
// (one box per choice; a choice in use cannot be removed and says on how many records), required, help text, and a preview
// of the field as staff will fill it. The type is locked once a record has a value, with the way out. Checked here with the
// server's own words before sending; the server decides. A change on an old version (409 STALE_VERSION) loads the field as it
// is now and says so; Archive is offered from here for a field that exists.
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Select, Textarea } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "../session";
import { blankForm, CHOICE_TYPES, choicesOf, count, CUSTOM_FIELD_TYPES, FieldDef, FieldList, formIssues, formOf, LIMITS, STALE_FIELD, trimText, TYPE_WORDS, typeLockedLine, type Draft, type FieldForm, type Kind } from "./contract";
import { FieldInput } from "./field-input";
import { sureOr, onceSure } from "@/components/ui/confirm-dialog";   // IR-15: the app's own confirm, not window.confirm

type Errors = { label?: string; options?: string };

export function FieldPanel({ open, onClose, field, kind, fields, returnFocus, onArchive }: { open: boolean; onClose: () => void; /** null: a new field. */ field: FieldDef | null; kind: Kind;
  fields: readonly FieldDef[]; returnFocus: () => HTMLElement | null; onArchive: (f: FieldDef) => void }) {
  const qc = useQueryClient(), toast = useToast();
  // A new opening is a new panel (its key, set by the page), so its state starts from the field as listed then.
  const [current, setCurrent] = React.useState<FieldDef | null>(field);
  const [form, setForm] = React.useState<FieldForm>(() => (field ? formOf(field) : blankForm)), [start, setStart] = React.useState<FieldForm>(() => (field ? formOf(field) : blankForm));
  const [errors, setErrors] = React.useState<Errors>({}), [problem, setProblem] = React.useState<string | null>(null), [stale, setStale] = React.useState(false), [busy, setBusy] = React.useState(false);
  // Each choice box's saved label (null for a box added here), so a choice in use stays locked by what it was, never by what
  // is typed into a new box (break round 2, r2-2) nor by its place (review round 1).
  const [origin, setOrigin] = React.useState<(string | null)[]>(() => (field ? [...field.options] : []));
  const [preview, setPreview] = React.useState<Draft>(() => (field?.type === "MULTI_SELECT" ? [] : ""));
  const sending = React.useRef(false);
  const set = (p: Partial<FieldForm>) => { if (p.type) setPreview(p.type === "MULTI_SELECT" ? [] : ""); setForm((x) => {
    const n = { ...x, ...p };
    if (p.type && CHOICE_TYPES.includes(p.type) && !n.options.length) n.options = [""];   // a choice type starts with one box
    return n;
  }); };
  const used = current?.valueCount ?? 0, locked = !!current && used > 0;
  const choices = CHOICE_TYPES.includes(form.type);
  const dirty = JSON.stringify(form) !== JSON.stringify(start);
  const focusError = () => requestAnimationFrame(() => { const box = document.getElementById("cf-field-form"); (box?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? box?.querySelector<HTMLElement>("[data-cf-field-problem-box]"))?.focus(); });
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sending.current) return;
    const issues = formIssues(form, fields, current?.id ?? null);
    setErrors(issues); setProblem(null);
    if (issues.label || issues.options) { setProblem("Please check the highlighted details."); focusError(); return; }
    const options = choicesOf(form);
    sending.current = true; setBusy(true);
    try {
      if (!current) {
        await staffApi("/platform/custom-fields", { method: "POST", json: { kind: kind.kind, label: form.label, type: form.type, required: form.required, ...(choices ? { options } : {}), helpText: form.helpText.trim() ? form.helpText : null } });
        toast.push({ tone: "ok", text: `${trimText(form.label)} added to ${kind.many}.` });
      } else {
        const body = { ...(form.label !== start.label ? { label: form.label } : {}), ...(form.type !== start.type ? { type: form.type } : {}), ...(form.required !== start.required ? { required: form.required } : {}),
          ...(choices && JSON.stringify(form.options) !== JSON.stringify(start.options) || form.type !== start.type ? { options } : {}), ...(form.helpText !== start.helpText ? { helpText: form.helpText.trim() ? form.helpText : null } : {}) };
        if (!Object.keys(body).length) { onClose(); return; }
        FieldDef.parse(await staffApi(`/platform/custom-fields/${current.id}`, { method: "PATCH", json: { ...body, version: current.version } }));
        toast.push({ tone: "ok", text: `${trimText(form.label)} saved.` });
      }
      await qc.invalidateQueries({ queryKey: ["pf", "custom-fields"] });
      onClose();
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409 && x.problem.code === "STALE_VERSION" && current) {
        const now = await staffApi(`/platform/custom-fields?kind=${kind.kind}&archived=1`).then((r) => FieldList.parse(r).fields.find((f) => f.id === current.id) ?? null).catch(() => null);
        if (now) { const f = formOf(now); setCurrent(now); setForm(f); setStart(f); setOrigin([...now.options]); setStale(true); }
        else setProblem(x.message);
        await qc.invalidateQueries({ queryKey: ["pf", "custom-fields"] });
      } else if (x instanceof StaffApiError) {
        const f = x.problem.fields ?? {};
        setErrors({ label: f.label ?? (x.problem.code === "DUPLICATE_KEY" ? x.message : undefined), options: f.options ?? (x.problem.code === "OPTION_IN_USE" ? x.message : undefined) });
        setProblem(x.message);
      } else setProblem("Not saved. Please try again.");
      focusError();
    } finally { sending.current = false; setBusy(false); }
  };
  const ask = () => sureOr(!dirty, "Discard your changes to this field?");
  const shown = { key: "preview", label: trimText(form.label) || "Your field", type: form.type, required: form.required, options: form.options.map(trimText).filter(Boolean), helpText: form.helpText.trim() || null };
  return (
    <Panel open={open} onOpenChange={(o) => { if (!o) onClose(); }} returnFocus={returnFocus} confirmClose={ask}
      title={current ? `Edit field: ${current.label}` : `Add a field to ${kind.many}`} description={current ? "Changes apply when you press Save." : `It shows on every ${kind.one} and in the filters.`}
      footer={<><Button variant="ghost" onClick={() => onceSure(ask(), onClose)} data-cf-field-close>Close</Button>
        <span className="flex gap-2">{current && !current.archivedAt ? <Button variant="outline" onClick={() => onceSure(ask(), () => onArchive(current))} data-cf-archive>Archive this field</Button> : null}
          <Button type="submit" form="cf-field-form" busy={busy} data-cf-field-save>{current ? "Save" : "Add field"}</Button></span></>}>
      <form id="cf-field-form" className="flex flex-col gap-4" onSubmit={(e) => void save(e)} noValidate>
        {stale ? <Notice tone="warn" title="Changed by someone else"><span data-cf-field-stale>{STALE_FIELD}</span></Notice> : null}
        {problem ? <div tabIndex={-1} data-cf-field-problem-box className="rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Notice tone="danger" title="Not saved"><span data-cf-field-problem>{problem}</span></Notice></div> : null}
        <Field label="Label" error={errors.label ?? null} hint={`What staff see by the field, up to ${LIMITS.label} characters.`}>
          <Input value={form.label} maxLength={LIMITS.label + 20} onChange={(e) => { set({ label: e.target.value }); if (errors.label) setErrors((x) => ({ ...x, label: undefined })); }}
            onBlur={() => setErrors((x) => ({ ...x, label: formIssues(form, fields, current?.id ?? null).label }))} data-cf-label />
        </Field>
        <Field label="Type" hint={locked ? <span data-cf-type-locked>{typeLockedLine(kind, used)}</span> : TYPE_WORDS[form.type].line}>
          <Select value={form.type} disabled={locked} onChange={(e) => set({ type: e.target.value as FieldForm["type"] })} data-cf-type>
            {CUSTOM_FIELD_TYPES.map((t) => <option key={t} value={t}>{TYPE_WORDS[t].name}</option>)}
          </Select>
        </Field>
        {choices ? (
          <fieldset className="flex flex-col gap-2" aria-describedby="cf-choices-note" data-cf-choices>
            <legend className="mb-1 text-xs font-medium text-text">Choices</legend>
            {form.options.map((o, i) => {
              const was = origin[i] ?? null, inUse = was !== null && was === o ? current?.optionUse?.[was] ?? 0 : 0;
              return (
                <div key={i} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Input aria-label={`Choice ${i + 1}`} value={o} maxLength={LIMITS.choice + 20} disabled={inUse > 0} onChange={(e) => set({ options: form.options.map((x, j) => (j === i ? e.target.value : x)) })} data-cf-choice={i + 1} />
                    <Button type="button" variant="ghost" size="sm" disabled={inUse > 0 || form.options.length === 1} aria-label={`Remove choice ${i + 1}${o ? `: ${o}` : ""}`} onClick={() => { set({ options: form.options.filter((_, j) => j !== i) }); setOrigin((x) => x.filter((_, j) => j !== i)); }}>Remove</Button>
                  </div>
                  {inUse > 0 ? <p className="text-xs text-text-muted" data-cf-choice-in-use>Used on {count(kind, inUse)}, so it cannot be removed.</p> : null}
                </div>
              );
            })}
            <Button type="button" variant="outline" size="sm" className="self-start" disabled={form.options.length >= LIMITS.choices} onClick={() => { set({ options: [...form.options, ""] }); setOrigin((x) => [...x.slice(0, form.options.length), null]); }} data-cf-add-choice>+ Add a choice</Button>
            <p id="cf-choices-note" role={errors.options ? "alert" : undefined} className={errors.options ? "text-xs text-text-danger" : "text-xs text-text-muted"} data-cf-choices-error={errors.options ? "" : undefined}>{errors.options ?? "Staff pick from these. A choice in use stays."}</p>
          </fieldset>
        ) : null}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.required} onChange={(e) => set({ required: e.target.checked })} data-cf-required /> Required</label>
        <p className="-mt-3 text-xs text-text-muted">A required field left empty is marked on the record; nothing else waits for it.</p>
        <Field label="Help text (optional)" hint="Shown under the field."><Textarea rows={2} maxLength={LIMITS.helpText} value={form.helpText} onChange={(e) => set({ helpText: e.target.value })} data-cf-help /></Field>
        <section aria-label="Preview" className="rounded-xl border border-dashed border-border p-4" data-cf-preview>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Preview: as staff will see it</h3>
          <FieldInput idBase="cf-preview" field={shown} value={preview} onChange={setPreview} />
        </section>
      </form>
    </Panel>
  );
}
