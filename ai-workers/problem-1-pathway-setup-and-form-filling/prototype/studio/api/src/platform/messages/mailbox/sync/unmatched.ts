// PF-19mi part 1 (R1.52; AG-10-12, AG-10-69 rule 4, SA-11-39): the Unmatched inbox's service (PF-19ms draws it).
//  * who sees an entry: a firm mailbox's entries need agent/communication:resolve-unmatched (AG-10-10 §8; Owner, Admin,
//    Case manager); a personal mailbox's entries are its owner's only, whatever their keys ("unfiled personal mail is
//    never shown to anyone else", AG-10-69). Anyone else asking for an entry gets the one not-found;
//  * link: files the email to one real record of the firm (the module that owns its kind says so), by STAFF, in one
//    action; with `learnAddress` ("Add this address to [record]?" accepted) the sender's address is kept
//    (msg_address_link), so the next email from it files itself; never the firm's own mailbox address;
//  * PF-19ms (R1.52; challenge M3, M4, M7): the list shows its total and pages (PAGE at a time, a cursor, never a silent
//    cap), each entry names the mailbox it came through, masked ("via ••••@firm.example"), and its suggestions only as
//    records the person may open (MailMatchRegistry.visible: the owning module's own read rule), with their labels and how
//    many more there are; Link needs agent/communication:resolve-unmatched for every entry, one's own personal ones too
//    (AG-10-68 rule 7: filing follows the role's normal permissions), and a record the person may open;
//  * linking writes one audit line of the one event type for linking, moving and un-filing, `mail.refiled` (SA-11-39's
//    MAIL_REFILED, "name proposed; build confirms"), with ids only: never a subject, a body or an address (SA-11-37).
// Part 3 (SA-11-39, AG16-44: "a rule-based filing can be reversed with Un-file or corrected with Move"):
//  * move: a filed email goes to another real record of the firm, by STAFF; one mail.refiled line, action move, from and
//    to, and the rule it was filed by ("by-hand" when a person filed it);
//  * un-file: a filed email leaves its record and returns to Unmatched (an OPEN entry with the suggestions it had); one
//    mail.refiled line, action unfile, to none. A resolved entry never re-opens (msg_unmatched's trigger), so its row
//    goes and a new OPEN one takes its place in the same transaction; who linked it stays in its audit line. Un-filing an
//    email that is not filed (twice) → 409 NOT_FILED, nothing written;
//  * who may (Lead 48's ruling, with Lead 55's on question 8): agent/communication:resolve-unmatched for every email, as
//    Link (else 403 NOT_ALLOWED); then a firm mailbox's email, or a personal mailbox's only by its owner; anyone else → the
//    one 404. And (AG-10-83 §8 "plus access to both records"; rule 7 "the role's
//    normal permissions"; breaker r1 M1, Lead 53): the person may open the record it is filed to (Move, Un-file) and
//    the target (Move), asked of the module that owns each kind (MailMatchRegistry.visible, PF-19ms's one read rule; a kind no module owns → nobody may). The filed-to
//    record not openable → the email's own 404; the target not openable → RECORD_NOT_FOUND, as a record of no firm.
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../../../ports/audit.ts";
import { mailAddress, MailRecord, MailRecordKind, type MailMatchRegistry, type MailRecordLabel } from "../../../../../../ports/mail-match.ts";
import { MailboxAddress } from "../../../../../../ports/mailbox.ts";
import { firmAddresses, isFirmAddress } from "./sync.ts";
import { maskMailbox } from "../connections.ts";
import type { Db } from "../../../../core.ts";
import { firmScope, withFirm } from "../../../firm-scope.ts";
import { forbidden, problem, type StaffContext } from "../../../identity/keys.ts";
import { parseInput } from "../../../http/input.ts";

