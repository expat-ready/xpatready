// PF-19mi part 1 (R1.52, map row 52; AG-10-10, AG-10-12, AG-10-62 rule 1, AG-10-69 rule 4, SA-11-37): bringing a
// connected mailbox's new email in and filing it. One run per firm (a JobPort job with the firm's id, every 5 minutes,
// Sample) reads each CONNECTED mailbox of that firm from its provider cursor (MailboxPort.listChanges), at most
// MAX_PAGES pages a run, and for each new message:
//  * skips it when (firm, mailbox, provider message id) is already a row: fetched twice → one row (the unique index
//    decides two runs at once);
//  * files it by thread first: In-Reply-To names an email of this firm already filed, or the provider thread of this
//    mailbox holds one → that record, even from a new address (AG-10-10 rule 1);
//  * else pools the registered matchers' candidates (ports/mail-match.ts) and the firm's learned addresses
//    (msg_address_link, "learned-address"): one record → filed; several → Unmatched with each suggested; none →
//    Unmatched for a firm mailbox, and not brought in or stored at all for a personal one (AG-10-69 rule 4); an
//    Unmatched entry of a personal mailbox is listed to its owner only (unmatched.ts);
//  * stores the plain-text body through FilesPort (msg_email.body_file_key) and one msg_email row, its Unmatched entry
//    and one audit line of ids and the rule name only, in one transaction.
// Matching compares whole addresses (never a domain) and leaves out the firm's own connected mailboxes. Nothing here puts
// a subject, a body, an address or a record id in a log line (SA-11-37; PF-23): the run logs counts and codes only.
// The run works as the job's firm only (withFirm, firmScope): firm A's run never reads or files into firm B.
// Part 3 (AG-10-11, AG-10-69): an inbound email filed by rule tells the record's owner (the owning module's matcher says
// who and which notification its rung sends, MailMatcher.owner: lead-replied for a lead or prospect, AG-10-69 rule 9) in
// the same transaction, only when it came to a mailbox that is not that owner's own (rule 7: a firm mailbox is nobody's
// own, except in a one-user firm, where every mailbox is that user's); an email we sent, an Unmatched one or an
// Unassigned record tells nobody.
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../../../ports/audit.ts";
import type { FilesPort } from "../../../../../../ports/files.ts";
import type { JobPort, JobRun } from "../../../../../../ports/jobs.ts";
import { NotificationItem, NotificationKindSchema, type NotificationKind, type NotificationPort } from "../../../../../../ports/notifications.ts";
import { decide, mailAddress, MailRecord, type MailCandidate, type MailDecision, type MailMatcher, type MailMatchRegistry } from "../../../../../../ports/mail-match.ts";
import { MailboxRefused, mailboxTokensFromPlain, mailboxTokensToPlain, type MailboxConn, type MailboxMessage, type MailboxPort } from "../../../../../../ports/mailbox.ts";
import { SecretRefused, type SecretBoxPort, type SecretOwner } from "../../../../../../ports/secret-box.ts";
import type { Db } from "../../../../core.ts";
import { firmScope, withFirm } from "../../../firm-scope.ts";
import { logPort, type LogPort } from "../../../observability/log.ts";

type Tx = Prisma.TransactionClient;
/** The firm's sync job (one per firm at a time: its key names the firm and the 5-minute slot). */
export const SYNC_JOB = "messages.mailbox.sync";
/** How often a firm's mailboxes are read (Sample: the row's "every 5 minutes"; no source number). */
export const SYNC_EVERY_MS = 5 * 60_000;
/** At most this many pages of changes (100 ids each) per mailbox per run; the rest waits for the next run (Sample). */
export const MAX_PAGES = 5;
/** A message the provider refuses while the mailbox itself still answers is tried on this many runs before it is passed
 *  by as unreadable (Sample; review r2 N1: a throttle or an outage must never lose mail). */
