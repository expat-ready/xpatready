// PF-19b (map rows 47-49; AG-10-1, -3, -5, -20, -22, -25; P-584 (1)): the one sending path for both sides. A caller
// writes a message into the outbox inside its own transaction (send); after commit it calls dispatch, and a JobPort worker
// sends each QUEUED row once through its channel's adapter. The consent gate (ConsentPort.allows) runs at send time and
// again in the worker. The rendered message (sender, Reply-To, subject, text, HTML, attachment keys) is stored through
// FilesPort at msg/<firm id>/outbox/<outbox id>.json before the row is written, and the row keeps its SHA-256 (Lead B
// ruling, 15 Nov): the worker sends nothing when the file no longer matches. One fixed layout (row 47). This folder
// imports only zod and its own files.
// PF-19p (Lead B rev 16.62, #1955): a platform account message (`platformAccount: true`, no firm) is the platform's own
// email to a person before any firm exists (sign-up's verification): EMAIL, TRANSACTIONAL, the caller's words, no person,
// no attachment; sent as "ExpatReady" from and replying to the platform setting platform.account_mail_from; no consent
// gate (the person asked for it), no firm read, no daily cap; the same outbox, file, idempotency and channel adapter.
import { z } from "zod";
import { FirmId } from "./audit.ts";
import { Channel, MessageClass, Subject, normaliseAddress, type ConsentDecision, type ConsentPort } from "./consent.ts";
import { FileKey } from "./files.ts";
import { MessageIdHeader, ProviderId } from "./mailbox.ts";

/** Sample: the platform's sending address; the firm's own name is the sender name and its contact address the Reply-To. */
export const PLATFORM_FROM = "messages@mail.expatready.example";
/** Sample (row 48's F14 risk): messages a firm may send in one day of its own time zone. */
export const DAILY_CAP = { TRIAL: 50, ACTIVE: 2000 } as const;
export const HELD_DAILY_LIMIT = "daily limit";
/** PF-19p: the sender name of a platform account message. */
export const PLATFORM_ACCOUNT_NAME = "ExpatReady";   // MAIL-LOOK: one word, as on every screen (P-926; the founder, 19 Dec, P-1123)
/** MAIL-LOOK (P-926, P-1123): the product's name as a platform account email's layout shows it (its header and "Sent by" line). The
 *  sender name above reads the same word (the founder, 19 Dec); two constants, so either can change alone. */
export const PLATFORM_BRAND_NAME = "ExpatReady";
/** Sample (PF-19p): platform.account_mail_from's default, the From and Reply-To of platform account messages. */
export const PLATFORM_ACCOUNT_FROM_SAMPLE = "no-reply@expatready.com";

const FieldName = z.string().regex(/^[a-z][a-z0-9_]*$/, "a field name (lower case, _)");
export const TemplateKey = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/, "a dotted lower-case key").max(100);
/** MAIL-LOOK (founder, 19 Dec): an email's one action, drawn by the layout as a button whose address is the link shown
 *  under it as a small fallback. The plain-text part is unchanged (it already carries the link); the HTML body leaves out
 *  the text's lines that are only that link's sentence. A label is words on one line; the link is one line too, and only an absolute http(s) link becomes a
 *  button (isButtonLink in layout/link-text.ts; any other link stays in the words). */
export const MailAction = z.strictObject({ label: z.string().trim().min(1).max(60).regex(/^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]*$/, "a label on one line"), url: z.string().min(1).max(2000).regex(/^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]*$/, "a link on one line") });
// MAIL-LOOK: a link that is not an absolute http(s) address never stops the email: the layout then draws no button and the
// words keep the link as before (isButtonLink in layout/link-text.ts), so a misconfigured app address cannot block a sign-up.
export type MailAction = z.infer<typeof MailAction>;
const Words = z.strictObject({ subject: z.string().trim().min(1).max(200).regex(/^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]*$/, "a subject on one line"), text: z.string().min(1).max(100_000), html: z.string().min(1).max(500_000).optional(), action: MailAction.optional() });
const FromTemplate = z.strictObject({ templateKey: TemplateKey, values: z.record(FieldName, z.string().max(10_000)), language: z.enum(["en", "fr"]).default("en") });