type Tx = Prisma.TransactionClient;
export const RESOLVE_UNMATCHED_KEY = "agent/communication:resolve-unmatched";
export const REFILED = "mail.refiled";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LinkBody = z.strictObject({ record: MailRecord, learnAddress: z.boolean().default(false) });
// R1.52-F3b (#6107 breaker N1, LR-133): `from` is the record the screen saw the email on; when the email is no longer
// filed there (someone moved or un-filed it since the page was opened) the route answers 409 CHANGED and writes nothing.
// Without `from`, today's behaviour: from wherever it is now.
export const MoveBody = z.strictObject({ record: MailRecord, from: MailRecord.optional() });
// Un-file takes no body: its `from` is the query's fromKind and fromId (both or neither), so the route has no all-optional
// body whose empty form would reach the email lookup before the input is judged (PF-28's "missing" probe).
export const UnfileQuery = z.strictObject({ fromKind: MailRecordKind.optional(), fromId: MailRecord.shape.id.optional() })
  .superRefine((q, c) => { if (!q.fromKind !== !q.fromId) c.addIssue({ code: "custom", path: [q.fromKind ? "fromId" : "fromKind"], message: "Give both fromKind and fromId, or neither." }); });
/** The rule field of a move or un-file line for an email a person filed (SA-11-39 edge case "by hand"). */
export const BY_HAND = "by-hand";
/** PF-19ms: entries per page (Sample). */
export const PAGE = 50;
/** PF-28: the list's query; a cursor is the last entry's own (created, id), as the list gave it. */
export const ListQuery = z.strictObject({ cursor: z.string().max(200).regex(/^[A-Za-z0-9_-]+$/, "a cursor from the list").optional() });
const encodeCursor = (at: Date, id: string) => Buffer.from(`${at.toISOString()}|${id}`, "utf8").toString("base64url");
function decodeCursor(c: string): { at: Date; id: string } | null {
  const [iso, id] = Buffer.from(c, "base64url").toString("utf8").split("|");
  const at = new Date(iso ?? "");
  return Number.isNaN(at.getTime()) || !id || !UUID.test(id) ? null : { at, id: id.toLowerCase() };
}

export type UnmatchedView = { id: string; emailId: string; mailbox: "FIRM" | "PERSONAL"; via: string; from: string; subject: string | null; sentAt: string;
  /** The suggested records this person may open, labelled; `moreSuggestions` counts the rest they may open beyond the shown ones. */
  suggestions: MailRecordLabel[]; moreSuggestions: number };
export type UnmatchedPage = { total: number; items: UnmatchedView[]; next: string | null; canLink: boolean };
/** Suggestions shown per entry (msg_unmatched keeps at most 20, MAX_SUGGESTIONS; #5432 question 6). */
export const SHOWN_SUGGESTIONS = 20;
const notFound = (): never => problem(404, "Not found", "No such email in your Unmatched inbox.", { code: "NOT_FOUND" });
const noEmail = (): never => problem(404, "Not found", "No such email.", { code: "NOT_FOUND" });
const changed = (): never => problem(409, "Changed", "This email's filing changed meanwhile. Reload and try again.", { code: "CHANGED" });
const notFiled = (): never => problem(409, "Not filed", "This email is not filed to a record. Link it from Unmatched instead.", { code: "NOT_FILED" });

export class UnmatchedInbox {
  constructor(private readonly d: { db: Db; audit: AuditPort<Tx>; match: MailMatchRegistry; now?: () => Date }) {}
  private now() { return (this.d.now ?? (() => new Date()))(); }
  /** The mailboxes whose entries this person may see. */
  private seen(ctx: StaffContext): Prisma.MsgMailboxWhereInput {
    return { OR: [{ ownerStaffId: ctx.staffId }, ...(ctx.keys.includes(RESOLVE_UNMATCHED_KEY) ? [{ ownerStaffId: null }] : [])] };
  }