export const UNREADABLE_TRIES = 3;
const ownerOf = (firmId: string, mailboxId: string): SecretOwner => ({ firmId, personId: mailboxId, purpose: "mailbox" });
/** An address without its "+tag": "info+forms@firm.example" → "info@firm.example". */
const plainAddress = (a: string): string => a.replace(/^([^+@]+)\+[^@]*(@.+)$/, "$1$2");
/** Whether `a` is one of the firm's own: a mailbox or staff address, with or without a "+tag" (break r2 m3, fresh break M1). */
export function isFirmAddress(own: Set<string>, a: string): boolean {
  const base = plainAddress(a);
  // A "+tag" of a firm mailbox (info+forms@) is the firm's own as much as a staff one (fresh break M1).
  return own.has(a) || own.has(`staff:${a}`) || own.has(base) || own.has(`staff:${base}`);
}
/** PostgreSQL text holds no NUL character: one in a header is dropped, so one hostile email cannot stall a mailbox (break r1 M1). */
const noNul = (s: string | null): string | null => (s === null ? null : s.split("\u0000").join(""));
/** The firm's own addresses, read in the caller's firm: every mailbox it ever connected (kept as is; a disconnected one
 *  too, break r2 m4) and every staff member's (kept as `staff:<address>`, so the caller can tell them apart). Neither is
 *  ever matched to a record or learned. Test one with `isFirmAddress`. */
export async function firmAddresses(db: Db, firmId: string): Promise<Set<string>> {
  const [boxes, staff] = await Promise.all([
    db.msgMailbox.findMany({ where: firmScope(firmId, {}), select: { address: true } }),
    db.platformStaff.findMany({ where: firmScope(firmId, {}), select: { email: true } }),
  ]);
  return new Set([...boxes.map((x) => x.address), ...staff.map((x) => mailAddress(x.email)).filter((a): a is string => !!a).map((a) => `staff:${a}`)]);
}

export type SyncDeps = {
  db: Db;
  port: MailboxPort | null;
  box: () => SecretBoxPort;
  audit: AuditPort<Tx>;
  match: MailMatchRegistry;
  /** Where bodies go (AG-10-28: media live in the files store, never in this table); none → no body kept. */
  files?: FilesPort;
  /** Part 3 (AG-10-11): the record owner's notice; none → nobody is told. */
  notifications?: NotificationPort<Tx>;
  log?: LogPort;
  now?: () => Date;
};

/** What one mailbox's run did: counts only (the job's log line). */
export type SyncResult = { fetched: number; duplicate: number; filed: number; unmatched: number; skipped: number; unreadable: number; error: string | null };

export class MailboxSync {
  /** Runs on which a message was refused while its mailbox answered, by `<mailbox>:<message id>` (this process only). */
  private readonly refusals = new Map<string, number>();
  constructor(private readonly d: SyncDeps) {}
  private log(): LogPort { return this.d.log ?? logPort; }
  private now() { return (this.d.now ?? (() => new Date()))(); }

  /** Every CONNECTED mailbox of the firm, oldest first. */
  async syncFirm(firmId: string): Promise<SyncResult[]> {
    const ids = await withFirm(firmId, () => this.d.db.msgMailbox.findMany({ where: firmScope(firmId, { status: "CONNECTED" as const }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } }));
    const out: SyncResult[] = [];
    // One mailbox's failure never stops the firm's others (review r1 I2): it is counted with a code, never its words.
    for (const m of ids) {
      try { out.push(await this.syncMailbox(firmId, m.id)); }
      catch { this.log().warn("mailbox_sync_failed", { code: "sync_failed" }); out.push({ fetched: 0, duplicate: 0, filed: 0, unmatched: 0, skipped: 0, unreadable: 0, error: "sync_failed" }); }
    }
    return out;
  }

  /** The job: this firm's run, then the next one queued SYNC_EVERY_MS later (its key is the slot, so a repeat queues once). */
  async runJob(run: JobRun, jobs: JobPort): Promise<void> {
    if (!run.firmId) return;
    // The next run is queued whatever this one does (review r1 I2): a throw never ends the firm's chain.
    try {
      const results = await this.syncFirm(run.firmId);
      const sum = (k: keyof Omit<SyncResult, "error">) => results.reduce((n, r) => n + r[k], 0);
      this.log().info("mailbox_sync_run", { mailboxes: results.length, fetched: sum("fetched"), filed: sum("filed"), unmatched: sum("unmatched"), duplicate: sum("duplicate"), skipped: sum("skipped"), unreadable: sum("unreadable"), failed: results.filter((r) => r.error).length });
    } finally {
      await this.queue(jobs, run.firmId, new Date(this.now().getTime() + SYNC_EVERY_MS));
    }
  }

