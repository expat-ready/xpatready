// PF-22s part 4 (R1.95; concept screens/PF-22s/concept-draft.md §4-§6, approved by Lead 14 on #3862, 4 Dec): the shapes Settings ›
// Custom fields and the record panel read from PF-22a's routes (api/src/platform/custom-fields), parsed at the edge, and their
// pure helpers. The value check and the type list are the port's own (ports/custom-fields.ts, which imports only zod), so the
// screen says exactly what the server would; the server stays the last word. No imports from the app, so a test reads it in Node.
import { z } from "zod";
import { CHOICE_TYPES, choicesIssue, CUSTOM_FIELD_LIMIT, CUSTOM_FIELD_MANAGE, CUSTOM_FIELD_TYPES, LIMITS, readValue, sameForm, trimText, type CustomFieldType } from "../../../../../ports/custom-fields.ts";

export { CHOICE_TYPES, choicesIssue, CUSTOM_FIELD_LIMIT, CUSTOM_FIELD_TYPES, LIMITS, readValue, sameForm, trimText, type CustomFieldType };
/** Who may add, edit, order and archive a firm's fields (Owner and Admin; Sample, PF-22a question 8). */
export const MANAGE_KEY = CUSTOM_FIELD_MANAGE;

const Type = z.enum(CUSTOM_FIELD_TYPES);
export const FieldDef = z.object({ id: z.string(), key: z.string(), label: z.string(), type: Type, required: z.boolean(), options: z.array(z.string()), helpText: z.string().nullable(),
  position: z.number(), archivedAt: z.string().nullable(), version: z.string(), valueCount: z.number().nullable(), optionUse: z.record(z.string(), z.number()).nullable() });
export type FieldDef = z.infer<typeof FieldDef>;
export const FieldList = z.object({ kind: z.string(), fields: z.array(FieldDef), limit: z.number(), activeCount: z.number() });
export type FieldList = z.infer<typeof FieldList>;
export const Value = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);
export type Value = z.infer<typeof Value>;
export const RecordField = z.object({ id: z.string(), key: z.string(), label: z.string(), type: Type, required: z.boolean(), options: z.array(z.string()), helpText: z.string().nullable() });
export type RecordField = z.infer<typeof RecordField>;
export const RecordValues = z.object({ kind: z.string(), id: z.string(), canEdit: z.boolean(), version: z.string(), fields: z.array(RecordField), values: z.record(z.string(), Value), missing: z.array(z.string()) });
export type RecordValues = z.infer<typeof RecordValues>;

/** The record kinds Settings offers, in the order of the chips (the front office registers these three). */
export const KINDS = [
  { kind: "fo_prospect", label: "Prospects", one: "prospect", many: "prospects" },
  { kind: "fo_person", label: "People", one: "person", many: "people" },
  { kind: "fo_company", label: "Companies", one: "company", many: "companies" },
] as const;
export type Kind = (typeof KINDS)[number];
export const kindOf = (k: string | null | undefined): Kind => KINDS.find((x) => x.kind === k) ?? KINDS[0];
/** "1 prospect", "14 prospects". */
export const count = (k: Kind, n: number) => `${n} ${n === 1 ? k.one : k.many}`;

/** Each type's plain name and one line (concept §4b: Airtable's picker; the database's ten, Sample). */
export const TYPE_WORDS: Record<CustomFieldType, { name: string; line: string }> = {
  TEXT: { name: "Short text", line: "One line, up to 500 characters." },
  LONG_TEXT: { name: "Long text", line: "Several lines, for notes." },
  NUMBER: { name: "Number", line: "A number, such as an amount or a count." },
  DATE: { name: "Date", line: "A day in the calendar." },
  SELECT: { name: "Choose one", line: "One of the choices you list." },
  MULTI_SELECT: { name: "Choose several", line: "Any of the choices you list." },
  CHECKBOX: { name: "Yes / no", line: "A yes or no answer." },
  EMAIL: { name: "Email", line: "An email address, checked as it is typed." },
  PHONE: { name: "Phone", line: "A phone number with its area code." },
  URL: { name: "Web address", line: "A website, such as example.com." },
};