  /** Open entries this person may see, newest first, a page at a time, with the total. */
  async list(ctx: StaffContext, query: unknown = {}): Promise<UnmatchedPage> {
    const { cursor } = parseInput(ListQuery, query ?? {});
    const after = cursor ? decodeCursor(cursor) : null;
    if (cursor && !after) problem(422, "Check the list", "That page of the list is not valid: open Unmatched again.", { code: "BAD_CURSOR", fields: { cursor: "Open Unmatched again." } });
    return withFirm(ctx.firmId, async () => {
      const where = { state: "OPEN" as const, email: { mailbox: this.seen(ctx) } };
      const [total, rows] = await Promise.all([
        this.d.db.msgUnmatched.count({ where: firmScope(ctx.firmId, where) }),
        this.d.db.msgUnmatched.findMany({ where: firmScope(ctx.firmId, { ...where, ...(after ? { OR: [{ createdAt: { lt: after.at } }, { createdAt: after.at, id: { gt: after.id } }] } : {}) }),
          orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: PAGE + 1,
          select: { id: true, createdAt: true, suggestions: true, email: { select: { id: true, fromAddress: true, subject: true, sentAt: true, mailbox: { select: { ownerStaffId: true, address: true } } } } } }),
      ]);
      const page = rows.slice(0, PAGE);
      const viewer = { firmId: ctx.firmId, staffId: ctx.staffId, keys: ctx.keys };
      const items: UnmatchedView[] = [];
      for (const u of page) {
        const seen = await this.d.match.visible(viewer, z.array(MailRecord).catch([]).parse(u.suggestions));
        items.push({ id: u.id, emailId: u.email.id, mailbox: u.email.mailbox.ownerStaffId ? "PERSONAL" : "FIRM", via: maskMailbox(u.email.mailbox.address), from: u.email.fromAddress, subject: u.email.subject, sentAt: u.email.sentAt.toISOString(),
          suggestions: seen.slice(0, SHOWN_SUGGESTIONS), moreSuggestions: Math.max(0, seen.length - SHOWN_SUGGESTIONS) });
      }
      const last = page.at(-1);
      return { total, items, next: rows.length > PAGE && last ? encodeCursor(last.createdAt, last.id) : null, canLink: ctx.keys.includes(RESOLVE_UNMATCHED_KEY) };
    });
  }

  /** Files the entry's email to `record` in one action; optionally learns the sender's address for it. */
  async link(ctx: StaffContext, id: string, body: unknown): Promise<{ linked: true; learned: boolean }> {
    if (!UUID.test(id)) return notFound();   // PF-28: a malformed id is the one 404, before the body
    const { record, learnAddress } = parseInput(LinkBody, body ?? {});
    // PF-19ms (challenge M4): filing follows the role's permissions, for one's own personal entries too.
    if (!ctx.keys.includes(RESOLVE_UNMATCHED_KEY)) forbidden("Your role can't file emails — ask a colleague.");
    return withFirm(ctx.firmId, async () => {
      const u = await this.d.db.msgUnmatched.findFirst({ where: firmScope(ctx.firmId, { id: id.toLowerCase(), email: { mailbox: this.seen(ctx) } }),
        select: { id: true, state: true, email: { select: { id: true, fromAddress: true } } } });
      if (!u) return notFound();
      if (u.state !== "OPEN") problem(409, "Already resolved", "This email was already linked or dismissed.", { code: "RESOLVED" });
      const owner = this.d.match.ownerOf(record.kind);
      // PF-19ms (challenge M3): a record the person may open (the owning module's own read rule), else the same not-found.
      if (!owner || !(await owner.exists(ctx.firmId, record)) || !(await this.d.match.visible({ firmId: ctx.firmId, staffId: ctx.staffId, keys: ctx.keys }, [record])).length)
        problem(404, "Not found", "No such record in your firm.", { code: "RECORD_NOT_FOUND" });
      const own = await firmAddresses(this.d.db, ctx.firmId);
      const address = mailAddress(u!.email.fromAddress);
      // Only an address msg_address_link can hold (plain ASCII, review r1 nit 3); any other is not learned, never a 500.
      const learn = learnAddress && !!address && MailboxAddress.safeParse(address).success && !isFirmAddress(own, address);
      const actor = `staff:${ctx.staffId}`, at = this.now();
      await this.d.db.$transaction(async (tx) => {
        const n = await tx.msgUnmatched.updateMany({ where: firmScope(ctx.firmId, { id: u!.id, state: "OPEN" as const }), data: { state: "LINKED", resolvedBy: actor, resolvedAt: at } });
        if (!n.count) problem(409, "Already resolved", "This email was already linked or dismissed.", { code: "RESOLVED" });
        await tx.msgEmail.updateMany({ where: firmScope(ctx.firmId, { id: u!.email.id }), data: { filedKind: record.kind, filedId: record.id, filedBy: "STAFF", filedRule: null, filedAt: at } });
        if (learn) await tx.msgAddressLink.createMany({ data: [{ firmId: ctx.firmId, address: address!, recordKind: record.kind, recordId: record.id, createdBy: actor }], skipDuplicates: true });
        await this.d.audit.record(tx, { firmId: ctx.firmId, actor, action: REFILED, entity: "msg_email", entityKey: u!.email.id,
          summary: `An email was linked from Unmatched to a record${learn ? "; its sender's address will file to it from now on" : ""}.`,
          detail: { action: "link", fromKind: null, fromId: null, toKind: record.kind, toId: record.id, learned: learn }, before: { filed: null }, after: { kind: record.kind, id: record.id } });
      });
      return { linked: true as const, learned: learn };
    });
  }

