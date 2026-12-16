// PF-10t (R1.35; map row 35's "contacts"; AG-18-3, -13, -14, -38, -42, -43, -45, -59): people as an import target. The
// front office registers `person` with the platform's one engine (ports/import-target.ts): fo_person's names, email,
// phone and language. Natural key: the email (lower case), else the phone in E.164 (FO-9b's phoneE164Exact, the same
// reading as every arrival door). A merge fills only empty fields (AG-18-38); a merged-away person is never matched.
// Consent (AG-18-45): a column mapped to "Email marketing consent" writes one ConsentPort record, basis and source
// IMPORT_DECLARED, for a "yes" only, only with the importer's ticked declaration (the engine refuses the dry run without
// it) and only for a person with an email; an import never brings back a consent the person withdrew, nor overrides an
// unsubscribe or a suppression. The source is the batch (origin Import, its source name: the engine's plat_import_row,
// GET /api/platform/imports/origin/fo_person/:id). Quiet (AG-18-43, -59): nothing here sends, invites or starts a recipe;
// a person made here is a record only, no lead. One audit line per person made or filled, in the row's transaction.
// Undo (PF-10b part 2; AG-18-40, -41): a person is worked on since the import when their content differs from what the
// import left (a made person: every field as imported, no time zone; a merged one: each field it filled still as
// imported), merged, or linked since the row was written (a lead, call, note, booking, prospect, company, check, signer, case, money record, a message,
// a consent or withdrawal not from this batch; for a person the batch merged into, only links made after it, on the
// tables that keep a time). Remove withdraws the batch's consent, then deletes the person; restore empties again only the
// fields the merge filled and withdraws the batch's consent. One audit line each.
// Clients (AG18-PEOPLE point (2); AG-18-85, AG18-D13), with the case side's ImportClientPort: a row whose "Client" cell
// says yes makes the person a case client (a PERSON case_client linked to the person; the client number from the firm's
// one counter, never from the file; the file's number kept as "Old system number"; the file owner the staff member the
// row names, else none, noted). A person already a client stays the client they are (nothing new). An old number another
// client of the firm has, or a file owner who is not the firm's case staff, is a row error; a deactivated one is noted
// and left out. Undo: the client the batch made is not work since on the person; it is removed with the person (or, for
// a merge, on its own), unless a case, a client note or an employer work location names it: then the person and the client are kept
// ("client_in_use"; review r1 I1).
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { AuditPort } from "../../../../ports/audit.ts";
import { EMAIL_KEPT, type ConsentPort } from "../../../../ports/consent.ts";
import type { Existing, ImportContext, ImportTarget, Reason, RowCheck, TargetField } from "../../../../ports/import-target.ts";
import { normaliseEmail } from "../../../../ports/matching.ts";
import { hasWord } from "../../../../ports/fo-person.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { livePersonId } from "../duplicates/merge/follow.ts";
import { phoneE164Exact } from "../duplicates/phone.ts";
import type { ImportClientPort } from "../../../../ports/import-client.ts";
import { seedFirmFrontOffice } from "../firm-seed.ts";

type Tx = Prisma.TransactionClient;
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;
/** Languages a person may be served in (Sample: ISO 639-1 codes the firms use; AG-2 has no list). */
export const LANGUAGES = ["en", "fr", "es", "pt", "zh", "hi", "pa", "ar", "tl", "ur", "fa", "ko", "vi", "ru", "uk", "de", "it", "ja"];
/** Links to a person: the table, its person column, its time column (null: it keeps none) and, for a table that names
 *  several kinds of subject, the condition that the row is about a front-office person. Any of them is work on the person.
 *  Fresh review I1: a refund's payee, a complaint about the person, a recipe enrolment and a retainer's signer too (none
 *  has a foreign key that would stop the delete). */
