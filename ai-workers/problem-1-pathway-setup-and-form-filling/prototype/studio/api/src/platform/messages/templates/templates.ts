// PF-19c part 1 (thin, carried by PF-19s; R1.46): the firm's message templates. A template the firm has not changed is
// ExpatReady's starter wording (AG-12-44); publishing writes the firm's own msg_template once and a new write-once
// msg_template_version each time (AG-12-45; PF-19a's triggers), which PF-19b's send path then uses (firm version first).
// Publishing refuses a field the record type does not provide, naming it (AG-12-66, -70), and a version published by
// someone else since the editor opened (AG-12-69). Each publish writes one audit line, never the wording (AG-12-95).
// SA5-CASE-FIELDS (CR-620; SA-5-12, -20, -67): a second record type, `case`, whose values the case side provides
// (CASE_TEMPLATE_RECORDS, api/src/case-template-records.ts), and each value written by its field's kind (formatValue):
// a date in words in the firm's time zone ("today" included), an amount with its currency, a list every item, one a line.
// Not built here (PF-19c part 2): drafts (AG-12-65), French, must-keep, "Send me a test", history, reset and compare.
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { auditEvent } from "../../audit/audit-event.ts";
import { firmScope } from "../../firm-scope.ts";
import { FIELD_ERROR_STATUS, strict } from "../../http/input.ts";
import { actorWord } from "../../identity/audit.ts";
import { problem, type StaffContext } from "../../identity/keys.ts";
import { systemClock, type ClockPort } from "../../../../../ports/clock.ts";
import { readSetting, TIME_ZONE } from "../../settings.ts";
import { ensureMessagesFirm } from "../consent/messages-firm.ts";
import { FIELDS, fieldOf, fieldsIn, KINDS, kindOf, LIMITS, partsOf, strayBraces, unknownFields, type FieldKind, type RecordType, type TemplateKind } from "./registry.ts";

type Tx = Prisma.TransactionClient;
const CHANNEL = "EMAIL" as const, LANGUAGE = "en";

/** SA5-CASE-FIELDS: a value as its record holds it, before it is written by its field's kind: text, a calendar date
 *  (`{ date: "2026-12-12" }`, never moved), a moment (`{ at }`, read as a day in the firm's zone), an amount in its
 *  currency, or a list. null: the record has no value (shown missing, never sent blank). */
export type RawValue = string | null | { date: string } | { at: Date } | { amount: number; currency: string } | readonly string[];

/** Where a preview's real record comes from (leads: the front office; cases: the case side; wired by the feature, so
 *  platform code never imports either). `values` answers 404 for a record the person may not open. */
export interface TemplateRecords {
  find(ctx: StaffContext, q: string): Promise<{ id: string; label: string; number?: string }[]>;
  values(ctx: StaffContext, id: string): Promise<{ label: string; language: string | null; values: Record<string, RawValue> }>;
}
export const TEMPLATE_RECORDS = Symbol.for("platform.TemplateRecords");
/** SA5-CASE-FIELDS: the case side's TemplateRecords (api/src/case-template-records.ts). */
export const CASE_TEMPLATE_RECORDS = Symbol.for("platform.CaseTemplateRecords");

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** A calendar day in words, "12 December 2026" (the case side's words for a date, still-needed.ts dayWords). */
export function dateWords(day: string): string | null {
  const m = ISO_DAY.exec(day), d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day) return null;   // utc-day: a calendar day's own round trip (2026-02-30 is no day): the day is built at UTC midnight, no clock or zone read
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}
/** The day a moment falls on in a time zone, as YYYY-MM-DD (SA-5-20: the firm's day, never UTC's). */
export const dayIn = (zone: string, at: Date): string => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
const MONEY = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** The value as a plain object's fields, or null (a string, a list or nothing). */
const fieldsOf = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** SA5-CASE-FIELDS (SA-5-12, -20, -67): one value written by its field's kind, or null (missing) when the record has
 *  none or holds the wrong shape. date: in words, a moment as its day in `zone`; money: "CAD 1,234.50" (the currency's
 *  code, then the amount to the cent, never converted); list: every item, one per line (an empty list is missing). */
