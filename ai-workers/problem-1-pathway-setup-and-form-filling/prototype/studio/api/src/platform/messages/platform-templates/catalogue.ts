// PF-120 part 1 (R1.120; SA-5-48, SA-5-25): what an ExpatReady template's catalogue entry holds, and the checks a publish
// applies to a draft's wording. Pure code: no database. Fields are written `{{ field }}` (PF-19b's fillFields form), so a
// published version sends unchanged.
import { z } from "zod";
import { fieldsIn, strayBraces } from "../templates/registry.ts";

export const CHANNELS = ["EMAIL", "WHATSAPP"] as const;
export type Channel = (typeof CHANNELS)[number];
/** Release 1 writes English; French is accepted as a draft language (Sample: SA-05 names English as the required body). */
export const LANGUAGES = ["en", "fr"] as const;
export const ENGLISH = "en";
/** Sample limits (no requirement gives them): PF-19c's subject and body limits, PF-115's reason length. */
export const LIMITS = { subject: 200, body: 10_000, note: 500 } as const;
/** QA-759: a length a person counts: characters (code points), so an emoji is one, not two UTF-16 units. */
export const charCount = (s: string) => Array.from(s).length;

const FIELD_KEY = /^[a-z][a-z0-9_]*$/, FEATURE = /^[a-z][a-z0-9_.-]*$/;
// Breaker m3: a control character (a NUL above all, which the database cannot store) is refused in words, never a 500.
const CONTROL = /[\p{Cc}]/u;
const text = (max: number) => z.string({ error: "Required." }).trim().min(1, "Required.").max(max, `At most ${max} characters.`).refine((v) => !CONTROL.test(v), "Remove the control character.");
/** Breaker m2: names an object already answers (its prototype's) are never field keys. */
const RESERVED = new Set(["__proto__", "constructor", "prototype", "hasOwnProperty", "toString", "valueOf"]);
const fieldKey = z.string().regex(FIELD_KEY, "A field key: lower-case letters, digits and '_'.").refine((k) => !RESERVED.has(k), "This name is reserved: choose another field key.");
const feature = z.string().trim().regex(FEATURE, "A feature key: lower-case letters, digits, '.', '-' or '_'.").max(100).optional();

/** A catalogue entry (SA-5-48): every fact is required, named when missing; the firing class only for an automatic message,
 *  must-keep fields only for an ExpatReady-owned email, each one a field the entry allows in every one of its channels. */
export const EntryBody = z.strictObject({
  key: z.string({ error: "Required." }).regex(/^[a-z0-9]+([._-][a-z0-9]+)*$/, "A key such as platform.account.welcome: lower-case letters and digits, joined by '.', '-' or '_'.").max(120),
  name: text(200), kind: z.enum(["AUTOMATIC", "LIBRARY", "EXPATREADY_EMAIL"], { error: "AUTOMATIC, LIBRARY or EXPATREADY_EMAIL." }),
  owningModule: text(100), recipient: text(200), priority: z.enum(["MUST", "GOOD"], { error: "MUST or GOOD (SA-5-49)." }), priorityFeature: feature,
  release: text(50), channels: z.array(z.enum(CHANNELS, { error: "EMAIL or WHATSAPP." }), { error: "Required." }).min(1, "At least one channel.").max(2)
    .refine((c) => new Set(c).size === c.length, "Each channel once."),
  defaultPurpose: z.enum(["TRANSACTIONAL", "SERVICE", "MARKETING"], { error: "TRANSACTIONAL, SERVICE or MARKETING." }),
  firingClass: z.number({ error: "A whole number." }).int("A whole number.").min(1, "At least 1.").max(9, "At most 9.").optional(),
  featureOnly: feature,
  // Breaker m2: zod's record drops a "__proto__" key without a word; refuse every reserved name before it does.
  fields: z.unknown().refine((v) => !(v && typeof v === "object" && Object.keys(v).some((k) => RESERVED.has(k))), "This name is reserved: choose another field key.").pipe(z.record(fieldKey, z.array(z.enum(CHANNELS, { error: "EMAIL or WHATSAPP." })).min(1, "At least one channel."), { error: "Required: each field and the channels it is allowed in." })
    .refine((f) => Object.keys(f).length <= 50, "At most 50 fields.")),
  mustKeep: z.array(fieldKey).max(50).optional(),
}, { error: "Give the catalogue entry's facts." }).superRefine((e, ctx) => {
  if (e.kind === "AUTOMATIC" && e.firingClass === undefined) ctx.addIssue({ code: "custom", path: ["firingClass"], message: "An automatic message carries its firing class (SA-5-48)." });
  if (e.kind !== "AUTOMATIC" && e.firingClass !== undefined) ctx.addIssue({ code: "custom", path: ["firingClass"], message: "Only an automatic message carries a firing class." });
  // Breaker m5: an ExpatReady-owned email is an email.
  if (e.kind === "EXPATREADY_EMAIL" && !e.channels.includes("EMAIL")) ctx.addIssue({ code: "custom", path: ["channels"], message: "An ExpatReady-owned email is sent by email." });
  if (e.kind !== "EXPATREADY_EMAIL" && e.mustKeep?.length) ctx.addIssue({ code: "custom", path: ["mustKeep"], message: "Only an ExpatReady-owned email has must-keep fields." });
  for (const [f, chans] of Object.entries(e.fields)) if (chans.some((c) => !e.channels.includes(c))) ctx.addIssue({ code: "custom", path: ["fields", f], message: "A field's channels are among the template's channels." });
  for (const f of e.mustKeep ?? []) if (!e.channels.every((c) => (Object.hasOwn(e.fields, f) && e.fields[f].includes(c)))) ctx.addIssue({ code: "custom", path: ["mustKeep"], message: `${f} is a must-keep field, so it is allowed in every channel of the template.` });
});
export type Entry = z.output<typeof EntryBody>;

