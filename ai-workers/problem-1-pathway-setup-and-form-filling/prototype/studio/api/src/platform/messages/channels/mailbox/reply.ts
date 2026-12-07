// PF-19mi part 2 (R1.52, map row 52; AG-10-9, AG-10-62 rule 3, AG-10-68 rule 7, AG-10-69, SA-11-37): email out from a
// connected mailbox, through MessagePort (the one outbox, its stored file, its idempotency and the consent gate).
//  * reply(ctx, emailId, {text, removeCc, idempotencyKey}): from the mailbox the email belongs to (AG-10-62 rule 3: "A
//    reply goes out from the address the original arrived at"), to its sender (for one we sent: its first recipient),
//    Cc every other outside address on it, To and Cc, less any the person removes (AG-10-9: "reply-all for external
//    addresses; staff MAY remove any of them"); the firm's own addresses (its mailboxes, its staff) never. In-Reply-To
//    is its Message-ID; References its own chain, then its Message-ID; the provider's thread is kept. Class
//    TRANSACTIONAL: it answers the person's own email and names no person record (an address can be anyone's), so the
//    gate checks the suppression list for the To and every Cc (a SERVICE email needs no consent either, AG-2-83 rule 3;
//    the reading is Unconfirmed: no counsel).
//  * compose(ctx, mailboxId, {to, person, class, subject, text, idempotencyKey}): a new email from a mailbox; the gate
//    judges its class (MARKETING needs the person's express consent, so without it the message is SUPPRESSED, never sent).
// Who may send: a personal mailbox only its owner (Lead 44 on #5482, answer 3: "This email came to a colleague's own
// mailbox.", never sent from the firm's address instead); a firm mailbox needs agent/communication:send-email. An email
// the person may not see at all (another firm's, an unfiled one in a colleague's own mailbox, an unfiled firm one without
// the Unmatched key) answers the one not-found. Each send writes one audit line of ids only (never a subject, a body or
// an address, SA-11-37).
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../../../ports/audit.ts";
import { Subject, MessageClass, normaliseAddress } from "../../../../../../ports/consent.ts";
import { mailAddress } from "../../../../../../ports/mail-match.ts";
import { MessageIdHeader, ProviderId } from "../../../../../../ports/mailbox.ts";
import { MailboxVia, MessageRefused, MessageRepeated, type MessagePort, type SendResult } from "../../../../../../ports/messages.ts";
import type { Db } from "../../../../core.ts";
import { firmScope, withFirm } from "../../../firm-scope.ts";
import { problem, type StaffContext } from "../../../identity/keys.ts";
import { parseInput } from "../../../http/input.ts";
import { firmAddresses, isFirmAddress } from "../../mailbox/sync/sync.ts";
import { RESOLVE_UNMATCHED_KEY } from "../../mailbox/sync/unmatched.ts";

type Tx = Prisma.TransactionClient;
type ViaIn = z.input<typeof MailboxVia>;
export const SEND_EMAIL_KEY = "agent/communication:send-email";
export const MAIL_SENT = "mail.sent";
/** The concept's words (PF-19ms BR-9, Lead 44 on #5482 answer 3). */
export const COLLEAGUE_MAILBOX = "This email came to a colleague's own mailbox.";
export const NO_SEND_KEY = "Your role can't send emails — ask a colleague.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const Key = z.string().trim().min(1).max(100);
const Address = z.string().min(3).max(320);
export const ReplyBody = z.strictObject({ text: z.string().min(1).max(100_000), removeCc: z.array(Address).max(50).default([]), idempotencyKey: Key });
export const ComposeBody = z.strictObject({ to: Address, person: Subject.optional(), class: MessageClass, subject: z.string().trim().min(1).max(200), text: z.string().min(1).max(100_000), idempotencyKey: Key })
  .refine((b) => b.person !== undefined || b.class === "TRANSACTIONAL", { path: ["person"], message: "a service or marketing email names the person it is to (consent is theirs)" });
export type SentAsMailbox = SendResult & { to: string; cc: string[] };

const notFound = (): never => problem(404, "Not found", "No such email.", { code: "NOT_FOUND" });
const mailboxNotFound = (): never => problem(404, "Not found", "No such mailbox.", { code: "NOT_FOUND" });
const kept = (a: string): string | null => { try { return normaliseAddress("EMAIL", a); } catch { return null; } };

type Box = { id: string; ownerStaffId: string | null; status: string };

export class MailboxReplies {
  constructor(private readonly d: { db: Db; messages: MessagePort<Tx>; audit: AuditPort<Tx> }) {}

  /** May this person send as this mailbox? A colleague's own mailbox and a missing key are refused in words. */
  private mayUse(ctx: StaffContext, m: Box): void {
    if (m.ownerStaffId !== null && m.ownerStaffId !== ctx.staffId) problem(403, "Not your mailbox", COLLEAGUE_MAILBOX, { code: "COLLEAGUE_MAILBOX" });
    if (m.ownerStaffId === null && !ctx.keys.includes(SEND_EMAIL_KEY)) problem(403, "Not allowed", NO_SEND_KEY, { code: "FORBIDDEN" });
    if (m.status !== "CONNECTED") problem(409, "Mailbox not connected", "This mailbox is not connected. Connect it again, then send.", { code: "MAILBOX_NOT_CONNECTED" });
  }