const LINKS: { t: string; c: string; at: string | null; kind?: string }[] = [
  { t: "fo_lead", c: "person_id", at: "created_at" }, { t: "fo_lead", c: "possible_match_person_id", at: "created_at" },
  { t: "fo_call", c: "person_id", at: "created_at" }, { t: "fo_note", c: "person_id", at: "created_at" },
  { t: "fo_booking", c: "person_id", at: "created_at" }, { t: "fo_prospect", c: "subject_person_id", at: "created_at" },
  { t: "fo_prospect", c: "primary_contact_person_id", at: "created_at" }, { t: "fo_retainer", c: "signer_person_id", at: "created_at" },
  { t: "case_client", c: "fo_person_id", at: "created_at" }, { t: "money_invoice", c: "person_id", at: "created_at" },
  { t: "money_trust_entry", c: "person_id", at: "created_at" }, { t: "money_trust_entry", c: "payee_person_id", at: "created_at" },
  { t: "money_trust_request", c: "person_id", at: "created_at" }, { t: "money_credit_entry", c: "person_id", at: "created_at" },
  { t: "money_to_move", c: "person_id", at: "created_at" }, { t: "money_move_line", c: "person_id", at: "created_at" },
  { t: "plat_complaint", c: "subject_id", at: "created_at", kind: "subject_kind::text = 'FRONT_OFFICE_PERSON'" },
  { t: "auto_run", c: "subject_id", at: "started_at", kind: "subject_kind = 'FO_PERSON'" },
  // FO-14 (review I1 on #3701): a "Tell the client" message (a NOT_SENT one writes no outbox row) and a portal event.
  { t: "fo_client_update", c: "person_id", at: "created_at" }, { t: "fo_portal_activity_event", c: "person_id", at: "at" },
  // FO-11 (d): a WhatsApp message the person sent (insert-only; RESTRICTs nothing, but names the person).
  { t: "fo_wa_message", c: "person_id", at: "created_at" },
  // FO-15a (breaker F5): the person's assessment answers and frozen assessments (their keys RESTRICT the person's delete).
  { t: "fo_assessment_fact", c: "person_id", at: "set_at" }, { t: "fo_assessment", c: "person_id", at: "created_at" },
  // plat_data_request: not readable by the app's role (the privacy module's own).
  { t: "fo_arrival_receipt", c: "person_id", at: null }, { t: "fo_company_contact", c: "person_id", at: null },
  { t: "fo_conflict_check", c: "person_id", at: null }, { t: "fo_identity_check", c: "person_id", at: null },
  { t: "fo_signer", c: "person_id", at: null }, { t: "money_party_tax_treatment", c: "person_id", at: null },
  { t: "money_trust_shortfall", c: "person_id", at: null },
];
/** A person's own columns an import writes (the consent field is ConsentPort's, not a column). */
const COLUMNS = ["givenNames", "familyName", "email", "phone", "language"];
/** The columns a merge filled: empty in its before-image and given by the row. */
const filledBy = (before: Record<string, string | null>, values: Record<string, string>) => COLUMNS.filter((k) => k in before && before[k] === null && values[k] !== undefined);
const YES = ["yes", "y", "true", "1", "oui"], NO = ["no", "n", "false", "0", "non"];
/** The client fields (AG18-PEOPLE point (2)): offered only when the case side's client port is given. */
export const CLIENT_FIELDS: TargetField[] = [
  { key: "client", label: "Client", required: false, kind: "TEXT", aliases: ["is client", "client?", "is a client"], values: ["yes", "no"], help: "yes: the person is your firm's client. They get a client number from your firm's counter." },
  { key: "oldSystemNumber", label: "Old system number", required: false, kind: "TEXT", aliases: ["client number", "client no", "client no.", "old client number", "old system number", "client's old number"], help: "The client's number in your old system. Kept on the client and never their client number. Client rows only." },
  { key: "fileOwner", label: "File owner's email", required: false, kind: "EMAIL", aliases: ["file owner", "file owner email", "client owner"], help: "A staff member of your firm who works on cases. Client rows only. None: the client has no file owner yet." },
];
/** What resolve() adds for create() and merge(): the file owner's staff id (never a column of the file). */
const OWNER_ID = "_fileOwnerId";

