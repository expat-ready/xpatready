// PF-22s part 5 (R1.95; concept #3862 as Lead 14 approved it 4 Dec; AG-2-23 rules 5, 6, 9, failure states, edge cases):
// the web side of PF-22v's saved views (`/api/platform/saved-views`) and of the lists' custom-field filter (`cf.<key>=`).
// A view's filter is the list's own query words, so the address is the filter: these helpers read it from the address,
// compare it with a view, write a view into the address (`?saved=<id>` names the view applied), and keep the custom-field
// parts a list may send (a part naming no active field, or a value that does not fit it, is held back and named:
// concept frame L). Nothing here decides who may see what: the server applies the viewer's visibility (BR-13).
import { z } from "zod";

/** One saved view as GET /api/platform/saved-views answers it (api/src/platform/saved-views/service.ts `show`). */
const Who = z.object({ id: z.string(), name: z.string(), active: z.boolean() });
const Words = z.union([z.string(), z.array(z.string())]);
export const SavedView = z.object({
  id: z.string(), list: z.string(), name: z.string(), filter: z.record(z.string(), z.unknown()), applies: z.record(z.string(), Words),
  dropped: z.array(z.object({ part: z.string(), label: z.string() })), droppedLine: z.string().nullable(), empty: z.boolean(),
  shared: z.boolean(), owner: Who.nullable(), createdBy: Who, canChange: z.boolean(), version: z.string(),
});
export type SavedView = z.infer<typeof SavedView>;
export const SavedViews = z.object({ list: z.string(), canShare: z.boolean(), personal: z.array(SavedView), shared: z.array(SavedView) });
export type SavedViews = z.infer<typeof SavedViews>;
/** A list's custom field as GET /api/platform/custom-fields answers it (the active ones). */
export const CustomField = z.object({ key: z.string(), label: z.string(), type: z.string(), options: z.array(z.string()).default([]), archived: z.boolean().optional() });
export type CustomField = z.infer<typeof CustomField>;
export const CustomFields = z.object({ fields: z.array(CustomField) });
export type Filter = Record<string, string | string[]>;

/** The address word naming the view applied. */
export const SAVED = "saved";
/** The address word set when the Board opened a view in the List (frame M). */
export const OPENED = "opened";
export const CF = /^cf\.[a-z][a-z0-9_]{0,39}$/;
/** The words of the custom-field filter by type (PF-22v filter.ts): any of, contains, between, yes or no. */
export const CHOICE = new Set(["SELECT", "MULTI_SELECT"]), RANGE = new Set(["NUMBER", "DATE"]);