/** PF-19mi part 2 (R1.52; AG-10-9, AG-10-62 rule 3): a firm's EMAIL sent as one of its CONNECTED mailboxes (MailboxPort)
 *  instead of the platform's address: plain text, the parent's threading headers and the outside Cc kept. The gate judges
 *  the To and every Cc address (never MARKETING with Cc); the outbox, file and idempotency are the same. */
export const MailboxVia = z.strictObject({
  mailboxId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid").transform((v) => v.toLowerCase()),
  cc: z.array(z.string().min(3).max(320)).max(50).default([]),
  inReplyTo: MessageIdHeader.optional(),
  references: z.array(MessageIdHeader).max(50).default([]),
  threadKey: ProviderId.optional(),
});
export type MailboxVia = z.output<typeof MailboxVia>;

/** A24-1's case number, C-<year opened>-<running number> (C-2026-00042). */
export const CaseNumber = z.string().regex(/^C-\d{4}-\d{5,9}$/, "a case number, C-2026-00042");
/** SA5-CASE-FIELDS (SA-5-112, AG12-D30 "Every email sent from a case, automatic or staff-written, gets ' – <case number>'
 *  added to the end of the subject ... Leads and prospects get none"): the subject with the case number at its end, once.
 *  A subject that already holds the number (a reply: "Re: Documents needed – C-2026-00012") is kept as it is; one that
 *  would pass the 200-character subject limit is shortened before the number, so the number is always there. */
export function withCaseNumber(subject: string, caseNumber: string | undefined): string {
  // The number as a whole token, any letter case (break B2: C-2026-10000 is not in C-2026-100001; c-2026-00012 is it).
  if (!caseNumber || new RegExp(`(?<![0-9A-Za-z])${caseNumber.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")}(?![0-9])`, "i").test(subject)) return subject;
  const suffix = ` – ${caseNumber}`;
  let base = subject.trimEnd();
  if (base.length + suffix.length > 200) {
    // Whole characters only (break B3): an emoji family or a letter with its accent is kept whole or left out.
    let kept = "";
    for (const { segment } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(base)) { if (kept.length + segment.length + suffix.length > 200) break; kept += segment; }
    base = kept.trimEnd();
  }
  return base + suffix;
}

export const MessageSend = z.strictObject({
  platformAccount: z.undefined().optional(),
  firmId: FirmId,
  /** The person the message is to (consent is theirs); absent only for a TRANSACTIONAL message to a bare address. The
   *  gate judges the person's consent and the address's suppression. For SERVICE and MARKETING, the caller passes the
   *  subject's own address from its own record; PF-19ad makes the gate check it (Lead B, #1824). */
  person: Subject.optional(),
  channel: Channel,
  class: MessageClass,
  address: z.string().min(3).max(320),
  content: z.union([Words, FromTemplate]),
  /** Files of the same firm to attach (FilesPort keys; never a stored message under msg/). Caller HTML is trusted module
   *  output, stored as given (PF-19c's templates feed it). */
  attachments: z.array(FileKey).max(10).default([]),
  /** The caller's key: the same key in the same firm is the same message (a retry returns the first row). */
  idempotencyKey: z.string().min(1).max(200),
  /** PF-19mi part 2: send as this connected mailbox (EMAIL only, no attachment). */
  mailbox: MailboxVia.optional(),
  /** SA5-CASE-FIELDS (SA-5-112, AG12-D30): the case this email is sent from: " – <case number>" is added to the end of its
   *  subject (withCaseNumber), automatic or staff-written alike. A lead's or prospect's message names none. */
  caseNumber: CaseNumber.optional(),
});
/** PF-19p: a platform account message. Never a firm's, never marketing, never a copy (no person, no attachment). */
export const PlatformAccountSend = z.strictObject({
  platformAccount: z.literal(true),
  channel: z.literal("EMAIL"),
  class: z.literal("TRANSACTIONAL"),
  address: z.string().min(3).max(320),
  content: Words,
  /** The same key among platform account messages is the same message. */
  idempotencyKey: z.string().min(1).max(200),
});
export type MessageSend = z.input<typeof MessageSend>;
export type PlatformAccountSendInput = z.input<typeof PlatformAccountSend>;
/** Either a firm's message or a platform account message, never both and never neither (each side is strict). */
export const AnyMessageSend = z.discriminatedUnion("platformAccount", [MessageSend, PlatformAccountSend]);
type AnySend = z.output<typeof AnyMessageSend>;
export const isPlatformAccount = (m: AnySend): m is z.output<typeof PlatformAccountSend> => m.platformAccount === true;

