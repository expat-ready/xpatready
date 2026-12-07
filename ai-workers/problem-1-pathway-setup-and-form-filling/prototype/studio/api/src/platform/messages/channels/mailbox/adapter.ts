// PF-19mi part 2 (R1.52, map row 52; AG-10-9, AG-10-62 rule 3, P-584 (1)): the EMAIL channel's registration, wrapped
// so a message the outbox stored with `mailbox` (MessageSend.mailbox) goes out as that connected mailbox through
// MailboxPort.send, and every other message by the platform's email adapter exactly as before. The worker (send/messages.ts)
// has already locked the row, checked the stored file and asked the gate for the To and every Cc; this only sends:
//  * the mailbox must be the same firm's and CONNECTED (a disconnected or failed one throws: a counted try, then FAILED
//    "send failed" as any provider refusal, QA-601);
//  * its tokens are opened through the secret box for this call only and re-sealed when the provider refreshes them;
//  * plain text, the To, the Cc, In-Reply-To, the References chain and the provider's thread, as stored.
// The sent message comes back into the mailbox's own changes and the sync files it like any other (thread first).
// Nothing here logs a subject, a body, an address or a token (SA-11-37).
import type { Prisma } from "@prisma/client";
import type { ImapSettings, MailboxIo, MailboxPort } from "../../../../../../ports/mailbox.ts";
import type { Rendered } from "../../../../../../ports/messages.ts";
import type { SecretBoxPort, SecretOwner } from "../../../../../../ports/secret-box.ts";
import { firmScope } from "../../../firm-scope.ts";
import type { ChannelAdapter } from "../../send/messages.ts";
import { openMailbox } from "../../mailbox/open.ts";

type Tx = Prisma.TransactionClient;
const ownerOf = (firmId: string, mailboxId: string): SecretOwner => ({ firmId, personId: mailboxId, purpose: "mailbox" });

/** Why a mailbox send did not go (the worker counts it as a refused try; the words carry no personal value). */
export class MailboxSendRefused extends Error {
  constructor(readonly code: "NOT_SET_UP" | "NOT_CONNECTED" | "NO_FIRM") { super(`mailbox send refused: ${code}`); this.name = "MailboxSendRefused"; }
}

/** PF-19mx: `imap` sends as a mailbox whose provider is IMAP (SMTP, then a copy in its Sent folder). */
export type MailboxChannelDeps = { port: () => MailboxPort | null; imap?: () => MailboxIo<ImapSettings> | null; box: () => SecretBoxPort };

/** The EMAIL adapter with mailbox sending: `email` for a platform-address message, the mailbox for one that names one. */
export function withMailbox(email: ChannelAdapter, d: MailboxChannelDeps): ChannelAdapter {
  return {
    provider: email.provider,
    async deliver(tx: Tx, r: Rendered): Promise<{ providerId: string }> {
      if (!r.mailbox) return email.deliver(tx, r);
      if (!r.firmId) throw new MailboxSendRefused("NO_FIRM");
      const port = d.port(), imap = d.imap?.() ?? null;
      if (!port && !imap) throw new MailboxSendRefused("NOT_SET_UP");
      const firmId = r.firmId, via = r.mailbox;
      const m = await tx.msgMailbox.findFirst({ where: firmScope(firmId, { id: via.mailboxId, status: "CONNECTED" as const }), select: { id: true, credential: true, provider: true } });
      if (!m || !m.credential) throw new MailboxSendRefused("NOT_CONNECTED");
      const conn = openMailbox({ oauth: port, imap }, m.provider, d.box().open(ownerOf(firmId, m.id), m.credential),
        async (plain) => { await tx.msgMailbox.updateMany({ where: firmScope(firmId, { id: m.id, status: "CONNECTED" as const }), data: { credential: d.box().seal(ownerOf(firmId, m.id), plain) } }); });
      if (!conn) throw new MailboxSendRefused("NOT_SET_UP");
      const sent = await conn.send({
        to: [r.to], ...(via.cc.length ? { cc: via.cc } : {}), subject: r.subject, text: r.text,
        ...(via.inReplyTo ? { in_reply_to: via.inReplyTo } : {}), ...(via.references.length ? { references: via.references } : {}), ...(via.threadKey ? { thread_key: via.threadKey } : {}),
      });
      return { providerId: sent.provider_message_id };
    },
  };
}