export const PERSON_FIELDS: TargetField[] = [
  { key: "givenNames", label: "Given names", required: false, kind: "TEXT", aliases: ["first name", "first", "given name", "prénom"] },
  { key: "familyName", label: "Family name", required: false, kind: "TEXT", aliases: ["last name", "surname", "last", "nom"] },
  { key: "email", label: "Email", required: false, kind: "EMAIL", aliases: ["e-mail", "email address", "courriel"] },
  { key: "phone", label: "Phone", required: false, kind: "PHONE", aliases: ["phone number", "mobile", "cell", "téléphone"] },
  { key: "language", label: "Language", required: false, kind: "LANGUAGE", aliases: ["preferred language", "langue"], values: LANGUAGES, help: "A two-letter code such as en or fr." },
  { key: "marketingConsent", label: "Email marketing consent", required: false, kind: "CONSENT", aliases: ["marketing", "newsletter", "consent"], values: ["yes", "no"], help: "yes: the person agreed to marketing email from your firm. Needs your declaration." },
];

const text = (field: string, v: string | undefined, max: number, out: Reason[]): string | undefined => {
  if (v === undefined) return undefined;
  const t = v.normalize("NFC").trim();
  if ([...t].length > max) { out.push({ field, rule: "too_long" }); return undefined; }
  if (CONTROL.test(t) || /[\r\n]/.test(t) || /[\uD800-\uDFFF]/.test(t.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""))) { out.push({ field, rule: "not_text" }); return undefined; }
  return hasWord(t) ? t : undefined;
};

export class PersonImportTarget implements ImportTarget<Tx> {
  readonly key = "person";
  readonly label = "People";
  readonly recordKind = "fo_person";
  readonly personalData = true;
  readonly version: number;
  readonly keyField = "email";
  readonly fields: TargetField[];
  readonly ruleWords: Readonly<Record<string, string>> = {
    needs_client: "is for client rows only (say yes in the Client column)",
    no_letter_or_digit: "has no letter or digit, so it is not a number we can keep",
    old_number_taken: "is already another client's old system number in your firm",
    owner_not_found: "is not a staff member of your firm",
    owner_not_case_staff: "does not work on cases (their role has no case editing)",
    client_in_use: "is kept: the client this import added has a case, a note or a work location now",
  };
  readonly lines: Readonly<Record<string, string>> = {
    client_new: "Becomes a client: a client number from your firm's counter",
    client_already: "Already a client: the client stays as it is",
    client_no_owner: "No file owner: the client has none until you choose one",
    client_owner_inactive: "The file owner is deactivated: the client has no file owner",
  };
  constructor(private readonly audit: AuditPort<Tx>, private readonly consent: ConsentPort<Tx>, private readonly clients?: ImportClientPort<Tx>) {
    this.fields = clients ? [...PERSON_FIELDS, ...CLIENT_FIELDS] : PERSON_FIELDS;
    this.version = clients ? 2 : 1;
  }

