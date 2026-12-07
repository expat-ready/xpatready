// PF-19mx (R1.52, map row 52; AG-10-4 "Other provider (IMAP/SMTP) … all three in Release 1"; "An IMAP connection SHALL
// feed the same sync, matching and Sorter path as an OAuth connection"): MailboxIo for a mailbox reached by its IMAP and
// SMTP servers and an app password. IMAP through `imapflow` (tech gate row 18), SMTP through smtp.ts (`nodemailer`).
//  * TLS required (AG-10-4 "credential- and token-encrypted"): "TLS" is implicit TLS; "STARTTLS" must upgrade
//    (imapflow's `doSTARTTLS: true` refuses a server that does not offer it, before the password is sent); certificates
//    are checked. ImapSettings has no plain-text choice at all.
//  * Where we connect: a name that resolves to a private, loopback or link-local address, and a port that is not a mail
//    port (IMAP 993 and 143, SMTP 465 and 587), are HOST_REFUSED before any connection (a person's input never reaches
//    our own network). Tests pass `allowLocal` with the stand-in's CA.
//  * The cursor is `<UIDVALIDITY>:<last UID seen>` of the INBOX (RFC 3501 §2.3.1.1). A changed UIDVALIDITY means the UIDs
//    were renumbered: the INBOX is listed again from the start, and the sync's own duplicate check (one row per firm,
//    mailbox and provider id) keeps every message once, because a message's id is its Message-ID, not its UID:
//    `m.<base64url of the Message-ID>`; only a message with no usable Message-ID gets `u.<UIDVALIDITY>.<UID>` (such a
//    message could come again after a renumbering: it has nothing else to know it by).
//  * fetchMessage reads the envelope and the first text/plain part, decoded (base64 or quoted-printable, then its
//    charset); `thread_key` is the id of the message it answers (In-Reply-To), else its own (IMAP has no provider thread;
//    the sync also threads by In-Reply-To).
//  * send: SMTP, then the same bytes appended to the Sent folder (\Sent special use, else "Sent"), best effort: the
//    message has gone, so a failed copy is answered (`keptInSent: false`), never thrown (a retry would send twice).
//  * Nothing here logs; imapflow's own logger is off (it would log addresses). A refusal carries our words only.
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { ImapFlow, type FetchMessageObject, type MessageAddressObject, type MessageStructureObject } from "imapflow";
import { ImapSettings, MailboxChanges, MailboxMessage, MailboxProbe, MailboxRefused, type MailboxIo, type MailboxOutgoing } from "../../../../../../ports/mailbox.ts";
import { composeOutgoing, smtpSend, smtpVerify, type SmtpOptions } from "./smtp.ts";

/** How long one IMAP step may take (Sample: no source number). */
export const IMAP_TIMEOUT_MS = 20_000;
export const IMAP_PORTS: readonly number[] = [993, 143], SMTP_PORTS: readonly number[] = [465, 587];
/** A message's id is at most this long (ProviderId's 1,024, with room for the prefix). */
const MAX_ID = 1000;

export type ImapOptions = SmtpOptions & {
  /** Tests only: allow loopback and private addresses and any port (the local stand-in server). */
  allowLocal?: boolean;
};

const PRIVATE = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) PRIVATE.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["::ffff:0:0", 96], ["64:ff9b::", 96]] as const) PRIVATE.addSubnet(net, bits, "ipv6");

/** Refuses a host or port we never connect to (HOST_REFUSED). */
export async function checkHost(host: string, port: number, ports: readonly number[], o: ImapOptions): Promise<void> {
  if (o.allowLocal) return;
  if (!ports.includes(port)) throw new MailboxRefused("HOST_REFUSED", `That port is not a mail port: use ${ports.join(" or ")}.`);
  let addrs: { address: string; family: number }[];
  try { addrs = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true }); }
  catch { throw new MailboxRefused("TIMEOUT", "That server name could not be found."); }
  if (!addrs.length || addrs.some((a) => PRIVATE.check(a.address, a.family === 6 ? "ipv6" : "ipv4"))) throw new MailboxRefused("HOST_REFUSED", "That server is on a private network; use your provider's public server name.");
}

