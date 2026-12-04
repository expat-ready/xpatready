// PF-22s part 4 (concept §4 "Record panel": every field by type; §5 copy): one custom field's control, as staff fill it on a
// record and as Settings previews it. Text types take messy typing (the check says what to fix as the person leaves the field,
// never on each key); a choose-one is a list, a choose-several a set of boxes, yes / no a list with "Not set". Required fields
// say so in the label; the help text sits under the field.
import * as React from "react";
import { Field, Input, Select, Textarea } from "@/components/ui/controls";
import { type Draft, type RecordField } from "./contract";

export function FieldInput({ field, value, onChange, onLeave, error, note, idBase }: { field: Pick<RecordField, "key" | "label" | "type" | "required" | "options" | "helpText">; value: Draft;
  onChange: (d: Draft) => void; /** Called as the person leaves the field (the check runs then). */ onLeave?: () => void; error?: string | null;
  /** A line under the field besides its help, e.g. the value someone else saved meanwhile. */ note?: React.ReactNode; idBase: string }) {
  const label = `${field.label}${field.required ? " (required)" : ""}`;
  const hint = [field.helpText, note].filter(Boolean).length ? <>{field.helpText}{field.helpText && note ? " " : null}{note}</> : undefined;
  const text = Array.isArray(value) ? value.join(", ") : value;
  if (field.type === "MULTI_SELECT") {
    const picked = new Set(Array.isArray(value) ? value : []);
    return (
      <fieldset className="flex flex-col gap-1.5" aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${idBase}-note` : undefined} data-cf-input={field.key}>
        <legend className="mb-1 text-xs font-medium text-text">{label}</legend>
        {field.options.map((o) => <label key={o} className="flex items-center gap-2 text-sm [overflow-wrap:anywhere]">
          <input type="checkbox" checked={picked.has(o)} onBlur={onLeave} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(o); else n.delete(o); onChange(field.options.filter((x) => n.has(x))); }} /> {o}</label>)}
        {error ? <p id={`${idBase}-note`} role="alert" className="text-xs text-text-danger">{error}</p> : hint ? <p id={`${idBase}-note`} className="text-xs text-text-muted">{hint}</p> : null}
      </fieldset>
    );
  }
  const control = field.type === "LONG_TEXT" ? <Textarea rows={4} value={text} onChange={(e) => onChange(e.target.value)} onBlur={onLeave} data-cf-input={field.key} />
    : field.type === "SELECT" ? <Select value={text} onChange={(e) => onChange(e.target.value)} onBlur={onLeave} data-cf-input={field.key}><option value="">Not chosen</option>{field.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
    : field.type === "CHECKBOX" ? <Select value={text} onChange={(e) => onChange(e.target.value)} onBlur={onLeave} data-cf-input={field.key}><option value="">Not set</option><option value="yes">Yes</option><option value="no">No</option></Select>
    : <Input value={text} onChange={(e) => onChange(e.target.value)} onBlur={onLeave} data-cf-input={field.key}
        type={field.type === "DATE" ? "date" : "text"} inputMode={field.type === "NUMBER" ? "decimal" : field.type === "PHONE" ? "tel" : field.type === "EMAIL" ? "email" : field.type === "URL" ? "url" : undefined}
        autoComplete="off" placeholder={field.type === "URL" ? "example.com" : undefined} />;
  return <Field label={label} error={error ?? null} hint={hint}>{control}</Field>;
}