/** What a person types into a field's control, kept as text (or a list, or yes/no) until it is saved. */
export type Draft = string | string[];
/** The stored value as the control holds it. */
export function toDraft(type: CustomFieldType, v: Value | undefined): Draft {
  if (v === undefined) return type === "MULTI_SELECT" ? [] : "";
  if (type === "MULTI_SELECT") return Array.isArray(v) ? v : [];
  if (type === "CHECKBOX") return v === true ? "yes" : v === false ? "no" : "";
  if (typeof v === "number") return v.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 100 });   // never "1e-7", which the number check refuses (break M1)
  return Array.isArray(v) ? v.join(", ") : String(v);
}
/** The control's text as the route takes it (null clears the value). */
export function fromDraft(type: CustomFieldType, d: Draft): unknown {
  if (type === "MULTI_SELECT") return Array.isArray(d) && d.length ? d : null;
  const s = Array.isArray(d) ? d.join(", ") : d;
  if (type === "CHECKBOX") return s === "yes" ? true : s === "no" ? false : null;
  return s.trim() === "" ? null : s;
}
/** The words under a field when its value is wrong, or null (the port's own check, so the screen and the server agree). */
export function draftIssue(f: Pick<RecordField, "type" | "options" | "label">, d: Draft): string | null {
  const r = readValue({ type: f.type, options: f.options, label: f.label }, fromDraft(f.type, d));
  return "issue" in r ? r.issue : null;
}
/** The value a draft would be stored as (the port's own reading: "2500.50" is 2500.5, a web address gains https://), so an
 *  untouched field never counts as changed; undefined when the draft is wrong. */
export function draftValue(f: Pick<RecordField, "type" | "options" | "label">, d: Draft): Value | null | undefined {
  const r = readValue({ type: f.type, options: f.options, label: f.label }, fromDraft(f.type, d));
  return "issue" in r ? undefined : r.value;
}
export const blankDraft = (d: Draft) => (Array.isArray(d) ? d.length === 0 : d.trim() === "");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A value as the record shows it: "15 Dec 2026", "Yes", "Maple Law, Northgate Legal", "2,500.5". */
export function valueText(type: CustomFieldType, v: Value): string {
  if (Array.isArray(v)) return v.join(", ");
  if (type === "CHECKBOX" || typeof v === "boolean") return v ? "Yes" : "No";
  if (type === "NUMBER" && typeof v === "number") return v.toLocaleString("en-CA", { maximumFractionDigits: 100 });
  if (type === "DATE" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; }
  return String(v);
}

/** The line after a save (Lead 14 on #3862): "Saved." or "Saved. 1 required field is still empty." */
export const savedLine = (missing: number) => (missing ? `Saved. ${missing} required ${missing === 1 ? "field is" : "fields are"} still empty.` : "Saved.");
export const REQUIRED_MARK = "Required, not filled in";
export const REFUSED = "Only an Owner or Admin can manage the firm's custom fields.";
export const STALE_VALUES = "Someone changed these fields after you opened them. What they saved is shown under each field it changed; your own changes are kept. Save again to keep yours.";
export const STALE_FIELD = "Someone changed this field after you opened it. Their version is shown now; make your change again.";
/** The Settings empty state (concept §5). */
export const emptyLine = (k: Kind) => `No custom fields for ${k.many} yet. Add one to record something your firm tracks, such as a referral partner. It shows on every ${k.one} and in the filters.`;
export const limitLine = (k: Kind, limit: number) => `Your firm has ${limit} ${k.one} fields, the most allowed. Archive one to add another.`;
export const typeLockedLine = (k: Kind, n: number) => `The type cannot change: ${count(k, n)} ${n === 1 ? "has" : "have"} a value. To use another type, archive this field and add a new one.`;
export const archiveBody = (k: Kind, n: number) => `${count(k, n)} ${n === 1 ? "has" : "have"} a value in this field. The values are kept but hidden from ${k.many} and filters. You can un-archive it at any time.`;

/** The field editor's form, and its check before it is sent (the same words the server answers). */
export type FieldForm = { label: string; type: CustomFieldType; required: boolean; options: string[]; helpText: string };
export const blankForm: FieldForm = { label: "", type: "TEXT", required: false, options: [], helpText: "" };
export const formOf = (f: FieldDef): FieldForm => ({ label: f.label, type: f.type, required: f.required, options: [...f.options], helpText: f.helpText ?? "" });
/** The choices to send: an empty box is dropped (a new choice type starts with one). */
export const choicesOf = (f: FieldForm) => (CHOICE_TYPES.includes(f.type) ? f.options.map(trimText).filter((c) => c !== "") : []);
export function formIssues(f: FieldForm, others: readonly Pick<FieldDef, "id" | "label" | "archivedAt">[], selfId: string | null): { label?: string; options?: string } {
  const out: { label?: string; options?: string } = {};
  const t = trimText(f.label);
  if (!t) out.label = "Give the field a name.";
  else if ([...t].length > LIMITS.label) out.label = `1 to ${LIMITS.label} characters.`;
  else if (others.some((o) => o.id !== selfId && !o.archivedAt && sameForm(o.label) === sameForm(t))) out.label = `“${t}” is already a field here. Choose another name.`;
  const choices = choicesOf(f);
  const issue = choicesIssue(f.type, choices);
  if (issue) out.options = issue;
  return out;
}