  check(c: Record<string, string>): RowCheck {
    const reasons: Reason[] = [], v: Record<string, string> = {};
    const given = text("givenNames", c.givenNames, 200, reasons), family = text("familyName", c.familyName, 200, reasons);
    if (given) v.givenNames = given;
    if (family) v.familyName = family;
    if (c.email !== undefined) { const e = normaliseEmail(c.email); if (e && e.length <= 254 && EMAIL_KEPT.test(e)) v.email = e; else reasons.push({ field: "email", rule: "not_email" }); }
    if (c.phone !== undefined) { const p = phoneE164Exact(c.phone); if (p) v.phone = p; else reasons.push({ field: "phone", rule: "not_phone" }); }
    if (c.language !== undefined) { const l = c.language.trim().toLowerCase(); if (LANGUAGES.includes(l)) v.language = l; else reasons.push({ field: "language", rule: "not_language" }); }
    if (c.marketingConsent !== undefined) {
      const m = c.marketingConsent.trim().toLowerCase();
      if (YES.includes(m)) v.marketingConsent = "yes";
      else if (!NO.includes(m)) reasons.push({ field: "marketingConsent", rule: "not_allowed_value" });
    }
    if (this.clients) {
      if (c.client !== undefined) {
        const k = c.client.trim().toLowerCase();
        if (YES.includes(k)) v.client = "yes";
        else if (!NO.includes(k)) reasons.push({ field: "client", rule: "not_allowed_value" });
      }
      const old = text("oldSystemNumber", c.oldSystemNumber, 100, reasons);
      if (old) v.oldSystemNumber = old;
      // Breaker F5: a cell with no letter or digit ("---", "#") is a row error, never dropped without a word.
      else if (c.oldSystemNumber !== undefined && !reasons.some((r) => r.field === "oldSystemNumber")) reasons.push({ field: "oldSystemNumber", rule: "no_letter_or_digit" });
      if (c.fileOwner !== undefined) { const e = normaliseEmail(c.fileOwner); if (e && e.length <= 254) v.fileOwner = e; else reasons.push({ field: "fileOwner", rule: "not_email" }); }
      for (const k of ["oldSystemNumber", "fileOwner"]) if (v[k] && !v.client && !reasons.some((r) => r.field === "client")) reasons.push({ field: k, rule: "needs_client" });
    }
    if (!reasons.length && !given && !family) reasons.push({ field: "givenNames", rule: "name_needed" });
    if (!reasons.length && !v.email && !v.phone) reasons.push({ field: "email", rule: "no_contact" });
    if (!reasons.length && v.marketingConsent && !v.email) reasons.push({ field: "marketingConsent", rule: "needs_email" });
    if (reasons.length) return { reasons };
    return { values: v, naturalKey: v.email ? `email:${v.email}` : `phone:${v.phone}` };
  }

  /** Client rows only (AG18-PEOPLE point (2)): the old number is no other client's, the file owner is the firm's case staff. */
  async resolve(tx: Tx, firmId: string, v: Record<string, string>) {
    if (!this.clients || v.client !== "yes") return { notes: [], values: v };
    // A person already a client stays the client they are: nothing of the client is checked or written (a re-run).
    const known = await this.find(tx, firmId, v.email ? `email:${v.email}` : `phone:${v.phone}`);
    if (known?.values.client === "yes") return { notes: [{ field: "client", rule: "client_already" }], values: v };
    const reasons: Reason[] = [], notes: Reason[] = [{ field: "client", rule: "client_new" }], out = { ...v };
    if (v.oldSystemNumber && (await this.clients.oldNumberTaken(tx, firmId, v.oldSystemNumber))) reasons.push({ field: "oldSystemNumber", rule: "old_number_taken" });
    if (!v.fileOwner) notes.push({ field: "fileOwner", rule: "client_no_owner" });
    else {
      const o = await this.clients.fileOwnerOf(tx, firmId, v.fileOwner);
      if ("staffId" in o) out[OWNER_ID] = o.staffId;
      else if (o.rule === "owner_inactive") notes.push({ field: "fileOwner", rule: "client_owner_inactive" });
      else reasons.push({ field: "fileOwner", rule: o.rule });
    }
    return reasons.length ? { reasons } : { notes, values: out };
  }

  async find(tx: Tx, firmId: string, naturalKey: string): Promise<Existing | null> {
    const [kind, value] = [naturalKey.slice(0, naturalKey.indexOf(":")), naturalKey.slice(naturalKey.indexOf(":") + 1)];
    const where = kind === "email" ? { email: value } : { phoneE164: value };
    let p = await tx.foPerson.findFirst({ where: firmScope(firmId, { ...where, mergedIntoId: null }), orderBy: { createdAt: "asc" } });
    let viaTombstone = false;
    if (!p) {
      // Only a merged-away person has this key: the row is that person, now the survivor (AG-2-16 §10, FO-9b's follow;
      // review and break M: a new person here brought back a consent the merged-away person withdrew).
      const gone = await tx.foPerson.findFirst({ where: firmScope(firmId, { ...where, mergedIntoId: { not: null } }), orderBy: { createdAt: "asc" }, select: { id: true } });
      const liveId = gone ? await livePersonId(tx, firmId, gone.id) : null;
      p = liveId ? await tx.foPerson.findFirst({ where: firmScope(firmId, { id: liveId, mergedIntoId: null }) }) : null;
      if (!p) return null;
      viaTombstone = true;
    }
    // Through a tombstone an import never sets consent: the row's address is not the survivor's (it may be the withdrawn one).
    const consent = viaTombstone ? "kept" : await this.consentState(tx, firmId, p.id, p.email);
    // A person already a client stays the client they are: the client fields are "kept", never filled (AG18-D13).
    const client = this.clients ? await this.clients.clientOf(tx, firmId, p.id) : null;
    const clientValues: Record<string, string | null> = this.clients ? { client: client ? "yes" : null, oldSystemNumber: client ? "kept" : null, fileOwner: client ? "kept" : null } : {};
    return { id: p.id, values: { givenNames: p.givenNames, familyName: p.familyName, email: p.email, phone: p.phone, language: p.language, marketingConsent: consent, ...clientValues } };
  }