/** The stored, rendered message (the worker sends exactly this). */
export type Rendered = {
  /** null: a platform account message (PF-19p). */
  outboxId: string; firmId: string | null; channel: Channel; class: MessageClass; to: string;
  from: { name: string; address: string }; replyTo: string; subject: string; text: string; html: string; attachments: string[];
  /** PF-19mi part 2: sent as this connected mailbox (its Cc in kept form). */
  mailbox?: MailboxVia;
};
export type OutboxState = "QUEUED" | "SENT" | "DELIVERED" | "BOUNCED" | "FAILED" | "SUPPRESSED";
/** `repeated`: the idempotency key was used before, and this is that first row as it is now. */
export type SendResult = { outboxId: string; state: OutboxState; reason: string | null; repeated: boolean };

/** PF-19mi-2b (Lead 48, 7 Dec, question 3 on #5612: "must be refused"): the addresses a mailbox send also asks the
 *  suppression list about, each as TRANSACTIONAL: every Cc in its kept form, and the To's and each Cc's form without a
 *  `+tag` ("supp+1@x" is checked as "supp@x" too), so a suppressed person is not reached by a tag on their own address.
 *  Deduplicated, in order; the To itself is the main decision's. Unconfirmed: no counsel. */
export function untaggedAddress(kept: string): string | null {
  const at = kept.lastIndexOf("@"), plus = kept.indexOf("+");
  return plus > 0 && plus < at ? kept.slice(0, plus) + kept.slice(at) : null;
}
export function mailboxGateAddresses(to: string, cc: readonly string[]): string[] {
  const keptCc = cc.map((a) => normaliseAddress("EMAIL", a)), keptTo = normaliseAddress("EMAIL", to);
  const out = [...keptCc, ...[keptTo, ...keptCc].map(untaggedAddress).filter((a): a is string => !!a)];
  return [...new Set(out)].filter((a) => a !== keptTo);
}
/** PF-19mi part 2: why a mailbox send cannot be written at all (null: it may). EMAIL only; no attachment (the mailbox sends
 *  plain text; attachments are R1.52-later); TRANSACTIONAL only: a SERVICE or MARKETING email owes the one-click
 *  unsubscribe headers (PF-19b), which a mailbox send does not write yet, so neither goes out as a mailbox (review 1 on
 *  #5612; CASL reading Unconfirmed: no counsel). */
export function mailboxRefusal(m: { channel: Channel; class: MessageClass; attachments: readonly string[]; mailbox?: MailboxVia }): string | null {
  if (!m.mailbox) return null;
  if (m.channel !== "EMAIL") return "only an email can be sent as a mailbox";
  if (m.attachments.length) return "a message sent as a mailbox carries no attachment yet";
  if (m.class !== "TRANSACTIONAL") return `a ${m.class.toLowerCase()} email cannot be sent as a mailbox yet: it needs the unsubscribe link, which only the platform's address adds`;
  return null;
}

/** Why the gate stopped a message, as the row keeps it (AG-10-27): `SUPPRESSED: HARD_BOUNCE`, `NO_CONSENT: MARKETING`. */
export function gateReason(d: ConsentDecision): string | null {
  if (d.allowed) return null;
  return d.reason === "SUPPRESSED" ? `SUPPRESSED: ${d.suppression}` : `${d.reason}: ${d.purpose}`;
}

export interface MessagePort<Tx = unknown> {
  /** Writes one message into the outbox inside the caller's transaction: QUEUED, or SUPPRESSED with the gate's reason. */
  send(tx: Tx, m: MessageSend | PlatformAccountSendInput): Promise<SendResult>;
  /** After the caller's commit: queues the worker for these outbox rows (a sweep finds any row a crash left unqueued).
   *  `null`: platform account rows (PF-19p). */
  dispatch(firmId: string | null, outboxIds: string[]): Promise<void>;
}

/** PF-21rs R0 (QA-757): the words a firm's message was sent with, read back from its stored message inside that firm's
 *  scope: its subject and text only (never its address, sender or html). null when the message is not that firm's, or its
 *  stored file is missing or no longer matches the row's rendered_hash (never re-rendered from today's data). */