  /** A filed email this person may change (Link's rule: the key; then a firm mailbox's, or a personal one its owner's). */
  private async filedEmail(ctx: StaffContext, id: string) {
    if (typeof id !== "string" || !UUID.test(id)) return noEmail();
    // Lead 55's ruling on #5692 (question 8): Move and Un-file follow Link (PF-19ms challenge M4, AG-10-68 rule 7): the key
    // for every email, one's own personal ones too; then still only a firm mailbox's or one's own personal one (seen).
    if (!ctx.keys.includes(RESOLVE_UNMATCHED_KEY)) forbidden("Your role can't file emails — ask a colleague.");
    const e = await this.d.db.msgEmail.findFirst({ where: firmScope(ctx.firmId, { id: id.toLowerCase(), mailbox: this.seen(ctx) }),
      select: { id: true, filedKind: true, filedId: true, filedRule: true, filedBy: true, unmatched: { select: { id: true, suggestions: true } } } });
    if (!e) return noEmail();
    if (!e.filedKind || !e.filedId) return notFiled();
    // Breaker r1 M1: an email filed to a record this person may not open is not theirs to see or change.
    if (!(await this.mayOpen(ctx, { kind: e.filedKind, id: e.filedId }))) return noEmail();
    return { ...e, filedKind: e.filedKind, filedId: e.filedId };
  }

  /** Whether the email is filed to `from` (R1.52-F3b: the record the caller saw it on). */
  private filedAt(e: { filedKind: string; filedId: string }, from: MailRecord): boolean {
    return e.filedKind === from.kind && e.filedId.toLowerCase() === from.id.toLowerCase();
  }

  /** Whether this person may open the record now, by the read rule of the module that owns its kind (fail closed). */
  private async mayOpen(ctx: StaffContext, record: MailRecord): Promise<boolean> {
    const seen = await this.d.match.visible({ firmId: ctx.firmId, staffId: ctx.staffId, keys: ctx.keys }, [record]);
    return seen.some((v) => v.record.kind === record.kind && v.record.id === record.id);
  }

