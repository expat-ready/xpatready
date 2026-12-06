// PF-19mi part 1 (R1.52; AG-10-12, AG-10-69 rule 4, SA-11-39): the Unmatched inbox's service (PF-19ms draws it).
//  * who sees an entry: a firm mailbox's entries need agent/communication:resolve-unmatched (AG-10-10 §8; Owner, Admin,
//    Case manager); a personal mailbox's entries are its owner's only, whatever their keys ("unfiled personal mail is
//    never shown to anyone else", AG-10-69). Anyone else asking for an entry gets the one not-found;
//  * link: files the email to one real record of the firm (the module that owns its kind says so), by STAFF, in one
//    action; with `learnAddress` ("Add this address to [record]?" accepted) the sender's address is kept
//    (msg_address_link), so the next email from it files itself; never the firm's own mailbox address;
//  * linking writes one audit line of the one event type for linking, moving and un-filing, `mail.refiled` (SA-11-39's
//    MAIL_REFILED, "name proposed; build confirms"), with ids only: never a subject, a body or an address (SA-11-37).
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../../../ports/audit.ts";
import { mailAddress, MailRecord, type MailMatchRegistry } from "../../../../../../ports/mail-match.ts";
import { MailboxAddress } from "../../../../../../ports/mailbox.ts";
import type { Db } from "../../../../core.ts";
import { firmScope, withFirm } from "../../../firm-scope.ts";
import { problem, type StaffContext } from "../../../identity/keys.ts";
import { parseInput } from "../../../http/input.ts";

type Tx = Prisma.TransactionClient;
export const RESOLVE_UNMATCHED_KEY = "agent/communication:resolve-unmatched";
export const REFILED = "mail.refiled";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LinkBody = z.strictObject({ record: MailRecord, learnAddress: z.boolean().default(false) });

export type UnmatchedView = { id: string; emailId: string; mailbox: "FIRM" | "PERSONAL"; from: string; subject: string | null; sentAt: string; suggestions: MailRecord[] };
const notFound = (): never => problem(404, "Not found", "No such email in your Unmatched inbox.", { code: "NOT_FOUND" });

export class UnmatchedInbox {
  constructor(private readonly d: { db: Db; audit: AuditPort<Tx>; match: MailMatchRegistry; now?: () => Date }) {}
  private now() { return (this.d.now ?? (() => new Date()))(); }
  /** The mailboxes whose entries this person may see. */
  private seen(ctx: StaffContext): Prisma.MsgMailboxWhereInput {
    return { OR: [{ ownerStaffId: ctx.staffId }, ...(ctx.keys.includes(RESOLVE_UNMATCHED_KEY) ? [{ ownerStaffId: null }] : [])] };
  }

  /** Open entries this person may see, newest first. */
  async list(ctx: StaffContext): Promise<UnmatchedView[]> {
    return withFirm(ctx.firmId, async () => {
      const rows = await this.d.db.msgUnmatched.findMany({ where: firmScope(ctx.firmId, { state: "OPEN" as const, email: { mailbox: this.seen(ctx) } }), orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 200,
        select: { id: true, suggestions: true, email: { select: { id: true, fromAddress: true, subject: true, sentAt: true, mailbox: { select: { ownerStaffId: true } } } } } });
      return rows.map((u) => ({ id: u.id, emailId: u.email.id, mailbox: u.email.mailbox.ownerStaffId ? "PERSONAL" as const : "FIRM" as const, from: u.email.fromAddress, subject: u.email.subject, sentAt: u.email.sentAt.toISOString(),
        suggestions: z.array(MailRecord).catch([]).parse(u.suggestions) }));
    });
  }

  /** Files the entry's email to `record` in one action; optionally learns the sender's address for it. */
  async link(ctx: StaffContext, id: string, body: unknown): Promise<{ linked: true; learned: boolean }> {
    const { record, learnAddress } = parseInput(LinkBody, body ?? {});
    if (!UUID.test(id)) return notFound();
    return withFirm(ctx.firmId, async () => {
      const u = await this.d.db.msgUnmatched.findFirst({ where: firmScope(ctx.firmId, { id: id.toLowerCase(), email: { mailbox: this.seen(ctx) } }),
        select: { id: true, state: true, email: { select: { id: true, fromAddress: true } } } });
      if (!u) return notFound();
      if (u.state !== "OPEN") problem(409, "Already resolved", "This email was already linked or dismissed.", { code: "RESOLVED" });
      const owner = this.d.match.ownerOf(record.kind);
      if (!owner || !(await owner.exists(ctx.firmId, record))) problem(404, "Not found", "No such record in your firm.", { code: "RECORD_NOT_FOUND" });
      const own = new Set((await this.d.db.msgMailbox.findMany({ where: firmScope(ctx.firmId, {}), select: { address: true } })).map((x) => x.address));
      const address = mailAddress(u!.email.fromAddress);
      // Only an address msg_address_link can hold (plain ASCII, review r1 nit 3); any other is not learned, never a 500.
      const learn = learnAddress && !!address && MailboxAddress.safeParse(address).success && !own.has(address);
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
}
