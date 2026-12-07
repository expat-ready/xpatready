// PF-19mx (AG-10-4: "An IMAP connection SHALL feed the same sync, matching and Sorter path as an OAuth connection"): a
// stored mailbox opened for one piece of work. Its provider picks the adapter (GOOGLE: MailboxPort with OAuth tokens;
// IMAP: MailboxIo with IMAP and SMTP settings), its sealed credential is opened for this call only, and refreshed OAuth
// tokens are handed back sealed through `reseal`. The sync (sync/sync.ts), the mailbox channel (channels/mailbox) and
// the check (connections.ts) read and send through this, so neither knows which sign-in a mailbox has.
import { imapSettingsFromPlain, mailboxTokensFromPlain, mailboxTokensToPlain, type ImapSettings, type MailboxChanges, type MailboxConn, type MailboxIo, type MailboxMessage, type MailboxOutgoing, type MailboxPort, type MailboxProbe } from "../../../../../ports/mailbox.ts";

/** The adapters a server has: either may be absent (not set up). */
export type MailboxAdapters = { oauth: MailboxPort | null; imap?: MailboxIo<ImapSettings> | null };

/** One mailbox, opened: the MailboxIo calls with its credential bound. */
export type OpenMailbox = {
  probe(): Promise<MailboxProbe>;
  listChanges(cursor: string): Promise<MailboxChanges>;
  fetchMessage(id: string): Promise<MailboxMessage>;
  send(message: MailboxOutgoing): Promise<{ provider_message_id: string }>;
};

const bind = <C>(io: MailboxIo<C>, conn: C): OpenMailbox => ({
  probe: () => io.probe(conn), listChanges: (c) => io.listChanges(conn, c), fetchMessage: (id) => io.fetchMessage(conn, id), send: (m) => io.send(conn, m),
});

/** The adapter for a provider, or null (this server cannot reach it). */
export function adapterFor(a: MailboxAdapters, provider: string): "oauth" | "imap" | null {
  if (provider === "IMAP") return a.imap ? "imap" : null;
  return a.oauth && a.oauth.provider === provider ? "oauth" : null;
}

/** Opens `plain` (the credential, already unsealed by the caller) for `provider`; null when no adapter serves it.
 *  Throws MailboxRefused PROVIDER_ERROR when the plain text is not that provider's credential. */
export function openMailbox(a: MailboxAdapters, provider: string, plain: string, reseal: (plain: string) => Promise<void>): OpenMailbox | null {
  const which = adapterFor(a, provider);
  if (which === "imap") return bind(a.imap!, imapSettingsFromPlain(plain));
  if (which === "oauth") {
    const conn: MailboxConn = { tokens: mailboxTokensFromPlain(plain), onTokens: (t) => reseal(mailboxTokensToPlain(t)) };
    return bind(a.oauth!, conn);
  }
  return null;
}