  /** Moves a filed email to another record of the firm (SA-11-39 rule 1, action move). */
  async move(ctx: StaffContext, id: string, body: unknown): Promise<{ moved: true }> {
    if (typeof id !== "string" || !UUID.test(id)) return noEmail();   // PF-28: a malformed id is the one 404, before the body
    const { record, from } = parseInput(MoveBody, body ?? {});
    return withFirm(ctx.firmId, async () => {
      const e = await this.filedEmail(ctx, id);
      if (from && !this.filedAt(e, from)) changed();
      if (e.filedKind === record.kind && e.filedId === record.id) problem(409, "Already there", "This email is already filed to that record.", { code: "SAME_RECORD" });
      const owner = this.d.match.ownerOf(record.kind);
      if (!owner || !(await owner.exists(ctx.firmId, record)) || !(await this.mayOpen(ctx, record))) problem(404, "Not found", "No such record in your firm.", { code: "RECORD_NOT_FOUND" });
      const actor = `staff:${ctx.staffId}`, at = this.now();
      await this.d.db.$transaction(async (tx) => {
        // Only from where it was read: a change by someone else in between is a 409, never a silent overwrite.
        const n = await tx.msgEmail.updateMany({ where: firmScope(ctx.firmId, { id: e.id, filedKind: e.filedKind, filedId: e.filedId }), data: { filedKind: record.kind, filedId: record.id, filedBy: "STAFF", filedRule: null, filedAt: at } });
        if (!n.count) changed();
        await this.d.audit.record(tx, { firmId: ctx.firmId, actor, action: REFILED, entity: "msg_email", entityKey: e.id, summary: "An email was moved to another record.",
          detail: { action: "move", fromKind: e.filedKind, fromId: e.filedId, toKind: record.kind, toId: record.id, rule: e.filedRule ?? BY_HAND },
          before: { kind: e.filedKind, id: e.filedId }, after: { kind: record.kind, id: record.id } });
      });
      return { moved: true as const };
    });
  }

  /** Un-files a filed email: it leaves its record and returns to Unmatched (SA-11-39 rules 1 and 3, action unfile). */
  async unfile(ctx: StaffContext, id: string, query?: unknown): Promise<{ unfiled: true; unmatchedId: string }> {
    if (typeof id !== "string" || !UUID.test(id)) return noEmail();   // PF-28: a malformed id is the one 404, before the query
    const q = parseInput(UnfileQuery, query ?? {});
    const from = q.fromKind && q.fromId ? { kind: q.fromKind, id: q.fromId } : undefined;
    return withFirm(ctx.firmId, async () => {
      const e = await this.filedEmail(ctx, id);
      if (from && !this.filedAt(e, from)) changed();
      const actor = `staff:${ctx.staffId}`, suggestions = z.array(MailRecord).catch([]).parse(e.unmatched?.suggestions ?? []);
      const unmatchedId = await this.d.db.$transaction(async (tx) => {
        const n = await tx.msgEmail.updateMany({ where: firmScope(ctx.firmId, { id: e.id, filedKind: e.filedKind, filedId: e.filedId }), data: { filedKind: null, filedId: null, filedBy: null, filedRule: null, filedAt: null } });
        // Someone else moved it meanwhile → CHANGED (review r1 N2); un-filed meanwhile → NOT_FILED.
        if (!n.count) return (await tx.msgEmail.count({ where: firmScope(ctx.firmId, { id: e.id, filedId: { not: null } }) })) ? changed() : notFiled();
        // By the email, not an id read before (review r1 N1): an entry made since by another un-file and resolved again goes too.
        await tx.msgUnmatched.deleteMany({ where: firmScope(ctx.firmId, { emailId: e.id, state: { not: "OPEN" as const } }) });
        const u = await tx.msgUnmatched.create({ data: { firmId: ctx.firmId, emailId: e.id, suggestions }, select: { id: true } });
        await this.d.audit.record(tx, { firmId: ctx.firmId, actor, action: REFILED, entity: "msg_email", entityKey: e.id, summary: "An email was un-filed; it is back in Unmatched.",
          detail: { action: "unfile", fromKind: e.filedKind, fromId: e.filedId, toKind: null, toId: null, rule: e.filedRule ?? BY_HAND },
          before: { kind: e.filedKind, id: e.filedId }, after: { filed: null } });
        return u.id;
      });
      return { unfiled: true as const, unmatchedId };
    });
  }
}
