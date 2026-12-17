// BULK-MINOR-L (bulk Minor lane L, runtime and engine, 17 Dec): the rules behind the web half of the lane's Minor fixes,
// kept here without React so `tests/check_bulk_minor_l.ts` reads each one without a server. Each export names its row.

// ---- QA-243
/** QA-243: an address's country as a person reads it, the same in the Agent view and the employer drawer (whose rule
 *  this was): a value stored in lower case ("canada", a Sample employer case's) starts with a capital ("Canada"); a value
 *  that already starts with one ("Netherlands, The", "USA") is kept as written. */
export function countryWords(v: unknown): string {
  if (typeof v !== "string") return "";
  const t = v.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---- QA-429
/** What `GET /runtime/cases/:id/filing-record` answers per filing: each applicant's own `person.uci` answer (read, never
 *  copied: api/src/filing-record.ts). Only the parts this rule reads. */
export type FilingRecordRead = { filings?: { applicants?: { subject: string; uci: string | null }[] }[] };
/** QA-429 (BIC-01, asked once): Record the submission's "UCI per person" starts from each applying person's own UCI
 *  answer, still editable; a box the officer typed in (cleared included) keeps what they typed. A person with no answer
 *  starts empty. Returns the value each person's box shows. */
export function uciBoxes(people: { subject: string }[], record: FilingRecordRead | undefined, typed: Record<string, string>): Record<string, string> {
  const answered = new Map<string, string>();
  for (const f of record?.filings ?? []) for (const a of f.applicants ?? []) if (typeof a.uci === "string" && a.uci.trim() && !answered.has(a.subject)) answered.set(a.subject, a.uci.trim());
  return Object.fromEntries(people.map((p) => [p.subject, p.subject in typed ? typed[p.subject] : answered.get(p.subject) ?? ""]));
}