  /** "yes" while a marketing consent is live; "kept" when the person withdrew, unsubscribed or is suppressed (an import
   *  never overrides that); null when there is none (the one state an import may fill). */
  private async consentState(tx: Tx, firmId: string, personId: string, email: string | null): Promise<string | null> {
    if (!email) return null;
    // An address the consent store cannot keep (another door let it in: non-ASCII, a comma) gets no consent from an
    // import, and never fails the preview (review and break M: allows() threw, a bare 500 logging the address).
    if (!EMAIL_KEPT.test(email)) return "kept";
    const d = await this.consent.allows(tx, { firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", address: email, class: "MARKETING" });
    return d.allowed ? "yes" : d.reason === "NO_CONSENT" ? null : "kept";
  }

  fills(e: Existing, v: Record<string, string>): string[] {
    // Never a resolve() key ("_…"); a client's fields are "kept" on a person already a client (find), so never filled.
    return Object.keys(v).filter((k) => !k.startsWith("_") && (e.values[k] ?? null) === null);
  }

  async create(tx: Tx, ctx: ImportContext, v: Record<string, string>): Promise<{ id: string }> {
    const firmId = firmScope(ctx.firmId).firmId;
    if (!(await tx.foSalesSetup.findFirst({ where: firmScope(firmId), select: { firmId: true } }))) await seedFirmFrontOffice(tx, firmId);
    const id = randomUUID(), row = { givenNames: v.givenNames ?? null, familyName: v.familyName ?? null, email: v.email ?? null, phone: v.phone ?? null, language: v.language ?? null };
    await tx.foPerson.create({ data: { id, firmId, ...row, phoneReadable: true, createdBy: ctx.actor } });
    await this.audit.record(tx, { firmId, actor: ctx.actor, action: "front_office.person.imported", entity: "fo_person", entityKey: id, summary: "A person was added by an import.", detail: { foPersonId: id, batchId: ctx.batchId }, before: null, after: row });
    // A new person at a suppressed or unsubscribed address gets no consent (break m1): the same gate as a known person.
    if (v.marketingConsent === "yes" && (await this.consentState(tx, firmId, id, row.email)) === null) await this.recordConsent(tx, ctx, id);
    if (v.client === "yes") await this.makeClient(tx, ctx, id, row, v);
    return { id };
  }

  async merge(tx: Tx, ctx: ImportContext, e: Existing, v: Record<string, string>, fields: string[]): Promise<{ before: Record<string, string | null> }> {
    const firmId = firmScope(ctx.firmId).firmId, cols = fields.filter((f) => COLUMNS.includes(f));
    const before = Object.fromEntries(Object.entries(e.values).filter(([k]) => COLUMNS.includes(k)));
    if (cols.length) {
      // Only the fields still empty now (the row's transaction re-read them through find): a filled one is never written.
      const n = await tx.foPerson.updateMany({ where: firmScope(firmId, { id: e.id, mergedIntoId: null, ...Object.fromEntries(cols.map((c) => [c, null])) }), data: Object.fromEntries(cols.map((c) => [c, v[c]])) });
      if (n.count !== 1) throw new Error("PersonImportTarget.merge: the person changed while the row was written");
      await this.audit.record(tx, { firmId, actor: ctx.actor, action: "front_office.person.import_filled", entity: "fo_person", entityKey: e.id, summary: `An import filled ${cols.length} empty field${cols.length === 1 ? "" : "s"} of a person.`, detail: { foPersonId: e.id, batchId: ctx.batchId, fields: cols }, before: Object.fromEntries(cols.map((c) => [c, null])), after: Object.fromEntries(cols.map((c) => [c, v[c]])) });
    }
    if (fields.includes("marketingConsent")) await this.recordConsent(tx, ctx, e.id);
    if (fields.includes("client")) await this.makeClient(tx, ctx, e.id, { ...e.values, ...Object.fromEntries(cols.map((c) => [c, v[c]])) }, v);
    return { before };
  }

  async workedOnSince(tx: Tx, firmId: string, id: string, w: { since: Date; batchId: string; created: boolean; values: Record<string, string>; before: Record<string, string | null> | null }): Promise<string | null> {
    const fid = firmScope(firmId).firmId;
    // The person's row is locked for the rest of the undo row's transaction, so no edit lands between this test and the
    // remove or restore (fresh review N1).
    await tx.$queryRaw`select 1 from fo_person where firm_id = ${fid}::uuid and id = ${id}::uuid for update`;
    const p = await tx.foPerson.findFirst({ where: firmScope(fid, { id }), select: { mergedIntoId: true, timeZone: true, givenNames: true, familyName: true, email: true, phone: true, language: true } });
    if (!p) return "gone";
    if (p.mergedIntoId || (await tx.foPerson.count({ where: firmScope(fid, { mergedIntoId: id }) }))) return "merged_since";
    // AG18-PEOPLE (2): the client this batch made is kept while a case uses it (and the person with it).
    if (this.clients && (await this.clients.ofBatch(tx, fid, id, w.batchId))?.inUse) return "client_in_use";
    // By content, not by updated_at (review I1, break F1: a later import's merge and its undo move updated_at without
    // anyone working on the person; an edit during the run has a time before the batch's finish).
    const cur = p as unknown as Record<string, string | null>;
    const touched = w.created ? COLUMNS.some((k) => cur[k] !== (w.values[k] ?? null)) || p.timeZone !== null : filledBy(w.before ?? {}, w.values).some((k) => cur[k] !== w.values[k]);
    if (touched) return "edited_since";
    const after = (at: string | null) => (w.created ? Prisma.sql`` : at ? Prisma.sql` and ${Prisma.raw(`"${at}"`)} > ${w.since}` : null);
    const links = LINKS.map((l) => ({ ...l, cond: after(l.at) })).filter((l) => l.cond !== null)
      .map((l) => Prisma.sql`exists (select 1 from ${Prisma.raw(`"${l.t}"`)} where firm_id = ${fid}::uuid and ${Prisma.raw(`"${l.c}"`)} = ${id}::uuid${l.kind ? Prisma.raw(` and ${l.kind}`) : Prisma.empty}${l.t === "case_client" ? Prisma.sql` and import_batch_id is distinct from ${w.batchId}::uuid` : Prisma.empty}${l.cond!})`);
    const [r] = await tx.$queryRaw<{ linked: boolean; messaged: boolean; consent: boolean }[]>`select (${Prisma.join(links, " or ")}) as linked,
      exists (select 1 from msg_outbox where firm_id = ${fid}::uuid and subject_kind = 'FO_PERSON' and subject_id = ${id}::uuid${after("created_at")!}) as messaged,
      (exists (select 1 from msg_consent where firm_id = ${fid}::uuid and subject_kind = 'FO_PERSON' and subject_id = ${id}::uuid and source_ref is distinct from ${`import:${w.batchId}`}${after("created_at")!})
        or exists (select 1 from msg_consent_withdrawal where firm_id = ${fid}::uuid and subject_kind = 'FO_PERSON' and subject_id = ${id}::uuid${after("created_at")!})) as consent`;
    return r.linked ? "linked_since" : r.messaged ? "messaged_since" : r.consent ? "consent_changed" : null;
  }

  async remove(tx: Tx, ctx: ImportContext, id: string): Promise<void> {
    const firmId = firmScope(ctx.firmId).firmId;
    await this.withdrawBatchConsent(tx, ctx, id);
    if (this.clients) await this.clients.removeOfBatch(tx, ctx, id);
    const n = await tx.foPerson.deleteMany({ where: firmScope(firmId, { id, mergedIntoId: null }) });
    if (n.count !== 1) throw new Error("PersonImportTarget.remove: the person is not there to remove");
    await this.audit.record(tx, { firmId, actor: ctx.actor, action: "front_office.person.import_removed", entity: "fo_person", entityKey: id, summary: "An undone import removed a person it had added.", detail: { foPersonId: id, batchId: ctx.batchId }, before: { imported: true }, after: null });
  }

  async restore(tx: Tx, ctx: ImportContext, id: string, before: Record<string, string | null>, values: Record<string, string>): Promise<void> {
    const firmId = firmScope(ctx.firmId).firmId;
    // Only the fields the merge filled (empty before it, given by the row) and only while they still hold what it wrote:
    // a field the person had, or one someone filled later, is never emptied (review I1).
    const filled = filledBy(before, values);
    if (filled.length) {
      const n = await tx.foPerson.updateMany({ where: firmScope(firmId, { id, mergedIntoId: null, ...Object.fromEntries(filled.map((c) => [c, values[c]])) }), data: Object.fromEntries(filled.map((c) => [c, null])) });
      if (n.count !== 1) throw new Error("PersonImportTarget.restore: the person changed since the import");
      await this.audit.record(tx, { firmId, actor: ctx.actor, action: "front_office.person.import_restored", entity: "fo_person", entityKey: id, summary: `An undone import emptied ${filled.length} field${filled.length === 1 ? "" : "s"} it had filled.`, detail: { foPersonId: id, batchId: ctx.batchId, fields: filled }, before: { fields: filled }, after: Object.fromEntries(filled.map((c) => [c, null])) });
    }
    await this.withdrawBatchConsent(tx, ctx, id);
    if (this.clients) await this.clients.removeOfBatch(tx, ctx, id);
  }

  /** The client a client row makes (AG18-PEOPLE (2)): named after the person, the old number and the file owner resolve() found. */
  private async makeClient(tx: Tx, ctx: ImportContext, personId: string, person: Record<string, string | null>, v: Record<string, string>) {
    if (!this.clients) throw new Error("PersonImportTarget: a client row without the client port");
    const displayName = [person.givenNames, person.familyName].filter(Boolean).join(" ") || person.email || person.phone || "";
    await this.clients.make(tx, ctx, { foPersonId: personId, displayName, oldSystemNumber: v.oldSystemNumber ?? null, fileOwner: v[OWNER_ID] ?? null });
  }

  /** The marketing consent this batch recorded for the person, if still live, is withdrawn (by the undoing staff). */
  private async withdrawBatchConsent(tx: Tx, ctx: ImportContext, personId: string) {
    const live = await tx.msgConsent.count({ where: firmScope(ctx.firmId, { subjectKind: "FO_PERSON" as const, subjectId: personId, sourceRef: `import:${ctx.batchId}`, withdrawnAt: null }) });
    if (live) await this.consent.withdraw(tx, { firmId: ctx.firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", via: "STAFF", by: ctx.actor });
  }

  private async recordConsent(tx: Tx, ctx: ImportContext, personId: string) {
    if (!ctx.declared) throw new Error("PersonImportTarget: consent without the importer's declaration");   // the engine refuses earlier
    await this.consent.record(tx, { firmId: ctx.firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", basis: "IMPORT_DECLARED", source: "IMPORT_DECLARED", sourceRef: `import:${ctx.batchId}`, evidenceRef: ctx.sourceName.slice(0, 200), recordedKind: "USER", recordedBy: ctx.actor });
  }
}
