// PF-19mx (R1.52, map row 52; AG-10-4 "Other provider (IMAP/SMTP)", AG-10-9): sending as a mailbox reached by SMTP and an
// app password, through `nodemailer` (already in the app, tech gate row 12; its SMTP transport, no new library):
//  * TLS required: "TLS" is implicit TLS (`secure`), "STARTTLS" must upgrade (`requireTLS`: a server that does not offer
//    STARTTLS is refused before the password is sent); the certificate is checked (never `rejectUnauthorized: false`);
//  * the message is built once (MailComposer) with our own Message-ID, so the same bytes go to the SMTP server and into
//    the mailbox's Sent folder (imap.ts appends them: an SMTP server keeps no copy itself);
//  * In-Reply-To, the whole References chain and the Cc are kept (AG-10-9), plain text only;
//  * a refusal is a MailboxRefused with our own words (AUTH_FAILED, TLS_REFUSED, TIMEOUT, PROVIDER_ERROR), never the
//    server's text, an address or the password (SA-11-37).
import { randomUUID } from "node:crypto";
import { createTransport } from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { MailboxOutgoing, MailboxRefused, type ImapSettings } from "../../../../../../ports/mailbox.ts";

/** How long one SMTP step may take (Sample: no source number). */
export const SMTP_TIMEOUT_MS = 20_000;

export type SmtpOptions = { ca?: string };

/** A nodemailer error → our refusal (codes from nodemailer's smtp-connection: EAUTH, ETLS, ECONNECTION, ETIMEDOUT, ESOCKET). */
export function smtpRefusal(e: unknown): MailboxRefused {
  if (e instanceof MailboxRefused) return e;
  const code = String((e as { code?: unknown }).code ?? ""), msg = String((e as { message?: unknown }).message ?? "");
  if (code === "EAUTH" || code === "ENOAUTH") return new MailboxRefused("AUTH_FAILED", "The outgoing (SMTP) server refused the user name or app password.");
  if (code === "ETLS" || /certificate|self.signed|TLS|SSL|wrong version/i.test(`${code} ${msg}`)) return new MailboxRefused("TLS_REFUSED", "The outgoing (SMTP) server did not give a secure (TLS) connection we could check; nothing was sent unencrypted.");
  if (code === "ETIMEDOUT" || code === "ECONNECTION" || code === "ESOCKET" || code === "EDNS") return new MailboxRefused("TIMEOUT", "The outgoing (SMTP) server could not be reached at that name and port.");
  return new MailboxRefused("PROVIDER_ERROR", "The outgoing (SMTP) server refused the message.");
}

const transportFor = (s: ImapSettings, o: SmtpOptions) => createTransport({
  host: s.smtp_host, port: s.smtp_port, secure: s.smtp_tls === "TLS", requireTLS: s.smtp_tls === "STARTTLS",
  auth: { user: s.user, pass: s.password },
  connectionTimeout: SMTP_TIMEOUT_MS, greetingTimeout: SMTP_TIMEOUT_MS, socketTimeout: SMTP_TIMEOUT_MS,
  tls: { rejectUnauthorized: true, minVersion: "TLSv1.2", servername: s.smtp_host, ...(o.ca ? { ca: o.ca } : {}) },
  logger: false, debug: false,
});

/** Signs in to the SMTP server and leaves (the probe's sending half). */
export async function smtpVerify(s: ImapSettings, o: SmtpOptions = {}): Promise<void> {
  const t = transportFor(s, o);
  try { await t.verify(); } catch (e) { throw smtpRefusal(e); } finally { t.close(); }
}

/** The message's bytes and Message-ID, as sent and as kept in Sent. */
export async function composeOutgoing(from: string, message: MailboxOutgoing, now: Date = new Date()): Promise<{ raw: Buffer; messageId: string }> {
  const m = MailboxOutgoing.parse(message), domain = from.slice(from.lastIndexOf("@") + 1);
  const messageId = `<${randomUUID()}@${domain}>`;
  const raw = await new MailComposer({
    from, to: m.to, ...(m.cc?.length ? { cc: m.cc } : {}), subject: m.subject, text: m.text, messageId, date: now,
    ...(m.in_reply_to ? { inReplyTo: m.in_reply_to } : {}), ...(m.references?.length ? { references: m.references } : {}),
  }).compile().build();
  return { raw, messageId };
}

/** Sends the composed bytes by SMTP: the envelope is the mailbox and every To and Cc (never a Bcc). */
export async function smtpSend(s: ImapSettings, message: MailboxOutgoing, raw: Buffer, o: SmtpOptions = {}): Promise<void> {
  const t = transportFor(s, o);
  try { await t.sendMail({ envelope: { from: s.address, to: [...message.to, ...(message.cc ?? [])] }, raw }); }
  catch (e) { throw smtpRefusal(e); }
  finally { t.close(); }
}