export interface MessageWordsPort {
  storedWords(firmId: string, outboxId: string): Promise<{ subject: string; text: string } | null>;
}

/** Refused: an unknown template, a field the template needs and the caller did not give, a missing attachment. */
export class MessageRefused extends Error {
  constructor(message: string) { super(message); this.name = "MessageRefused"; }
}

/** A concurrent send with the same key committed first, after this caller's snapshot (REPEATABLE READ): nothing was
 *  written; run the caller's transaction again and send answers the first row (repeated: true). */
export class MessageRepeated extends Error {
  constructor(readonly idempotencyKey: string) { super(`a concurrent send used idempotency key ${idempotencyKey} first: retry, and the retry answers that message`); this.name = "MessageRepeated"; }
}

/** Plain named-field replacement ({{ field }}); a field without a value is refused, never sent blank. */
export function fillFields(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g, (_, f: string) => {
    if (!Object.hasOwn(values, f)) throw new MessageRefused(`the template needs the field "${f}"`);
    return values[f];
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** What the one layout draws for a firm (PF-13): its sender name, brand colour, footer and logo link. Never the tagline,
 *  banner or favicon (P-629). Unset values are ExpatReady's neutral look. */
export type LayoutBrand = { name: string; colour?: string | null; footer?: string | null; logoUrl?: string | null };
/** The one fixed layout (row 47), as a plain string: the firm's name on top, the body, a line naming who sent it, and
 *  with PF-13 the firm's colour and footer. A platform account message (`replyable` false) is not answered by a person,
 *  so its line says only who sent it. The fake stores this; the real adapter draws the same values with react-email
 *  (api/src/platform/messages/layout/email-layout.ts, PF-13; ports stay zod only). */
export function layout(brand: string | LayoutBrand, subject: string, text: string, html?: string, replyable = true): string {
  const b = typeof brand === "string" ? { name: brand } : brand, firmName = b.name, colour = /^#[0-9a-f]{6}$/.test(b.colour ?? "") ? b.colour : "#1f4e79";
  const body = html ?? text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const footer = b.footer ? `<div style="padding:16px 24px 0;font-size:12px;color:#616e7c">${esc(b.footer).replace(/\n/g, "<br>")}</div>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(subject)}</title></head><body style="margin:0;background:#f4f5f7;font-family:Arial,sans-serif;color:#1f2933">`
    + `<div style="max-width:600px;margin:0 auto;background:#fff"><div style="padding:16px 24px;border-bottom:3px solid ${colour};font-weight:bold">${esc(firmName)}</div>`
    + `<div style="padding:24px">${body}</div>${footer}<div style="padding:16px 24px;font-size:12px;color:#616e7c">Sent by ${esc(firmName)}.${replyable ? " Reply to this email to reach them." : ""}</div></div></body></html>`;
}

/** Renders a checked message for its firm's sender (shared by the adapter and the fake, so both store the same shape).
 *  A platform account message (PF-19p) is from "ExpatReady" at `platformFrom`, which is also its Reply-To. */
export function render(outboxId: string, m: z.output<typeof MessageSend>, sender: { name: string; replyTo: string; brand?: LayoutBrand }, words: { subject: string; text: string; html?: string }): Rendered;
export function render(outboxId: string, m: z.output<typeof PlatformAccountSend>, platformFrom: string, words: { subject: string; text: string; html?: string }): Rendered;
export function render(outboxId: string, m: AnySend, sender: { name: string; replyTo: string; brand?: LayoutBrand } | string, words: { subject: string; text: string; html?: string }): Rendered {
  const base = { outboxId, channel: m.channel, class: m.class, to: normaliseAddress(m.channel, m.address), subject: words.subject, text: words.text };
  if (isPlatformAccount(m)) {
    if (typeof sender !== "string") throw new TypeError("render: a platform account message takes the platform's From address");
    return { ...base, firmId: null, from: { name: PLATFORM_ACCOUNT_NAME, address: sender }, replyTo: sender, html: layout(PLATFORM_BRAND_NAME, words.subject, words.text, words.html, false), attachments: [] };
  }
  if (typeof sender === "string") throw new TypeError("render: a firm's message takes its firm's sender");
  return {
    ...base, firmId: m.firmId.toLowerCase(), from: { name: sender.name, address: PLATFORM_FROM }, replyTo: sender.replyTo,
    html: layout(sender.brand ?? sender.name, words.subject, words.text, words.html), attachments: m.attachments,
    ...(m.mailbox ? { mailbox: { ...m.mailbox, cc: [...new Set(m.mailbox.cc.map((a) => normaliseAddress("EMAIL", a)))] } } : {}),
  };
}

export type FakeMessages = MessagePort & { readonly sent: ReadonlyArray<Rendered>; readonly outbox: ReadonlyArray<SendResult & { rendered: Rendered }> };

/** The fake: the same input, gate and rendering as the adapter, in memory; dispatch delivers each QUEUED row once.
 *  Templates are `templates[key]` (subject and body with {{ fields }}); senders by firm id. No daily cap (the adapter's
 *  counter is proved by its own test). */
export function fakeMessages(o: { consent: ConsentPort; senders: Record<string, { name: string; replyTo: string }>; templates?: Record<string, { subject: string; body: string }>; platformFrom?: string }): FakeMessages {
  const outbox: (SendResult & { rendered: Rendered; key: string; delivered: boolean })[] = [], sent: Rendered[] = [];
  return {
    get sent() { return sent.map((r) => ({ ...r })); },
    get outbox() { return outbox.map(({ key: _k, delivered: _d, ...r }) => ({ ...r })); },
    async send(tx, input) {
      const m = AnyMessageSend.parse(input), key = `${isPlatformAccount(m) ? "platform" : m.firmId.toLowerCase()}|${m.idempotencyKey}`;
      const had = outbox.find((r) => r.key === key);
      if (had) return { outboxId: had.outboxId, state: had.state, reason: had.reason, repeated: true };
      if (isPlatformAccount(m)) {   // PF-19p: no firm, no gate
        const row = { outboxId: crypto.randomUUID(), state: "QUEUED" as const, reason: null, repeated: false, key, delivered: false, rendered: undefined as unknown as Rendered };
        row.rendered = render(row.outboxId, m, o.platformFrom ?? PLATFORM_ACCOUNT_FROM_SAMPLE, m.content);
        outbox.push(row);
        return { outboxId: row.outboxId, state: row.state, reason: null, repeated: false };
      }
      const firm = m.firmId.toLowerCase();
      const sender = o.senders[firm];
      if (!sender) throw new MessageRefused(`firm ${firm} has no sender`);
      let words: { subject: string; text: string; html?: string };
      if ("templateKey" in m.content) {
        const t = o.templates?.[m.content.templateKey];
        if (!t) throw new MessageRefused(`no template ${m.content.templateKey}`);
        words = { subject: fillFields(t.subject, m.content.values), text: fillFields(t.body, m.content.values) };
      } else words = m.content;
      if (m.channel === "EMAIL") words = { ...words, subject: withCaseNumber(words.subject, m.caseNumber) };   // SA5-CASE-FIELDS, as Messages.send
      const refused = mailboxRefusal(m);
      if (refused) throw new MessageRefused(refused);
      let d = await o.consent.allows(tx, { firmId: m.firmId, subject: m.person, channel: m.channel, address: m.address, class: m.class });
      // As Messages.ccGate (review nit 4; PF-19mi-2b: the +tag forms too): the first refusal is the answer.
      for (const a of m.mailbox ? mailboxGateAddresses(m.address, m.mailbox.cc) : []) { if (!d.allowed) break; const c = await o.consent.allows(tx, { firmId: m.firmId, channel: "EMAIL", address: a, class: "TRANSACTIONAL" }); if (!c.allowed) { d = c; break; } }
      const row = { outboxId: crypto.randomUUID(), state: d.allowed ? "QUEUED" as const : "SUPPRESSED" as const, reason: gateReason(d), repeated: false, key, delivered: false, rendered: undefined as unknown as Rendered };
      row.rendered = render(row.outboxId, m, sender, words);
      outbox.push(row);
      return { outboxId: row.outboxId, state: row.state, reason: row.reason, repeated: false };
    },
    async dispatch(firmId, ids) {
      const f = firmId?.toLowerCase() ?? null;
      for (const r of outbox) if (ids.includes(r.outboxId) && r.rendered.firmId === f && r.state === "QUEUED" && !r.delivered) { r.delivered = true; sent.push(r.rendered); }
    },
  };
}