  /** Queues the firm's run at `at` (keyed by the firm and the 5-minute slot). */
  async queue(jobs: JobPort, firmId: string, at: Date = this.now()): Promise<{ queued: boolean }> {
    const slot = Math.floor(at.getTime() / SYNC_EVERY_MS);
    return jobs.schedule(SYNC_JOB, at, {}, { firmId, key: `${SYNC_JOB}:${firmId.toLowerCase()}:${slot}` });
  }

  /** Registers the job's worker. */
  static async start(jobs: JobPort, sync: MailboxSync): Promise<void> { await jobs.handle(SYNC_JOB, (run) => sync.runJob(run, jobs)); }

  /** One mailbox: its new messages since its cursor, each filed or put in Unmatched once. */
  async syncMailbox(firmId: string, mailboxId: string): Promise<SyncResult> {
    const r: SyncResult = { fetched: 0, duplicate: 0, filed: 0, unmatched: 0, skipped: 0, unreadable: 0, error: null };
    if (!this.d.port) return { ...r, error: "not_set_up" };
    const port = this.d.port;
    return withFirm(firmId, async () => {
      const m = await this.d.db.msgMailbox.findFirst({ where: firmScope(firmId, { id: mailboxId, status: "CONNECTED" as const }) });
      if (!m || !m.credential) return { ...r, error: "not_connected" };
      let conn: MailboxConn;
      try {
        conn = { tokens: mailboxTokensFromPlain(this.d.box().open(ownerOf(firmId, m.id), m.credential)),
          onTokens: async (t) => { await this.d.db.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const }), data: { credential: this.d.box().seal(ownerOf(firmId, m.id), mailboxTokensToPlain(t)) } }); } };
      } catch (e) {
        if (e instanceof SecretRefused || e instanceof MailboxRefused) return { ...r, error: "credential_unreadable" };
        throw e;
      }
      // The firm's own addresses: never matched to a record, and they tell which way an email went.
      const own = await firmAddresses(this.d.db, firmId);
      let cursor = m.syncCursor ?? null;
      try {
        if (!cursor) cursor = (await port.probe(conn)).cursor;
        for (let page = 0; page < MAX_PAGES; page++) {
          const ch = await port.listChanges(conn, cursor);
          for (const id of ch.message_ids) await this.one(firmId, m, own, conn, id, r);
          cursor = ch.cursor;
          await this.d.db.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const }), data: { syncCursor: cursor, lastCheckedAt: this.now() } });
          if (ch.message_ids.length < 100) break;
        }
        // A message passed by as unreadable is said on the mailbox as a code, so a person sees it (review r1 I1); a later
        // clean run clears that code again (review r2 nit 2), never another one.
        if (r.unreadable) await this.d.db.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const }), data: { lastErrorCode: "message_unreadable" } });
        else await this.d.db.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const, lastErrorCode: "message_unreadable" }), data: { lastErrorCode: null } });
      } catch (e) {
        // The provider's words never reach a log: its code only. The cursor stays where the last whole page left it.
        r.error = e instanceof MailboxRefused ? e.code.toLowerCase() : "sync_failed";
        this.log().warn("mailbox_sync_failed", { code: r.error });
        // L-52m break r1 M1 (review r1 pre-existing 4): a sync place the provider no longer knows (Gmail's 404 for an old
        // history id, Graph's 410 for an expired delta token, a cursor that cannot be read) would fail every run for
        // good. One message never answers NOT_FOUND here (one() skips it), so this is the place itself: it is cleared,
        // the next run starts from a fresh probe, and the mailbox says sync_restarted so a person sees that mail between
        // the old place and the new one may be missing (a check clears the code, as it does every code).
        if (e instanceof MailboxRefused && e.code === "NOT_FOUND")
          await this.d.db.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const }), data: { syncCursor: null, lastErrorCode: "sync_restarted" } });
      }
      return r;
    });
  }

  private async one(firmId: string, m: { id: string; address: string; ownerStaffId: string | null }, own: Set<string>, conn: MailboxConn, id: string, r: SyncResult): Promise<void> {
    const db = this.d.db;
    if (await db.msgEmail.count({ where: firmScope(firmId, { mailboxId: m.id, providerMessageId: id }) })) { r.duplicate++; return; }
    let msg: MailboxMessage;
    // NUL dropped once, before any query reads the message (break r2 M1: the thread lookup read In-Reply-To raw).
    try { const raw = await this.d.port!.fetchMessage(conn, id); msg = { ...raw, subject: noNul(raw.subject), in_reply_to: noNul(raw.in_reply_to), rfc_message_id: noNul(raw.rfc_message_id) }; }
    catch (e) {
      if (e instanceof MailboxRefused && e.code === "NOT_FOUND") { r.skipped++; return; }
      // PROVIDER_ERROR is both "this message cannot be read" (too many recipients, a subject past the limit) and a
      // throttle or an outage (review r2 N1). It stops the run, so the cursor stays and the next run asks again; only a
      // message refused on UNREADABLE_TRIES runs while the mailbox itself answers (a probe succeeds) is passed by, so one
      // bad message cannot stall the mailbox for good (review r1 I1) and an outage never loses mail.
      if (e instanceof MailboxRefused && e.code === "PROVIDER_ERROR") {
        const key = `${m.id}:${id}`;
        const answers = await this.d.port!.probe(conn).then(() => true, () => false);
        if (answers) {
          const n = (this.refusals.get(key) ?? 0) + 1;
          if (n >= UNREADABLE_TRIES) { this.refusals.delete(key); r.unreadable++; return; }
          this.refusals.set(key, n);
        }
      }
      throw e;
    }
    r.fetched++;
    this.refusals.delete(`${m.id}:${id}`);
    // An unreadable From is kept as "" (an unknown sender), never as the mailbox's own address (review r1 I3).
    const from = mailAddress(msg.from) ?? "", to = msg.to.map(mailAddress).filter((a): a is string => !!a), cc = msg.cc.map(mailAddress).filter((a): a is string => !!a);
    const direction = from !== "" && plainAddress(from) === m.address ? "OUTBOUND" as const : "INBOUND" as const;
    // Staff addresses are the firm's own too (break r1 M2): a colleague's address never files mail to a record.
    const outside = [...new Set([from, ...to, ...cc])].filter((a) => a && !isFirmAddress(own, a));
    const decision = await this.decideFor(firmId, m.id, msg, outside);
    const personal = m.ownerStaffId !== null;
    // AG-10-69 rule 4: an unknown sender in a personal mailbox is never brought in or stored.
    if (personal && decision.outcome === "unmatched" && decision.suggestions.length === 0) { r.skipped++; return; }
    const emailId = randomUUID(), at = this.now();
    let bodyFileKey: string | null = null;
    if (this.d.files && msg.text.length) bodyFileKey = (await this.d.files.put(firmId, `mail/${m.id}/${emailId}/body.txt`, new TextEncoder().encode(msg.text), "text/plain; charset=utf-8")).key;
    const filed = decision.outcome === "filed" ? decision : null;
    const tell = filed && direction === "INBOUND" ? await this.ownerToTell(firmId, m.ownerStaffId, filed.record) : null;
    try {
      await db.$transaction(async (tx) => {
        await tx.msgEmail.create({ data: {
          id: emailId, firmId, mailboxId: m.id, direction, providerMessageId: msg.provider_message_id, rfcMessageId: msg.rfc_message_id, inReplyTo: msg.in_reply_to,
          references: msg.in_reply_to ? [msg.in_reply_to] : [], threadKey: msg.thread_key, fromAddress: from, toAddresses: to, ccAddresses: cc, subject: msg.subject,
          sentAt: new Date(msg.sent_at), bodyFileKey,
          ...(filed ? { filedKind: filed.record.kind, filedId: filed.record.id, filedBy: "RULE" as const, filedRule: filed.rule, filedAt: at } : {}),
        } });
        if (decision.outcome === "unmatched") await tx.msgUnmatched.create({ data: { firmId, emailId, suggestions: decision.suggestions } });
        if (tell) await this.d.notifications!.notify(tx, { staffId: tell.staffId }, tell.kind, tell.item);
        await this.d.audit.record(tx, { firmId, actor: "system:mailbox-sync", action: filed ? "mail.filed" : "mail.unmatched", entity: "msg_email", entityKey: emailId,
          summary: filed ? `An email was filed by rule (${filed.rule}).` : `An email could not be filed by a rule; it is in Unmatched with ${decision.outcome === "unmatched" ? decision.suggestions.length : 0} suggested.`,
          detail: filed ? { mailboxId: m.id, rule: filed.rule, recordKind: filed.record.kind, recordId: filed.record.id } : { mailboxId: m.id, suggested: decision.outcome === "unmatched" ? decision.suggestions.length : 0 },
          before: null, after: null });
      });
    } catch (e) {
      // No row names the body now: it goes (review r1 nit 1), so no personal data is left that the purge cannot reach.
      if (bodyFileKey && this.d.files) await this.d.files.delete(firmId, bodyFileKey).catch(() => undefined);
      // Two runs at once: the unique index keeps one row; the other is a duplicate. Only when that row is really there
      // (break r1 m1): a P2002 from anything else in the transaction (a notice) never passes the email by as a duplicate.
      if ((e as { code?: string }).code === "P2002" && (await db.msgEmail.count({ where: firmScope(firmId, { mailboxId: m.id, providerMessageId: msg.provider_message_id }) }))) { r.duplicate++; return; }
      throw e;
    }
    if (filed) r.filed++; else r.unmatched++;
  }

  /** Part 3 (AG-10-11, AG-10-69): the record's owner to tell, asked of the module that owns its kind; nobody when no
   *  notifications are bound, the module names no owner, the kind or item is not a notification one, or the email came
   *  to the owner's own mailbox ("otherwise filing is silent"): their personal mailbox, or any mailbox of a one-user firm
   *  (AG-10-69 rule 7, test "a one-user firm … no alert"). A failing lookup tells nobody and never stops the filing. */
  private async ownerToTell(firmId: string, mailboxOwner: string | null, record: MailRecord): Promise<{ staffId: string; kind: NotificationKind; item: NotificationItem } | null> {
    if (!this.d.notifications) return null;
    // A lookup that throws at once, not only one that rejects, tells nobody (break r1 m2).
    const o = await Promise.resolve().then(() => this.d.match.ownerOf(record.kind)?.owner?.(firmId, record) ?? null).catch(() => null);
    if (!o || o.staffId === mailboxOwner) return null;
    if (mailboxOwner === null && (await this.d.db.platformStaff.count({ where: firmScope(firmId, { status: "ACTIVE" as const }) })) <= 1) return null;
    const kind = NotificationKindSchema.safeParse(o.notice), item = NotificationItem.safeParse({ kind: o.itemKind, id: record.id });
    return kind.success && item.success ? { staffId: o.staffId, kind: kind.data, item: item.data } : null;
  }

  /** Thread first, then every module's candidates and the learned addresses. */
  private async decideFor(firmId: string, mailboxId: string, msg: MailboxMessage, outside: string[]): Promise<MailDecision> {
    const db = this.d.db;
    const threadOr: Prisma.MsgEmailWhereInput[] = [{ mailboxId, threadKey: msg.thread_key }];
    if (msg.in_reply_to) threadOr.push({ rfcMessageId: msg.in_reply_to });
    const parent = await db.msgEmail.findFirst({ where: firmScope(firmId, { filedId: { not: null }, OR: threadOr }), orderBy: [{ sentAt: "desc" }, { id: "asc" }], select: { filedKind: true, filedId: true } });
    if (parent?.filedKind && parent.filedId) return { outcome: "filed", record: MailRecord.parse({ kind: parent.filedKind, id: parent.filedId }), rule: "thread" };
    if (!outside.length) return { outcome: "unmatched", suggestions: [] };
    const candidates: MailCandidate[] = [];
    for (const matcher of this.d.match.matchers()) candidates.push(...(await matcher.match({ firmId, addresses: outside, subject: msg.subject })).filter((c) => matcher.kinds.includes(c.record.kind)));
    const learned = await db.msgAddressLink.findMany({ where: firmScope(firmId, { address: { in: outside } }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { recordKind: true, recordId: true } });
    // A learned address files only to a record still open (break r1 M3), asked of the module that owns its kind.
    const byOwner = new Map<MailMatcher, MailRecord[]>();
    for (const l of learned) { const o = this.d.match.ownerOf(l.recordKind); if (o) byOwner.set(o, [...(byOwner.get(o) ?? []), { kind: l.recordKind, id: l.recordId }]); }
    for (const [o, rs] of byOwner) candidates.push(...(await o.open(firmId, rs)).map((record) => ({ record, rule: "learned-address" })));
    return decide(candidates);
  }
}