/** An imapflow error → our refusal. */
export function imapRefusal(e: unknown): MailboxRefused {
  if (e instanceof MailboxRefused) return e;
  const x = e as { authenticationFailed?: boolean; code?: unknown; message?: unknown; serverResponseCode?: unknown };
  const code = String(x.code ?? ""), msg = String(x.message ?? "");
  if (x.authenticationFailed || x.serverResponseCode === "AUTHENTICATIONFAILED" || code === "AuthenticationFailure") return new MailboxRefused("AUTH_FAILED", "The incoming (IMAP) server refused the user name or app password.");
  if (/STARTTLS|TLS|SSL|certificate|self.signed|wrong version|CERT_|EPROTO/i.test(`${code} ${msg}`)) return new MailboxRefused("TLS_REFUSED", "The incoming (IMAP) server did not give a secure (TLS) connection we could check; nothing was sent unencrypted.");
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|ENOTFOUND|EHOSTUNREACH|ENETUNREACH|timeout|NoConnection|ClosedAfterConnect/i.test(`${code} ${msg}`)) return new MailboxRefused("TIMEOUT", "The incoming (IMAP) server could not be reached at that name and port.");
  return new MailboxRefused("PROVIDER_ERROR", "The incoming (IMAP) server refused the request.");
}

/** "<a@b>" → "m.<base64url>"; none or too long → "u.<validity>.<uid>". */
export function imapMessageId(messageId: string | undefined | null, validity: bigint | number | string, uid: number): string {
  const v = (messageId ?? "").trim();
  if (/^<[!-;=?-~]+>$/.test(v)) { const id = `m.${Buffer.from(v, "utf8").toString("base64url")}`; if (id.length <= MAX_ID) return id; }
  return `u.${String(validity)}.${uid}`;
}
const decodeId = (id: string): { mid: string } | { validity: string; uid: number } | null => {
  if (id.startsWith("m.")) { const mid = Buffer.from(id.slice(2), "base64url").toString("utf8"); return /^<[!-;=?-~]+>$/.test(mid) ? { mid } : null; }
  const m = /^u\.([0-9]{1,20})\.([0-9]{1,10})$/.exec(id);
  return m ? { validity: m[1]!, uid: Number(m[2]) } : null;
};

const addr = (a: MessageAddressObject[] | undefined): string[] => (a ?? []).map((x) => (x.address ?? "").trim()).filter(Boolean);

/** Quoted-printable (RFC 2045 §6.7) to bytes. */
function fromQp(s: string): Buffer {
  const t = s.replace(/=\r?\n/g, ""), out: number[] = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(t.slice(i + 1, i + 3))) { out.push(parseInt(t.slice(i + 1, i + 3), 16)); i += 2; }
    else out.push(...Buffer.from(t[i]!, "latin1"));
  }
  return Buffer.from(out);
}
/** A body part's bytes as text: transfer encoding, then charset (an unknown charset is read as UTF-8). */
export function decodePart(raw: Buffer, encoding: string | undefined, charset: string | undefined): string {
  const enc = (encoding ?? "7bit").toLowerCase();
  const bytes = enc === "base64" ? Buffer.from(raw.toString("latin1").replace(/[^A-Za-z0-9+/=]/g, ""), "base64") : enc === "quoted-printable" ? fromQp(raw.toString("latin1")) : raw;
  let dec: TextDecoder;
  try { dec = new TextDecoder((charset ?? "utf-8").toLowerCase()); } catch { dec = new TextDecoder("utf-8"); }
  return dec.decode(bytes);
}
/** The first text/plain part (its IMAP part number) in a structure; a single-part message's body is part "1". */
function textPart(n: MessageStructureObject | undefined): { part: string; node: MessageStructureObject } | null {
  if (!n) return null;
  if (n.type === "text/plain" && n.disposition !== "attachment") return { part: n.part ?? "1", node: n };
  for (const c of n.childNodes ?? []) { const t = textPart(c); if (t) return t; }
  return null;
}