  async reply(ctx: StaffContext, emailId: string, body: unknown): Promise<SentAsMailbox> {
    if (!UUID.test(emailId)) return notFound();   // a bad id is 404 before the body is read (PF-28)
    const b = parseInput(ReplyBody, body ?? {});
    return withFirm(ctx.firmId, async () => {
      const e = await this.d.db.msgEmail.findFirst({ where: firmScope(ctx.firmId, { id: emailId.toLowerCase() }),
        select: { id: true, direction: true, rfcMessageId: true, references: true, threadKey: true, fromAddress: true, toAddresses: true, ccAddresses: true, subject: true, filedId: true,
          mailbox: { select: { id: true, ownerStaffId: true, status: true } } } });
      if (!e) return notFound();
      // What the person may not see is not found (AG-10-69: unfiled personal mail is never shown to anyone else).
      const colleagues = e.mailbox.ownerStaffId !== null && e.mailbox.ownerStaffId !== ctx.staffId;
      if (e.filedId === null && (colleagues || (e.mailbox.ownerStaffId === null && !ctx.keys.includes(RESOLVE_UNMATCHED_KEY)))) return notFound();
      this.mayUse(ctx, e.mailbox);
      const own = await firmAddresses(this.d.db, ctx.firmId);
      const outside = (a: string) => { const k = kept(mailAddress(a) ?? ""); return k && !isFirmAddress(own, k) ? k : null; };
      const to = outside(e.direction === "INBOUND" ? e.fromAddress : (e.toAddresses[0] ?? ""));
      if (!to) problem(422, "No one to reply to", "This email has no outside address to reply to.", { code: "NO_RECIPIENT" });
      const removed = new Set(b.removeCc.map((a) => kept(a)).filter((a): a is string => !!a));
      const cc = [...new Set([...e.toAddresses, ...e.ccAddresses].map(outside).filter((a): a is string => !!a))].filter((a) => a !== to && !removed.has(a));
      const rfc = e.rfcMessageId && MessageIdHeader.safeParse(e.rfcMessageId).success ? e.rfcMessageId : null;
      const references = [...new Set([...e.references, ...(rfc ? [rfc] : [])].filter((r) => MessageIdHeader.safeParse(r).success))].slice(-50);
      // eslint-disable-next-line no-control-regex -- control characters are what this removes (a subject goes on one line)
      const base = (e.subject ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").trim();
      const subject = (/^re:/i.test(base) ? base : `Re: ${base}`).trim().slice(0, 200);
      const via: ViaIn = { mailboxId: e.mailbox.id, cc, references,
        ...(rfc ? { inReplyTo: rfc } : {}), ...(ProviderId.safeParse(e.threadKey).success ? { threadKey: e.threadKey } : {}) };
      return this.sendAs(ctx, { address: to!, class: "TRANSACTIONAL", subject, text: b.text, idempotencyKey: `mailbox-reply:${ctx.staffId}:${b.idempotencyKey}`, via, replyTo: e.id });
    });
  }

  async compose(ctx: StaffContext, mailboxId: string, body: unknown): Promise<SentAsMailbox> {
    if (!UUID.test(mailboxId)) return mailboxNotFound();
    const b = parseInput(ComposeBody, body ?? {});
    return withFirm(ctx.firmId, async () => {
      const m = await this.d.db.msgMailbox.findFirst({ where: firmScope(ctx.firmId, { id: mailboxId.toLowerCase() }), select: { id: true, ownerStaffId: true, status: true } });
      // A colleague's own mailbox is not shown to anyone else at all: not found.
      if (!m || (m.ownerStaffId !== null && m.ownerStaffId !== ctx.staffId)) return mailboxNotFound();
      this.mayUse(ctx, m);
      const to = kept(b.to);
      if (!to) problem(422, "Not an email address", "The To address is not an email address.", { code: "NO_RECIPIENT" });
      return this.sendAs(ctx, { address: to!, person: b.person, class: b.class, subject: b.subject, text: b.text, idempotencyKey: `mailbox-send:${ctx.staffId}:${b.idempotencyKey}`, via: { mailboxId: m.id }, replyTo: null });
    });
  }

  /** One message through the outbox in one transaction (a concurrent first send with the key: run again, which answers
   *  it), its audit line in the same transaction, then dispatch. */
  private async sendAs(ctx: StaffContext, s: { address: string; person?: z.output<typeof Subject>; class: z.output<typeof MessageClass>; subject: string; text: string; idempotencyKey: string; via: ViaIn; replyTo: string | null }): Promise<SentAsMailbox> {
    const once = () => this.d.db.$transaction(async (tx) => {
      const r = await this.d.messages.send(tx, { firmId: ctx.firmId, ...(s.person ? { person: s.person } : {}), channel: "EMAIL", class: s.class, address: s.address,
        content: { subject: s.subject, text: s.text }, idempotencyKey: s.idempotencyKey, mailbox: s.via });
      if (!r.repeated) await this.d.audit.record(tx, { firmId: ctx.firmId, actor: `staff:${ctx.staffId}`, action: MAIL_SENT, entity: "msg_outbox", entityKey: r.outboxId,
        summary: `An email was ${s.replyTo ? "sent as a reply" : "sent"} from a connected mailbox (${r.state === "QUEUED" ? "queued" : "stopped by the consent gate"}).`,
        detail: { mailboxId: s.via.mailboxId, replyTo: s.replyTo, class: s.class, state: r.state, cc: (s.via.cc ?? []).length }, before: null, after: null });
      return r;
    }, { isolationLevel: "RepeatableRead" });
    let r: SendResult;
    try { r = await once(); }
    catch (e) {
      if (e instanceof MessageRepeated) r = await once();
      else if (e instanceof MessageRefused) problem(422, "Cannot send", e.message, { code: "REFUSED" });
      else throw e;
    }
    if (r!.state === "QUEUED" && !r!.repeated) await this.d.messages.dispatch(ctx.firmId, [r!.outboxId]);
    return { ...r!, to: s.address, cc: [...new Set((s.via.cc ?? []).map((a) => kept(a)).filter((a): a is string => !!a))] };
  }
}