export function formatValue(kind: FieldKind, raw: RawValue, zone: string): string | null {
  if (raw === null || raw === undefined) return null;
  switch (kind) {
    case "date": {
      const o = fieldsOf(raw);
      if (o?.at instanceof Date) return Number.isNaN(o.at.getTime()) ? null : dateWords(dayIn(zone, o.at));
      if (typeof o?.date === "string") return dateWords(o.date);
      return typeof raw === "string" ? dateWords(raw) : null;
    }
    case "money": {
      const o = fieldsOf(raw), amount = o?.amount, currency = o?.currency;
      if (typeof amount !== "number" || !Number.isFinite(amount) || typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return null;
      return `${currency} ${MONEY.format(Math.round(amount * 100) / 100 || 0)}`;   // never "-0.00" (break B7)
    }
    case "list": {
      if (!Array.isArray(raw)) return null;
      const items = (raw as readonly unknown[]).filter((x): x is string => typeof x === "string").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
      return items.length ? items.join("\n") : null;
    }
    default:
      return typeof raw === "string" ? raw : null;
  }
}
/** Every field of the record type written by its kind; `today` (a date field the send fills itself) is `now`'s day in
 *  the firm's zone. A field the record does not give is null. */
export function fillValues(recordType: RecordType, raw: Record<string, RawValue>, o: { zone: string; now: Date }): Record<string, string | null> {
  return Object.fromEntries(FIELDS[recordType].map((f) => [f.key, formatValue(f.kind ?? "text", f.key === "today" ? { at: o.now } : (raw[f.key] ?? null), o.zone)]));
}

// PF-28 A2 (R1.10): the message's own limit (refusals': its length in characters, LIMITS.body; QA-759: a character is a
// code point, as zod's max counts it, never a UTF-16 unit) is read here, so an over-long body is named on its field before
// the subject's rule; the subject keeps an outer bound, refusals() the rest.
/** QA-759: a length a person counts: characters (code points), so an emoji is one. */
export const charCount = (s: string) => Array.from(s).length;
export const PublishBody = strict({ subject: z.string().max(LIMITS.subject + 1000), body: z.string().max(LIMITS.body), baseVersion: z.number().int().min(0) });
export const PreviewBody = strict({ subject: z.string().max(LIMITS.subject + 1000), body: z.string().max(LIMITS.body), leadId: z.string().max(100).optional(), caseId: z.string().max(100).optional() });
export const RecordsQuery = strict({ q: z.string().max(100).optional() });

/** Half of a UTF-16 pair with no other half: a broken character the database would store as U+FFFD. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const notFound = (): never => problem(404, "Not found", "No such template.", { code: "NOT_FOUND" });
/** The path key, checked before the body (PF-28: a bad key is the one not-found, never a field error). */
export const knownKind = (key: string): string => kindOf(key)?.key ?? notFound();
const can = (s: StaffContext, ...keys: string[]) => keys.every((k) => s.keys.includes(k));
/** Both keys publish here: saving is publishing in this slice (no drafts yet). */
export const canPublish = (s: StaffContext) => can(s, "agent/template:edit", "agent/template:publish");

export class TemplatesService {
  private readonly sources: Partial<Record<RecordType, TemplateRecords>>;
  /** `source`: the leads' records; `caseSource`: the cases' (SA5-CASE-FIELDS; absent, a case previews with its Sample). */
  constructor(private readonly db: PrismaClient, source: TemplateRecords, caseSource?: TemplateRecords, private readonly clock: ClockPort = systemClock) {
    this.sources = { lead: source, ...(caseSource ? { case: caseSource } : {}) };
  }

  /** The firm's newest published version of a kind, or null (ExpatReady's wording in use). */
  private async current(db: PrismaClient | Tx, firmId: string, key: string) {
    return db.msgTemplateVersion.findFirst({
      where: firmScope(firmId, { template: { key, channel: CHANNEL, language: LANGUAGE, owner: "FIRM" as const } }),
      orderBy: { version: "desc" }, select: { version: true, subject: true, body: true, publishedAt: true },
    });
  }

  async list(s: StaffContext) {
    const rows = await this.db.msgTemplateVersion.findMany({
      where: firmScope(s.firmId, { template: { key: { in: KINDS.map((k) => k.key) }, channel: CHANNEL, language: LANGUAGE, owner: "FIRM" as const } }),
      select: { version: true, template: { select: { key: true } } },
    });
    const newest = new Map<string, number>();
    for (const r of rows) newest.set(r.template.key, Math.max(newest.get(r.template.key) ?? 0, r.version));
    return { templates: KINDS.map((k) => ({ key: k.key, name: k.name, recordType: k.recordType, sentTo: k.sentTo, list: k.list, purpose: k.purpose, version: newest.get(k.key) ?? 0 })) };
  }

  async read(s: StaffContext, key: string) {
    const kind = kindOf(key) ?? notFound();
    const v = await this.current(this.db, s.firmId, kind.key);
    return {
      key: kind.key, name: kind.name, recordType: kind.recordType, sentTo: kind.sentTo, list: kind.list, purpose: kind.purpose, channel: "Email", language: "English",
      subject: v?.subject ?? kind.starter.subject, body: v?.body ?? kind.starter.body, version: v?.version ?? 0, publishedAt: v?.publishedAt ?? null,
      fields: FIELDS[kind.recordType].map(({ key: k, label }) => ({ key: k, label })), limits: LIMITS,
      canEdit: canPublish(s), canPreview: can(s, "agent/template:preview"),
    };
  }

  /** The checks a publish applies (AG-12-66), each refusal a 422 on its field, in the person's words. */
  private refusals(kind: TemplateKind, subject: string, body: string): Record<string, string> {
    const out: Record<string, string> = {};
    const s = subject.trim();
    if (!s) out.subject = "Write a subject.";
    else if (charCount(s) > LIMITS.subject) out.subject = `The subject is ${charCount(s)} characters; at most ${LIMITS.subject}.`;
    else if (/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(s)) out.subject = "The subject must be one line.";
    else if (LONE_SURROGATE.test(s)) out.subject = "The subject holds a broken character: retype it.";
    if (!body.trim()) out.body = "Write the message.";
    else if (charCount(body) > LIMITS.body) out.body = `The message is ${charCount(body)} characters; at most ${LIMITS.body}.`;
    // Line breaks and tabs only (break m1, m3): a control character or a broken one is refused, never stored or mangled.
    else if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(body)) out.body = "The message holds a control character: remove it.";
    else if (LONE_SURROGATE.test(body)) out.body = "The message holds a broken character: retype it.";
    for (const [field, text] of [["subject", subject], ["body", body]] as const) {
      const bad = unknownFields(kind.recordType, text);
      if (bad.length && !out[field]) out[field] = `${bad.map((f) => `{{ ${f} }}`).join(", ")} ${bad.length === 1 ? "is not a field" : "are not fields"} of this message. Insert fields from the list.`;
      else if (strayBraces(text) && !out[field]) out[field] = "Remove the lone {{ or }}: insert fields from the list.";
    }
    // SA5-CASE-FIELDS (break B1): a list writes one item per line, and a subject is one line (the send path refuses a
    // line break), so a list field is refused in the subject, named, at publish.
    const lists = [...new Set(fieldsIn(subject))].filter((f) => fieldOf(kind.recordType, f)?.kind === "list");
    if (lists.length && !out.subject) out.subject = `${lists.map((f) => `{{ ${f} }}`).join(", ")} ${lists.length === 1 ? "is a list" : "are lists"}: a list goes in the message, not the subject.`;
    return out;
  }

  async publish(s: StaffContext, key: string, b: z.output<typeof PublishBody>) {
    const kind = kindOf(key) ?? notFound();
    const subject = b.subject.trim(), body = b.body.replace(/\r\n?/g, "\n");
    const fields = this.refusals(kind, b.subject, body);
    if (Object.keys(fields).length) problem(FIELD_ERROR_STATUS, "Not published", Object.values(fields)[0], { code: "INVALID", fields });
    return this.db.$transaction(async (tx) => {
      await ensureMessagesFirm(tx, s.firmId);
      // One publisher per firm and template at a time: the second waits, then sees the first's version (AG-12-69).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`msg_template:${s.firmId}:${kind.key}`}))`;
      const now = await this.current(tx, s.firmId, kind.key);
      if ((now?.version ?? 0) !== b.baseVersion) problem(409, "Not published", `Someone published version ${now?.version ?? 0} of this message after you opened it. Reload to see it; your wording was not saved.`, { code: "STALE_VERSION", version: now?.version ?? 0 });
      const t = await tx.msgTemplate.findFirst({ where: firmScope(s.firmId, { key: kind.key, channel: CHANNEL, language: LANGUAGE }), select: { id: true } })
        ?? await tx.msgTemplate.create({ data: { firmId: s.firmId, owner: "FIRM", key: kind.key, kind: kind.list.toLowerCase(), channel: CHANNEL, language: LANGUAGE }, select: { id: true } });
      const version = (now?.version ?? 0) + 1;
      await tx.msgTemplateVersion.create({ data: { firmId: s.firmId, templateId: t.id, version, subject, body, publishedBy: actorWord(s.staffId) } });
      await auditEvent.record(tx, {
        firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.template.publish", entity: "msg_template",
        entityKey: `${s.firmId}:${kind.key}`, summary: `Template ${kind.key} (${kind.name}): version ${version} published`, detail: { key: kind.key },
        before: now ? { version: now.version } : null, after: { version },   // the version only, never the wording (AG-12-95)
      });
      return { key: kind.key, version, published: true };
    });
  }

  /** The leads (or, SA5-CASE-FIELDS, the cases) the person may preview with (AG-12-89). */
  async records(s: StaffContext, { q }: z.output<typeof RecordsQuery>, type: RecordType = "lead") {
    const source = this.sources[type];
    return { records: source ? await source.find(s, q ?? "") : [] };
  }

  /** The wording on the form, filled from a lead the person may open (else 404) or the Sample lead (AG-12-89, -90); a
   *  missing value is a part with value null (shown marked, never blank); a field the type lacks is marked unknown. */
  async preview(s: StaffContext, key: string, b: z.output<typeof PreviewBody>) {
    const kind = kindOf(key) ?? notFound();
    const firm = await this.db.platformFirm.findUnique({ where: { id: firmScope(s.firmId).firmId }, select: { operatingName: true } });
    let record: { label: string; sample: boolean; language: string };
    let raw: Record<string, RawValue>;
    // SA5-CASE-FIELDS: a lead's message previews with a lead, a case's with a case; the other id is refused on its field.
    const id = kind.recordType === "case" ? b.caseId : b.leadId, wrong = kind.recordType === "case" ? b.leadId : b.caseId;
    if (wrong !== undefined) problem(FIELD_ERROR_STATUS, "No preview", `This message is filled from a ${kind.recordType}: pick a ${kind.recordType}.`, { code: "INVALID", fields: { [kind.recordType === "case" ? "leadId" : "caseId"]: `Pick a ${kind.recordType}.` } });
    const source = this.sources[kind.recordType];
    if (id) {
      // A real lead needs the lead's own read key too (AG-12 §10 "Enforcement"); without it, the lead read's not-found. A
      // real case needs the person's case scope, which the case side's `values` applies (404 outside it).
      if (kind.recordType === "lead" && !can(s, "agent/prospect:show")) problem(404, "Not found", "No such lead in your firm.", { code: "NOT_FOUND" });
      if (!source) problem(404, "Not found", `No such ${kind.recordType} in your firm.`, { code: "NOT_FOUND" });
      const r = await source!.values(s, id);
      raw = { ...r.values, firm_name: firm?.operatingName ?? null };
      record = { label: r.label, sample: false, language: "English" };   // English only in Release 1 (SA-05 v3.6 AG16-88)
    } else {
      raw = Object.fromEntries(FIELDS[kind.recordType].map((f) => [f.key, f.kind === "list" ? f.sample.split("\n") : f.sample]));
      record = { label: kind.recordType === "case" ? "Sample case" : "Sample lead", sample: true, language: "English" };
    }
    const values = fillValues(kind.recordType, raw, { zone: await readSetting<string>(this.db, s.firmId, TIME_ZONE.key), now: this.clock.now() });
    const subject = partsOf(kind.recordType, b.subject, values), body = partsOf(kind.recordType, b.body, values);
    const unknown = [...new Set([...unknownFields(kind.recordType, b.subject), ...unknownFields(kind.recordType, b.body)])];
    const missing = [...new Set([...subject, ...body].flatMap((p) => ("field" in p && p.value === null && !unknown.includes(p.field) ? [p.label] : [])))];
    return { record, subject, body, missing, unknown };
  }
}