export class ImapMailbox implements MailboxIo<ImapSettings> {
  readonly provider = "IMAP" as const;
  constructor(private readonly o: ImapOptions = {}) {}

  /** One signed-in IMAP session for `work`, always logged out after. */
  private async session<T>(s0: ImapSettings, work: (c: ImapFlow) => Promise<T>): Promise<T> {
    const s = ImapSettings.parse(s0);
    await checkHost(s.imap_host, s.imap_port, IMAP_PORTS, this.o);
    const c = new ImapFlow({
      host: s.imap_host, port: s.imap_port, secure: s.imap_tls === "TLS", doSTARTTLS: s.imap_tls === "STARTTLS" ? true : undefined,
      auth: { user: s.user, pass: s.password }, logger: false, emitLogs: false, disableAutoIdle: true, disableCompression: true,
      connectionTimeout: IMAP_TIMEOUT_MS, greetingTimeout: IMAP_TIMEOUT_MS, socketTimeout: IMAP_TIMEOUT_MS,
      tls: { rejectUnauthorized: true, minVersion: "TLSv1.2", servername: s.imap_host, ...(this.o.ca ? { ca: this.o.ca } : {}) },
    });
    c.on("error", () => undefined);
    try { await c.connect(); } catch (e) { c.close(); throw imapRefusal(e); }
    try { return await work(c); }
    catch (e) { throw imapRefusal(e); }
    finally { await c.logout().catch(() => c.close()); }
  }

  /** Both servers sign in; the cursor is the INBOX's UIDVALIDITY and its last UID (new mail only from here). */
  async probe(conn: ImapSettings): Promise<MailboxProbe> {
    const s = ImapSettings.parse(conn);
    const cursor = await this.session(s, async (c) => {
      const box = await c.mailboxOpen("INBOX", { readOnly: true });
      return `${box.uidValidity}:${Math.max(0, box.uidNext - 1)}`;
    });
    await checkHost(s.smtp_host, s.smtp_port, SMTP_PORTS, this.o);
    await smtpVerify(s, this.o);
    return MailboxProbe.parse({ address: s.address, cursor });
  }

  async listChanges(conn: ImapSettings, cursor: string): Promise<MailboxChanges> {
    const m = /^([0-9]{1,30}):([0-9]{1,30})$/.exec(cursor);
    if (!m) throw new MailboxRefused("PROVIDER_ERROR", "The mailbox's sync position is not readable: check the mailbox.");
    return this.session(conn, async (c) => {
      const box = await c.mailboxOpen("INBOX", { readOnly: true }), validity = String(box.uidValidity);
      // A renumbered INBOX: from the start again (no message is lost; duplicates stop at the sync's id check).
      const after = validity === m[1] ? Number(m[2]) : 0;
      const found = (await c.search({ uid: `${after + 1}:*` }, { uid: true })) || [];
      // "n:*" names the largest UID even when it is below n (RFC 3501 §9): only UIDs past the cursor count.
      const uids = [...new Set(found)].filter((u) => u > after).sort((a, b) => a - b).slice(0, 100);
      if (!uids.length) return MailboxChanges.parse({ message_ids: [], cursor: `${validity}:${after}` });
      const ids = new Map<number, string>();
      for await (const f of c.fetch(uids.join(","), { uid: true, envelope: true }, { uid: true })) ids.set(f.uid, imapMessageId(f.envelope?.messageId, validity, f.uid));
      return MailboxChanges.parse({ message_ids: uids.map((u) => ids.get(u) ?? `u.${validity}.${u}`), cursor: `${validity}:${uids.at(-1)}` });
    });
  }

