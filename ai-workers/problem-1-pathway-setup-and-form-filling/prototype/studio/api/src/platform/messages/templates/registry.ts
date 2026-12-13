// PF-19c part 1 (thin, carried by PF-19s; R1.46; AG-12-40, -44, -66, -70; SA-05 §3.6.1, Appendix A.1): the template kinds
// a firm can edit, the fill-in fields each record type provides, and ExpatReady's starter wording. Fields are written
// `{{ field }}`, the form PF-19b's send path fills (ports/messages.ts fillFields), so a version published here sends
// unchanged. Only fields of the template's record type are allowed (AG-12-70); anything else in `{{ }}` refuses the
// publish, named (AG-12-66). Starter wording is Sample (P-170: no counsel, no immigration expert has written it).

/** The record types a template is filled from: leads (A.1) and, since SA5-CASE-FIELDS (CR-620), cases, whose values the
 *  case side provides (api/src/case-template-records.ts). Clients are PF-19c part 2's. */
export type RecordType = "lead" | "case";
export const RECORD_TYPES: readonly RecordType[] = ["lead", "case"];
/** SA5-CASE-FIELDS (SA-5-12, -20, -67): how a field's value is written into a message. `text` as given; `date` in words,
 *  in the firm's time zone ("12 December 2026"); `money` with its currency ("CAD 1,234.50"); `list` every item, one per
 *  line. The formatting is templates.ts `formatValue`. */
export type FieldKind = "text" | "date" | "money" | "list";
/** Each field's comment names the SA-05 §3.6.1 dictionary key it stands for (the send path's form allows no dots, so the
 *  key differs; a comment, so B164 never reads a dotted name as a combination). No `kind` is `text`. */
export type TemplateField = { key: string; label: string; sample: string; kind?: FieldKind };
export type TemplateKind = { key: string; name: string; recordType: RecordType; sentTo: string; list: "Automatic" | "Library"; purpose: "Service" | "Marketing"; starter: { subject: string; body: string } };

/** SA-05 §3.6.1's dictionary for a lead, as fields the send path's `{{ name }}` form accepts ([a-z][a-z0-9_]*). Passport
 *  and financial numbers are never offered (SA-5-63). The sample values are the Sample lead of a preview without a record. */
export const FIELDS: Record<RecordType, TemplateField[]> = {
  lead: [
    { key: "lead_first_name", label: "Lead's first name", sample: "Amira" },        // SA-05: lead.firstName
    { key: "lead_full_name", label: "Lead's full name", sample: "Amira Haddad" },   // SA-05: lead.fullName
    { key: "lead_number", label: "Lead number", sample: "L-0042" },                 // SA-05: lead.number
    { key: "owner_name", label: "Assigned staff member", sample: "Jordan Lee" },    // SA-05: lead.ownerName
    { key: "firm_name", label: "Your firm's name", sample: "Maple Immigration" },   // SA-05: firm.name
  ],
  // SA5-CASE-FIELDS: a case's fields. `today` is the send's own day in the firm's zone (SA-5-20); the outstanding
  // documents are every checklist line still asked of the client (requested or sent back), one per line (SA-5-67). The
  // samples are a preview's Sample case (a sample of a list is its items on separate lines).
  case: [
    { key: "client_first_name", label: "Client's first name", sample: "Amira" },            // SA-05: client.firstName
    { key: "client_full_name", label: "Client's full name", sample: "Amira Haddad" },       // SA-05: client.fullName
    { key: "case_number", label: "Case number", sample: "C-2026-00042" },                   // SA-05: case.number
    { key: "today", label: "Today's date", sample: "", kind: "date" },                      // SA-05: currentDate
    { key: "outstanding_documents", label: "Outstanding documents", sample: "Passport (all pages)\nIELTS result", kind: "list" },   // SA-05: case.outstandingDocuments
    { key: "firm_name", label: "Your firm's name", sample: "Maple Immigration" },            // SA-05: firm.name
  ],
};
export const fieldOf = (recordType: RecordType, key: string): TemplateField | undefined => FIELDS[recordType].find((f) => f.key === key);

