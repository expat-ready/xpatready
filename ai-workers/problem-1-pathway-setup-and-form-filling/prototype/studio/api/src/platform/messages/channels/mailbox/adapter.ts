// PF-19mi part 2 (R1.52, map row 52; AG-10-9, AG-10-62 rule 3, P-584 (1)): the EMAIL channel's registration, wrapped
// so a message the outbox stored with `mailbox` (MessageSend.mailbox) goes out as that connected mailbox through
// MailboxPort.send, and every other message by the platform's email adapter exactly as before. The worker (send/messages.ts)
// has already locked the row, checked the stored file and asked the gate for the To and every Cc; this only sends:
//  * the mailbox must be the same firm's and CONNECTED, or (once it is not) its live successor of the same address and
//    owner (liveMailbox, PF-19mi-2b); none throws: a counted try, then FAILED "send failed" as any provider refusal, QA-601;
//  * its tokens are opened through the secret box for this call only and re-sealed when the provider refreshes them;
//  * plain text, the To, the Cc, In-Reply-To, the References chain and the provider's thread, as stored.
// The sent message comes back into the mailbox's own changes and the sync files it like any other (thread first).
// Nothing here logs a subject, a body, an address or a token (SA-11-37).
import type { Prisma } from "@prisma/client";
import { mailboxTokensFromPlain, mailboxTokensToPlain, type MailboxConn, type MailboxPort } from "../../../../../../ports/mailbox.ts";
import type { Rendered } from "../../../../../../ports/messages.ts";
import type { SecretBoxPort, SecretOwner } from "../../../../../../ports/secret-box.ts";
import { firmScope } from "../../../firm-scope.ts";
import type { ChannelAdapter } from "../../send/messages.ts";

type Tx = Prisma.TransactionClient;
const ownerOf = (firmId: string, mailboxId: string): SecretOwner => ({ firmId, personId: mailboxId, purpose: "mailbox" });

/** Why a mailbox send did not go (the worker counts it as a refused try; the words carry no personal value). */
export class MailboxSendRefused extends Error {
  constructor(readonly code: "NOT_SET_UP" | "NOT_CONNECTED" | "NO_FIRM") { super(`mailbox send refused: ${code}`); this.name = "MailboxSendRefused"; }
}

/** The mailbox a message stored for `mailboxId` goes out from (AG-10-62 rule 3, "from the address the original arrived
 *  at"): that row while CONNECTED; once it is not (a disconnect is final and a reconnect is a new row, connections.ts), the
 *  firm's newest CONNECTED row of the same address and owner; else the row itself, not connected (PF-19mi-2b, break m10:
 *  a reply queued before a reconnect is sent; the reply route asks the same, break M2). null: no such row. */
export async function liveMailbox(db: Pick<Tx, "msgMailbox">, firmId: string, mailboxId: string) {
  const select = { id: true, ownerStaffId: true, status: true, address: true, credential: true } as const;
  const m = await db.msgMailbox.findFirst({ where: firmScope(firmId, { id: mailboxId }), select });
  if (!m || m.status === "CONNECTED") return m;
  return (await db.msgMailbox.findFirst({ where: firmScope(firmId, { address: m.address, ownerStaffId: m.ownerStaffId, status: "CONNECTED" as const }), orderBy: [{ createdAt: "desc" }, { id: "asc" }], select })) ?? m;
}

export type MailboxChannelDeps = { port: () => MailboxPort | null; box: () => SecretBoxPort };

/** The EMAIL adapter with mailbox sending: `email` for a platform-address message, the mailbox for one that names one. */
export function withMailbox(email: ChannelAdapter, d: MailboxChannelDeps): ChannelAdapter {
  return {
    provider: email.provider,
    async deliver(tx: Tx, r: Rendered): Promise<{ providerId: string | null }> {
      if (!r.mailbox) return email.deliver(tx, r);
      if (!r.firmId) throw new MailboxSendRefused("NO_FIRM");
      const port = d.port();
      if (!port) throw new MailboxSendRefused("NOT_SET_UP");
      const firmId = r.firmId, via = r.mailbox;
      const m = await liveMailbox(tx, firmId, via.mailboxId);
      if (!m || m.status !== "CONNECTED" || !m.credential) throw new MailboxSendRefused("NOT_CONNECTED");
      const conn: MailboxConn = {
        tokens: mailboxTokensFromPlain(d.box().open(ownerOf(firmId, m.id), m.credential)),
        onTokens: async (t) => { await tx.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const }), data: { credential: d.box().seal(ownerOf(firmId, m.id), mailboxTokensToPlain(t)) } }); },
      };
      const sent = await port.send(conn, {
        to: [r.to], ...(via.cc.length ? { cc: via.cc } : {}), subject: r.subject, text: r.text,
        ...(via.inReplyTo ? { in_reply_to: via.inReplyTo } : {}), ...(via.references.length ? { references: via.references } : {}), ...(via.threadKey ? { thread_key: via.threadKey } : {}),
      });
      // Graph gives no id for a sent message (sendMail answers 202): null goes on, never a made-up one (Lead 47 ruling 2).
      return { providerId: sent.provider_message_id };
    },
  };
}