const asList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v === undefined || v === null || v === "" ? [] : [String(v)]);
/** The filter in the address: the list's own words (`keys`) and every cf.* word, each value as given. */
export function filterOf(params: URLSearchParams, keys: readonly string[]): Filter {
  const f: Filter = {};
  const words = [...keys, ...[...new Set(params.keys())].filter((k) => CF.test(k))];
  for (const k of words) { const v = params.getAll(k).filter((x) => x !== ""); if (v.length) f[k] = v.length === 1 ? v[0] : v; }
  return f;
}
/** Two filters say the same (order of repeated values and of words ignored). */
export function sameFilter(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const norm = (f: Record<string, unknown>) => JSON.stringify(Object.keys(f).filter((k) => asList(f[k]).length).sort().map((k) => [k, asList(f[k]).sort()]));
  return norm(a) === norm(b);
}
/** The address for a view: `base` (the screen's own words, e.g. the Pipeline's `view=list`), the filter, and the view. */
export function addressOf(filter: Record<string, unknown>, base: Record<string, string> = {}, saved?: string): URLSearchParams {
  const p = new URLSearchParams(base);
  for (const [k, v] of Object.entries(filter)) for (const x of asList(v)) p.append(k, x);
  if (saved) p.set(SAVED, saved);
  return p;
}
/** A page that builds its address afresh (Leads' chips) keeps the view applied and the custom-field parts. */
export function keepViewWords(from: URLSearchParams, to: URLSearchParams): URLSearchParams {
  for (const [k, v] of from) if (k === SAVED || CF.test(k)) to.append(k, v);
  return to;
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar day the database keeps: year 1 or later (studio ports/custom-fields.ts readValue; Copilot r4795955526). */
export const realDay = (s: string) => DAY.test(s) && s >= "0001-01-01" && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
// The blanks the database trims, as studio ports/custom-fields.ts `trimText` reads them (JS trim keeps U+0085 and U+200B),
// so a value of only such blanks is refused here, not 422 at the list (Copilot r4795955548).
const BLANK = "\\s\\u0085\\u00a0\\u1680\\u2000-\\u200b\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff";
const EDGES = new RegExp(`^[${BLANK}]+|[${BLANK}]+$`, "g");
export const trimText = (s: string) => s.normalize("NFC").replace(EDGES, "");
/** Text the database can store: no NUL and no lone surrogate (ports/custom-fields.ts `storable`). */
export const storable = (s: string) => !s.includes("\u0000") && !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
const NUM = /^-?[0-9]+(\.[0-9]+)?$/;
/** A range's two ends as the server splits them (filter.ts rangeOf): the first ".." splits, each end trimmed. */
const rangeOf = (v: string) => { const i = v.indexOf(".."); return i >= 0 ? [v.slice(0, i).trim(), v.slice(i + 2).trim()] : [v.trim(), v.trim()]; };
/** Why a cf value cannot be used with this field, or null: the server's own rules (api/src/platform/custom-fields/
 *  filter.ts `condition`, ports/custom-fields.ts `readValue`), said before the list is asked, so the list does not 422 on them
 *  (break r1 M2). */
export function cfProblem(field: CustomField | undefined, values: string[], key: string): string | null {
  if (!field) return `The field “${key}” is not one of your firm's fields for this list, or it was archived.`;
  // The list's request check first (filter.ts cfText, cfValue; fresh review 2, Nit 1), one reason at a time (review r1 Nit).
  if (values.length > 100) return `At most 100 values for “${field.label}”.`;
  if (values.some((v) => v.length > 500)) return `A value for “${field.label}” is too long: at most 500 characters.`;
  if (values.some((v) => !storable(v))) return `A value for “${field.label}” holds characters that cannot be used: use letters, digits and punctuation only.`;
  if (CHOICE.has(field.type)) {
    const picked = values.map(trimText).filter(Boolean), off = picked.find((v) => !field.options.includes(v));
    return !picked.length ? `Choose from the listed choices for “${field.label}”.` : off !== undefined ? `“${off}” is not one of the choices of “${field.label}”.` : null;
  }
  if (field.type === "CHECKBOX") return values.length === 1 && ["true", "yes", "false", "no"].includes(values[0].trim().toLowerCase()) ? null : `“${field.label}” is yes or no, once.`;
  if (RANGE.has(field.type)) {
    if (values.length !== 1) return `One range for “${field.label}”, like 1000..5000.`;
    const ends = rangeOf(values[0]).filter((e) => e !== "");
    if (!ends.length) return `Give at least one end for “${field.label}”.`;
    const okEnd = (e: string) => (field.type === "NUMBER" ? NUM.test(e) && Math.abs(Number(e)) < 1e15 : realDay(e));
    return ends.every(okEnd) ? null : field.type === "NUMBER" ? `“${field.label}” needs numbers (below a million billion).` : `“${field.label}” needs real dates (YYYY-MM-DD).`;
  }
  const text = values.length === 1 ? trimText(values[0]) : "";
  return text && [...text].length <= 200 ? null : `Type 1 to 200 characters, once, to look for in “${field.label}”.`;
}
/** The parts of the address a list screen could not apply as the view says (a chip this person does not have, an owner
 *  not among their choices): their plain words (break r1 M3). */
export const PART_WORDS: Record<string, string> = { view: "which leads", owner: "the owner", stage: "the stage", source: "the source", from: "the from date", to: "the to date" };
/** A cf value in plain words: "Maple Law or Northgate Legal", "1000 to 5000", "from 2026-12-01", "Yes". */
export function cfWords(field: CustomField | undefined, values: string[]): string {
  if (field?.type === "CHECKBOX") return values.map((v) => (["true", "yes"].includes(v.trim().toLowerCase()) ? "Yes" : "No")).join(" or ");   // as the server reads it (Copilot r4795955585)
  if (field && RANGE.has(field.type)) return values.map((v) => { const i = v.indexOf(".."); if (i < 0) return v; const a = v.slice(0, i), b = v.slice(i + 2); return a && b ? `${a} to ${b}` : a ? `from ${a}` : `up to ${b}`; }).join(", ");
  if (field && !CHOICE.has(field.type)) return `contains “${values.join("”, “")}”`;
  return values.join(" or ");
}
/** A new request id for a create (the server's idempotency, STANDARDS §4). */
export const requestId = () => crypto.randomUUID();