/** ExpatReady's Library starters for leads and cases (SA-05 Appendix A.1 #1 to #3; #4 needs a booking link field, not built). Keys
 *  carry their area first, as the other message keys do (identity.invitation, platform.billing.payment_hold). */
export const KINDS: TemplateKind[] = [
  { key: "sales.lead.acknowledgement", name: "Lead acknowledgement", recordType: "lead", sentTo: "Lead", list: "Automatic", purpose: "Service",
    starter: { subject: "Thank you for contacting {{ firm_name }}", body: "Dear {{ lead_first_name }},\n\nThank you for contacting {{ firm_name }}. We have your enquiry (reference {{ lead_number }}) and a member of our team will be in touch soon.\n\nKind regards,\n{{ firm_name }}" } },
  { key: "sales.lead.follow_up", name: "Follow-up", recordType: "lead", sentTo: "Lead or prospect", list: "Library", purpose: "Service",
    starter: { subject: "Following up on your enquiry", body: "Dear {{ lead_first_name }},\n\nI am following up on your enquiry with {{ firm_name }}. Would you like to arrange a time to talk about your plans?\n\nKind regards,\n{{ owner_name }}\n{{ firm_name }}" } },
  { key: "sales.lead.going_cold", name: "Going-cold nudge", recordType: "lead", sentTo: "Lead or prospect", list: "Library", purpose: "Service",
    starter: { subject: "Are you still planning your move?", body: "Dear {{ lead_first_name }},\n\nWe have not heard from you for a while. If you are still planning your move, reply to this email and we will pick up where we left off.\n\nKind regards,\n{{ owner_name }}\n{{ firm_name }}" } },
  // SA5-CASE-FIELDS: the case's one Library starter (Sample, P-170; the automatic documents chase is AG11-DOCCHASE's,
  // this one is sent by a person). Its subject gets the case number added at send (SA-5-112).
  { key: "case.documents.needed", name: "Documents needed", recordType: "case", sentTo: "Client", list: "Library", purpose: "Service",
    starter: { subject: "Documents needed", body: "Dear {{ client_first_name }},\n\nAs of {{ today }}, we still need these documents for your file:\n{{ outstanding_documents }}\n\nPlease send them through your client link.\n\nKind regards,\n{{ firm_name }}" } },
];

export const kindOf = (key: string): TemplateKind | undefined => KINDS.find((k) => k.key === key);

/** The limits the editor and the publish check share. Subject: PF-19b's send rule (one line, at most 200). Body: Sample. */
export const LIMITS = { subject: 200, body: 10_000 } as const;

// No `\s*` around the name: with the lazy name both could take the same spaces, a polynomial backtrack on long input
// (CodeQL js/polynomial-redos); the name is trimmed instead, the same spaces `\s` takes.
const FIELD_RE = /\{\{([^{}]*)\}\}/g;
/** Every `{{ … }}` in the text, in order, as written between the braces (trimmed). */
export const fieldsIn = (text: string): string[] => [...text.matchAll(FIELD_RE)].map((m) => m[1].trim());
/** The fields in the text that the record type does not provide, each once, in order. */
export function unknownFields(recordType: RecordType, text: string): string[] {
  const known = new Set(FIELDS[recordType].map((f) => f.key));
  return [...new Set(fieldsIn(text).filter((f) => !known.has(f)))];
}
/** Whether braces remain once every `{{ … }}` is taken out (a lone `{{` or `}}`): the send path would send them raw. */
export const strayBraces = (text: string): boolean => /\{\{|\}\}/.test(text.replace(FIELD_RE, ""));

/** A text cut into plain parts and field parts, each field with its value (null: missing), for the preview. Values are
 *  data, never markup: the screen draws them as text (PF-19c "Adds": a value with `<script>` renders as text). */
export type Part = { text: string } | { field: string; label: string; value: string | null };
export function partsOf(recordType: RecordType, text: string, values: Record<string, string | null>): Part[] {
  const labels = new Map(FIELDS[recordType].map((f) => [f.key, f.label]));
  const out: Part[] = [];
  let at = 0;
  for (const m of text.matchAll(FIELD_RE)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    const f = m[1].trim();
    out.push({ field: f, label: labels.get(f) ?? f, value: labels.has(f) ? (values[f] ?? null) : null });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
