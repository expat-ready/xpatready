// PF-19mc / PF-19mi part 2 (AG-10-9): the one plain-text message both mailbox adapters send, as RFC 5322 text. Gmail takes
// it base64url-encoded in `raw`; Microsoft Graph's sendMail takes it base64-encoded with Content-Type text/plain
// (user-sendmail, "When using MIME format … all encoded in base64", read 7 Dec). Moved out of gmail.ts (L-52m) unchanged.
import { MailboxOutgoing } from "../../../../../ports/mailbox.ts";

/** RFC 2047 for a header with any non-ASCII character. */
const header = (v: string) => (/^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, "utf8").toString("base64")}?=`);

/** The message as RFC 5322 text: every header value one line (checked by MailboxOutgoing, so nothing adds a header of its
 *  own); a reply keeps In-Reply-To and the whole References chain (RFC 5322 §3.6.4: the parent's References, then the
 *  parent's Message-ID), folded one id a line (§2.2.3: lines of at most 998; break m6); Cc as given. */
export function mimeText(input: MailboxOutgoing): string {
  const m = MailboxOutgoing.parse(input);
  const refs = [...new Set([...(m.references ?? []), ...(m.in_reply_to ? [m.in_reply_to] : [])])];
  // To and Cc folded one address a line, as References (PF-19mi-2b, review nit A: 50 long addresses exceed 998 on one line).
  const lines = [`To: ${m.to.join(",\r\n ")}`, ...(m.cc?.length ? [`Cc: ${m.cc.join(",\r\n ")}`] : []), `Subject: ${header(m.subject)}`,
    ...(m.in_reply_to ? [`In-Reply-To: ${m.in_reply_to}`] : []), ...(refs.length ? [`References: ${refs.join("\r\n ")}`] : []),
    "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(m.text, "utf8").toString("base64")];
  return lines.join("\r\n");
}