  async fetchMessage(conn: ImapSettings, id: string): Promise<MailboxMessage> {
    const key = decodeId(id);
    if (!key) throw new MailboxRefused("NOT_FOUND", "That message is no longer in the mailbox.");
    return this.session(conn, async (c) => {
      const box = await c.mailboxOpen("INBOX", { readOnly: true }), validity = String(box.uidValidity);
      let uid: number | undefined;
      if ("mid" in key) {
        const hits = (await c.search({ header: { "message-id": key.mid } }, { uid: true })) || [];
        for (const u of hits.sort((a, b) => a - b)) { const f = await c.fetchOne(String(u), { uid: true, envelope: true }, { uid: true }); if (f && f.envelope?.messageId?.trim() === key.mid) { uid = u; break; } }
      } else if (key.validity === validity) uid = key.uid;
      if (uid === undefined) throw new MailboxRefused("NOT_FOUND", "That message is no longer in the mailbox.");
      const f: FetchMessageObject | false = await c.fetchOne(String(uid), { uid: true, envelope: true, bodyStructure: true, internalDate: true }, { uid: true });
      if (!f || !f.envelope) throw new MailboxRefused("NOT_FOUND", "That message is no longer in the mailbox.");
      const t = textPart(f.bodyStructure);
      let text = "";
      if (t) {
        const b = await c.fetchOne(String(uid), { uid: true, bodyParts: [t.part] }, { uid: true });
        const raw = b ? b.bodyParts?.get(t.part) : undefined;
        if (raw) text = decodePart(raw, t.node.encoding, t.node.parameters?.charset).slice(0, 1_000_000);
      }
      const e = f.envelope, own = imapMessageId(e.messageId, validity, uid);
      const parentId = e.inReplyTo ? imapMessageId(e.inReplyTo.trim().split(/\s+/)[0], "0", 0) : null;
      const when = e.date instanceof Date && !isNaN(e.date.getTime()) ? e.date : f.internalDate instanceof Date ? f.internalDate : new Date(String(f.internalDate ?? Date.now()));
      return MailboxMessage.parse({
        provider_message_id: id, thread_key: parentId && parentId.startsWith("m.") ? parentId : own,
        rfc_message_id: e.messageId?.trim().slice(0, 998) || null, in_reply_to: e.inReplyTo?.trim().split(/\s+/)[0]?.slice(0, 998) || null,
        from: addr(e.from)[0] ?? "", to: addr(e.to).slice(0, 500), cc: addr(e.cc).slice(0, 500),
        subject: e.subject ? e.subject.replace(/[\r\n]+/g, " ").slice(0, 998) : null, sent_at: (isNaN(when.getTime()) ? new Date() : when).toISOString(), text,
      });
    });
  }

  /** SMTP, then the same bytes into Sent; the id is the Message-ID's, as the sync will see the copy. */
  async send(conn: ImapSettings, message: MailboxOutgoing): Promise<{ provider_message_id: string; keptInSent: boolean }> {
    const s = ImapSettings.parse(conn);
    await checkHost(s.smtp_host, s.smtp_port, SMTP_PORTS, this.o);
    const { raw, messageId } = await composeOutgoing(s.address, message);
    await smtpSend(s, message, raw, this.o);
    // The message has gone: a copy that cannot be kept in Sent never makes the caller send it again (an outbox retry
    // would send twice), so the copy is best effort and the answer says whether it was kept.
    const keptInSent = await this.session(s, async (c) => {
      const boxes = await c.list();
      const sent = boxes.find((b) => b.specialUse === "\\Sent") ?? boxes.find((b) => /^sent( items| messages)?$/i.test(b.path));
      if (!sent) return false;
      return (await c.append(sent.path, raw, ["\\Seen"])) !== false;
    }).catch(() => false);
    return { provider_message_id: imapMessageId(messageId, "0", 0), keptInSent };
  }
}
