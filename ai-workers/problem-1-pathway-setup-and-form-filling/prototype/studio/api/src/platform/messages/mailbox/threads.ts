// PF-19ms (R1.52, PR 1; AG-10-14 "inbox and per-entity timeline SHALL be views of the same Communication data", AG-10-62
// rule 3, challenge M1, M3, M5): one record's email, as threads, for the Email section on a prospect's or a lead's page.
//  * who: agent/communication:view and the record's own read rule (MailMatchRegistry.visible, the owning module's show key
//    and own-versus-all). A record the person may not open, another firm's, or an unknown kind is the one not-found;
//  * what: the firm's msg_email rows filed to that record, newest first, grouped by (mailbox, thread_key) (challenge M5);
//    each message's sender, recipients, time, subject, the plain-text body from FilesPort (none kept → "no text") and the
//    mailbox it came through, masked ("via ••••@firm.example", challenge m5: masked everywhere, as the cards; the
//    mailbox's own address in a From, To or Cc line is masked too); never a token, a file key or a provider id;
//  * at most MAX_MESSAGES are read, newest first, and the answer says how many there are in all (never a silent cap);
//  * each thread says whether it came through a firm mailbox or the reader's own, for PR 2's Reply (M5): a colleague's
//    own mailbox's thread is never offered for reply.
// Reads only: nothing is written, no audit line (a read of a record's own data, as the record's other reads).
import { z } from "zod";
import type { FilesPort } from "../../../../../ports/files.ts";
import { MailRecord, type MailMatchRegistry } from "../../../../../ports/mail-match.ts";
import type { Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { forbidden, problem, type StaffContext } from "../../identity/keys.ts";
import { parseInput } from "../../http/input.ts";
import { maskMailbox } from "./connections.ts";

export const VIEW_KEY = "agent/communication:view";
/** At most this many messages of one record are read (Sample). */
export const MAX_MESSAGES = 500;
/** PF-28: `?kind=&id=` names one record. */
export const ThreadsQuery = z.strictObject({ kind: MailRecord.shape.kind, id: z.string().max(64) });

export type EmailMessageView = { id: string; direction: "INBOUND" | "OUTBOUND"; from: string; to: string[]; cc: string[]; subject: string | null; sentAt: string; text: string | null };
export type EmailThreadView = { key: string; subject: string | null; via: string; mailbox: "FIRM" | "OWN" | "COLLEAGUE"; count: number; lastAt: string; messages: EmailMessageView[] };
export type RecordEmailView = { record: { kind: string; id: string; label: string }; total: number; shown: number; threads: EmailThreadView[] };

const notFound = (): never => problem(404, "Not found", "No such record in your firm.", { code: "RECORD_NOT_FOUND" });

export class RecordEmails {
  constructor(private readonly d: { db: Db; match: MailMatchRegistry; files: FilesPort | null }) {}

  async read(ctx: StaffContext, query: unknown): Promise<RecordEmailView> {
    const q = parseInput(ThreadsQuery, query ?? {});
    const parsed = MailRecord.safeParse({ kind: q.kind, id: q.id });
    if (!parsed.success) return notFound();
    const record = parsed.data;
    if (!ctx.keys.includes(VIEW_KEY)) forbidden("Your role can't read emails.");
    const [seen] = await this.d.match.visible({ firmId: ctx.firmId, staffId: ctx.staffId, keys: ctx.keys }, [record]);
    if (!seen) return notFound();
    return withFirm(ctx.firmId, async () => {
      const where = firmScope(ctx.firmId, { filedKind: record.kind, filedId: record.id });
      const [total, rows] = await Promise.all([
        this.d.db.msgEmail.count({ where }),
        this.d.db.msgEmail.findMany({ where, orderBy: [{ sentAt: "desc" }, { id: "asc" }], take: MAX_MESSAGES,
          select: { id: true, direction: true, fromAddress: true, toAddresses: true, ccAddresses: true, subject: true, sentAt: true, bodyFileKey: true, threadKey: true, mailboxId: true,
            mailbox: { select: { address: true, ownerStaffId: true } } } }),
      ]);
      const threads = new Map<string, EmailThreadView>();
      for (const r of rows) {
        const key = `${r.mailboxId}:${r.threadKey}`;
        let t = threads.get(key);
        if (!t) {
          const mailbox = r.mailbox.ownerStaffId === null ? "FIRM" : r.mailbox.ownerStaffId === ctx.staffId ? "OWN" : "COLLEAGUE";
          threads.set(key, (t = { key: String(threads.size + 1), subject: r.subject, via: maskMailbox(r.mailbox.address), mailbox, count: 0, lastAt: r.sentAt.toISOString(), messages: [] }));
        }
        t.count++;
        // The mailbox's own address, alone or as "Name <address>", is masked; another address that merely contains it is not (review Nit 3).
        const own = r.mailbox.address.toLowerCase(), shown = (a: string) => ((/<([^>]+)>/.exec(a)?.[1] ?? a).trim().toLowerCase() === own ? maskMailbox(r.mailbox.address) : a);
        t.messages.push({ id: r.id, direction: r.direction, from: shown(r.fromAddress), to: r.toAddresses.map(shown), cc: r.ccAddresses.map(shown), subject: r.subject, sentAt: r.sentAt.toISOString(), text: await this.text(ctx.firmId, r.bodyFileKey) });
      }
      // Each thread oldest first inside (a conversation reads down); threads newest first (rows came newest first).
      for (const t of threads.values()) t.messages.reverse();
      return { record: { ...record, label: seen.label }, total, shown: rows.length, threads: [...threads.values()] };
    });
  }

  private async text(firmId: string, key: string | null): Promise<string | null> {
    if (!key || !this.d.files) return null;
    const f = await this.d.files.get(firmId, key).catch(() => null);
    return f ? new TextDecoder("utf-8", { fatal: false }).decode(f.bytes) : null;
  }
}