/** Why a publish is refused (SA-5-25), each a 422 on its field with the reason. The owner check is the service's (403). */
export type Refusal = { code: "UNKNOWN_FIELD" | "FIELD_NOT_IN_CHANNEL" | "NO_ENGLISH_BODY" | "MUST_KEEP_MISSING" | "INVALID"; field: "subject" | "body"; reason: string };

// Control characters are what these refuse (PF-19c's rules: one-line subject; line breaks and tabs only in the body).
const SUBJECT_CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/; // eslint-disable-line no-control-regex
const BODY_CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/; // eslint-disable-line no-control-regex

/** The checks on a draft's wording before it is published: in this order, the first per field. `english` says whether
 *  the template has an English body in this channel once this publish is done (a published one, or this draft). */
export function refusals(e: { kind: string; fields: Record<string, string[]>; mustKeep: string[] }, channel: Channel, language: string, subject: string | null, body: string, english: boolean): Refusal[] {
  const out: Refusal[] = [];
  const put = (r: Refusal) => { if (!out.some((o) => o.field === r.field)) out.push(r); };
  if (!body.trim()) put(language === ENGLISH
    ? { code: "NO_ENGLISH_BODY", field: "body", reason: "The English body is missing: write the message." }
    : { code: "INVALID", field: "body", reason: "Write the message." });
  else if (!english) put({ code: "NO_ENGLISH_BODY", field: "body", reason: `This template has no English body in ${channel === "EMAIL" ? "email" : "WhatsApp"}: publish the English version first.` });
  if (channel === "EMAIL") {
    const s = (subject ?? "").trim();
    if (!s) put({ code: "INVALID", field: "subject", reason: "Write a subject." });
    else if (charCount(s) > LIMITS.subject) put({ code: "INVALID", field: "subject", reason: `The subject is ${charCount(s)} characters; at most ${LIMITS.subject}.` });
    else if (SUBJECT_CONTROL.test(s)) put({ code: "INVALID", field: "subject", reason: "The subject must be one line." });
  } else if (subject !== null && subject.trim()) put({ code: "INVALID", field: "subject", reason: "A WhatsApp message has no subject." });
  if (charCount(body) > LIMITS.body) put({ code: "INVALID", field: "body", reason: `The message is ${charCount(body)} characters; at most ${LIMITS.body}.` });
  else if (BODY_CONTROL.test(body)) put({ code: "INVALID", field: "body", reason: "The message holds a control character: remove it." });
  for (const [field, t] of [["subject", subject ?? ""], ["body", body]] as const) {
    const used = [...new Set(fieldsIn(t))];
    const unknown = used.filter((f) => !Object.hasOwn(e.fields, f));
    const forbidden = used.filter((f) => Object.hasOwn(e.fields, f) && !e.fields[f].includes(channel));
    const list = (fs: string[]) => fs.map((f) => `{{ ${f} }}`).join(", ");
    if (unknown.length) put({ code: "UNKNOWN_FIELD", field, reason: `${list(unknown)} ${unknown.length === 1 ? "is not a field" : "are not fields"} of this template.` });
    else if (forbidden.length) put({ code: "FIELD_NOT_IN_CHANNEL", field, reason: `${list(forbidden)} ${forbidden.length === 1 ? "is" : "are"} not allowed in ${channel === "EMAIL" ? "email" : "WhatsApp"}.` });
    else if (strayBraces(t)) put({ code: "INVALID", field, reason: "Remove the lone {{ or }}: insert fields from the list." });
  }
  if (e.kind === "EXPATREADY_EMAIL") {
    const all = new Set([...fieldsIn(subject ?? ""), ...fieldsIn(body)]);
    const gone = e.mustKeep.filter((f) => !all.has(f));
    if (gone.length) put({ code: "MUST_KEEP_MISSING", field: "body", reason: `This ExpatReady email must keep ${gone.map((f) => `{{ ${f} }}`).join(", ")}.` });
  }
  return out;
}
