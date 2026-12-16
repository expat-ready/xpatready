// FO-11 part (d) and the STOP of part (e) (L-11i; P-574 (4); A11 5.8; AG-10 channels): Meta's WhatsApp Cloud API webhook,
// POST /api/hooks/whatsapp (and its GET subscription handshake). Public under /api/hooks as Stripe's: no session; Meta
// signs the raw body with the platform's one Meta app secret (X-Hub-Signature-256: sha256=<HMAC-SHA256 hex>).
//   * The signature first: no header, a wrong one or no raw body → 400, and nothing is read, stored or looked up. The
//     envelope's schema runs after it (as the Stripe door, PF-28 amendment 1).
//   * Each change names the firm's WhatsApp number (metadata.phone_number_id); its firm comes from the connection lookup
//     (WaConnectionLookup: L-11a's connection store, the id only, null when no firm has connected that number). An unknown
//     number is answered 200 and stores nothing (Meta would retry a refusal for days).
//   * As that firm (withFirm), in one transaction per change: each message is stored once by its Meta id (fo_wa_message,
//     unique firm_id + wamid; a redelivery changes nothing) on the firm's person whose phone (fo_person.phone_e164) is the
//     sender's, when exactly one person has it (else unmatched: never a guess); one audit line of ids only; the person's
//     words never reach an audit line, an event or a log.
//   * STOP (the whole message, any case, an ending . or ! allowed): the number is suppressed for WhatsApp in the firm
//     (ConsentPort.suppress, reason STOP: nothing more goes to it by WhatsApp, transactional included) and, for a matched
//     person, both WhatsApp consents are withdrawn (ConsentPort.withdraw via STOP: the opt-in and marketing). Only on the
//     message's first delivery.
//   * Each status (sent, delivered, read, failed) moves the firm's own WhatsApp outbox row it names
//     (platform/messages/channels/whatsapp/statuses.ts).
// A failure rolls its change back and answers 500, so Meta retries; what was stored stays stored once. CASL reading of the
// STOP word: Unconfirmed, no counsel.
import { HttpException } from "@nestjs/common";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ConsentPort } from "../../../../ports/consent.ts";
import { withFirm } from "../../platform/firm-scope.ts";
import { parseInput } from "../../platform/http/input.ts";
import { phoneE164Exact } from "../duplicates/phone.ts";
import { applyWhatsAppStatus, type WaStatusResult, type WaStatusUpdate } from "../../platform/messages/channels/whatsapp/statuses.ts";
import { logPort } from "../../platform/observability/log.ts";

type Tx = Prisma.TransactionClient;
export const WHATSAPP_HOOK_PATH = "/api/hooks/whatsapp";
export const ACTOR = "system:whatsapp-webhook";
export const STOP_ACTOR = "system:whatsapp-stop";

/** The firm a connected WhatsApp number belongs to (Assumes, agreed with L-11a: their connection store answers it, the
 *  firm id only; phone_number_id is unique across firms). */
export type WaConnectionLookup = { firmOfPhoneNumber(phoneNumberId: string): Promise<string | null> };
/** The server's lookup (Lead 56, Q1 on #5715): L-11a's fo_whatsapp_account by its unique phone_number_id, through the
 *  narrow definer fo_whatsapp_number_firm (the firm id only, null for a number no firm has connected). */
export function accountConnections(db: { $queryRaw<T>(q: TemplateStringsArray, ...v: unknown[]): Promise<T> }): WaConnectionLookup {
  return { firmOfPhoneNumber: async (id) => (await db.$queryRaw<{ f: string | null }[]>`select fo_whatsapp_number_firm(${id}) as f`)[0]?.f ?? null };
}
/** A lookup over a fixed map: suites (no number: every event unmatched). */
export function fixedConnections(entries: Record<string, string> = {}): WaConnectionLookup {
  const m = new Map(Object.entries(entries));
  return { firmOfPhoneNumber: async (id) => m.get(id) ?? null };
}

export class WaSignatureError extends Error { constructor() { super("the X-Hub-Signature-256 header does not match this body"); this.name = "WaSignatureError"; } }
/** Meta's webhook signature: `sha256=` and the hex HMAC-SHA256 of the exact raw bytes under the app secret (a string is
 *  its UTF-8 bytes; the door passes the bytes it received, never a decoded copy: breaker m5). Throws WaSignatureError
 *  unless it matches (compared in constant time). */
export function verifyMetaSignature(rawBody: Buffer | string, header: string | undefined, appSecret: string): void {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(typeof header === "string" ? header.trim() : "");
  if (!m || !appSecret) throw new WaSignatureError();
  const want = createHmac("sha256", appSecret).update(typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody).digest();
  const got = Buffer.from(m[1].toLowerCase(), "hex");
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new WaSignatureError();
}
/** The header Meta would send for this body (suites sign recorded payloads with it). */
export const signMeta = (rawBody: Buffer | string, appSecret: string) => `sha256=${createHmac("sha256", appSecret).update(typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody).digest("hex")}`;

const Digits = z.string().regex(/^[0-9]{1,30}$/);
// Breaker M2 on d93f32f4: Meta's time as text or a number; a received text up to 65536 characters (never Meta's send
// limit), its NUL characters dropped (PostgreSQL stores none: breaker M3); a wamid up to 180, so `<wamid>:<status>` is
// never cut (breaker m6).
const Seconds = z.union([z.string().regex(/^[0-9]{1,12}$/), z.number().int().min(0).max(999_999_999_999)]).transform((s) => new Date(Number(s) * 1000));
const Wamid = z.string().regex(/^[\x21-\x7e]{1,180}$/);
const Words = z.string().max(65536).transform((t) => t.split("\u0000").join(""));
/** One inbound message (Meta's `messages[]` item). Not strict: Meta adds fields and types; the signature proves who sent it. */
const InMessage = z.object({
  from: Digits, id: Wamid, timestamp: Seconds, type: z.string().regex(/^[a-z_]{1,30}$/),
  text: z.object({ body: Words }).optional(),
  button: z.object({ text: Words.optional() }).optional(),
  interactive: z.object({ button_reply: z.object({ title: Words }).optional(), list_reply: z.object({ title: Words }).optional() }).optional(),
});
const InStatus = z.object({
  id: Wamid, status: z.string().max(30), timestamp: Seconds,
  errors: z.array(z.object({ code: z.unknown().optional() })).max(10).optional(),
});
const Change = z.object({
  field: z.string().max(60),
  value: z.object({
    messaging_product: z.string().max(30).optional(),
    metadata: z.object({ phone_number_id: Digits }).optional(),
    // Each item is read on its own (below): one item our schema refuses is skipped, never the whole delivery (breaker M2).
    messages: z.array(z.unknown()).max(100).optional(),
    statuses: z.array(z.unknown()).max(100).optional(),
  }),
});
/** Meta's envelope: `{ object: "whatsapp_business_account", entry: [{ id, changes: [...] }] }`. */
export const WaEnvelope = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(z.object({ id: z.string().max(60), changes: z.array(Change).max(50) })).min(1).max(50),
});
export type WaInboundMessage = { wamid: string; phoneNumberId: string; fromE164: string; kind: string; body: string | null; sentAt: Date };

const STOP = /^STOP[.!]?$/;
/** The STOP word: the whole message, any case, invisible characters dropped, an ending . or ! allowed. */
export const isStop = (body: string | null) => body !== null && STOP.test(body.normalize("NFKC").replace(/[\u200B-\u200F\u2060\uFEFF]/g, "").trim().toUpperCase());

const problem = (status: number, code: string, title: string, detail: string) => new HttpException({ type: `https://expatready.local/problems/${code.toLowerCase().replace(/_/g, "-")}`, title, status, detail, code }, status);
const STATUSES = new Set(["sent", "delivered", "read", "failed"]);

export type WhatsAppHookPorts = {
  connections: WaConnectionLookup; consent: ConsentPort<Tx>; audit: AuditPort<Tx>;
  /** The platform's Meta app secret (PLATFORM_WHATSAPP_APP_SECRET); null: the door answers 503. */
  appSecret: string | null;
  /** The subscription handshake's verify token (PLATFORM_WHATSAPP_VERIFY_TOKEN); null: the handshake is refused. */
  verifyToken: string | null;
};
export type HookAnswer = { received: true; messages: number; repeated: number; stops: number; statuses: Partial<Record<WaStatusResult, number>>; unmatchedNumbers: number; skipped: number };
/** The handshake's query (PF-28, review I1): strict, so an unknown field is 422; each field optional, so a missing one
 *  is the handshake's own 403, never a schema error. */
export const WaHandshakeQuery = z.strictObject({   // strictObject, not .strict(): J-10 W3 reads its fields
  "hub.mode": z.string().max(40).optional(), "hub.verify_token": z.string().max(256).optional(), "hub.challenge": z.string().max(200).optional(),
});
export type WaHandshake = z.infer<typeof WaHandshakeQuery>;

/** Where a skipped item broke our schema, for the log (PF-23m: never the error's own text): the schema's keys and list
 *  positions only, anything else "?", at most 60 characters. */
const skippedField = (issues: { path: PropertyKey[] }[]) =>
  (issues[0]?.path ?? []).map((k) => (typeof k === "number" || (typeof k === "string" && /^[a-z_]{1,40}$/.test(k)) ? String(k) : "?")).join(".").slice(0, 60);

/** A status's error code as text: a number or a short code only, anything else none. */
const codeOf = (c: unknown) => (typeof c === "number" || typeof c === "string" ? String(c).slice(0, 40) : null);

export class WhatsAppHook {
  constructor(private readonly db: PrismaClient, private readonly ports: WhatsAppHookPorts) {}

  /** GET /api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…: Meta's subscription check. Answers
   *  the challenge only for our verify token; anything else is 403. */
  handshake(q: WaHandshake): string {
    const expected = this.ports.verifyToken, given = q["hub.verify_token"] ?? "";
    const challenge = q["hub.challenge"] !== undefined && /^[A-Za-z0-9_-]{1,200}$/.test(q["hub.challenge"]) ? q["hub.challenge"] : null;
    // Compared as SHA-256 digests (always 32 bytes): no length reached, no RangeError on a multi-byte token (breaker m4).
    const digest = (t: string) => createHash("sha256").update(t, "utf8").digest();
    const same = !!expected && timingSafeEqual(digest(given), digest(expected));
    if (q["hub.mode"] !== "subscribe" || !same || !challenge) throw problem(403, "NOT_SUBSCRIBED", "Not subscribed", "This is not our webhook's verify token.");
    return challenge;
  }

  /** POST /api/hooks/whatsapp: the raw body and its X-Hub-Signature-256 header. */
  async receive(raw: unknown, signature: string | undefined): Promise<HookAnswer> {
    if (!this.ports.appSecret) { logPort.warn("whatsapp_webhook_not_set_up", {}); throw problem(503, "WHATSAPP_NOT_SET_UP", "WhatsApp is not set up here", "This server does not take WhatsApp events."); }
    const bytes = Buffer.isBuffer(raw) ? raw : typeof raw === "string" ? Buffer.from(raw, "utf8") : null;
    if (bytes === null || bytes.length === 0) throw problem(400, "SIGNATURE", "Not signed", "A WhatsApp event needs its raw body and its X-Hub-Signature-256 header.");
    try { verifyMetaSignature(bytes, signature, this.ports.appSecret); } catch { throw problem(400, "SIGNATURE", "Not signed", "The X-Hub-Signature-256 header does not match this body."); }
    let json: unknown;
    try { json = JSON.parse(bytes.toString("utf8")); } catch { throw problem(400, "NOT_AN_EVENT", "Not an event", "The body is not a WhatsApp event."); }
    const env = parseInput(WaEnvelope, json);   // after the signature: nothing is read as ours before Meta signed it
    const out: HookAnswer = { received: true, messages: 0, repeated: 0, stops: 0, statuses: {}, unmatchedNumbers: 0, skipped: 0 };
    for (const e of env.entry) for (const c of e.changes) {
      const v = c.value, number = v.metadata?.phone_number_id;
      if (c.field !== "messages" || !number || (!v.messages?.length && !v.statuses?.length)) continue;
      const firmId = await this.ports.connections.firmOfPhoneNumber(number);
      if (!firmId) { out.unmatchedNumbers++; logPort.info("whatsapp_event_unmatched_number", {}); continue; }
      await withFirm(firmId, () => this.db.$transaction(async (tx) => {
        for (const item of v.messages ?? []) {
          const p = InMessage.safeParse(item);
          if (!p.success) {
            const field = skippedField(p.error.issues);   // the schema's keys only (PF-23m)
            out.skipped++; logPort.warn("whatsapp_event_item_skipped", { part: "message", field }); continue;
          }
          const m = p.data;
          const r = await this.store(tx, firmId, { wamid: m.id, phoneNumberId: number, fromE164: `+${m.from}`, kind: m.type, sentAt: m.timestamp,
            body: m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null });
          if (r === "skipped") { out.skipped++; logPort.warn("whatsapp_event_item_skipped", { part: "message", field: "from" }); }
          else if (r === "repeated") out.repeated++; else { out.messages++; if (r === "stop") out.stops++; }
        }
        for (const item of v.statuses ?? []) {
          const p = InStatus.safeParse(item);
          if (!p.success) {
            const field = skippedField(p.error.issues);   // the schema's keys only (PF-23m)
            out.skipped++; logPort.warn("whatsapp_event_item_skipped", { part: "status", field }); continue;
          }
          const s = p.data;
          if (!STATUSES.has(s.status)) continue;
          const u: WaStatusUpdate = { wamid: s.id, status: s.status as WaStatusUpdate["status"], at: s.timestamp, errorCode: codeOf(s.errors?.[0]?.code) };
          const r = await applyWhatsAppStatus(tx, firmId, u);
          out.statuses[r] = (out.statuses[r] ?? 0) + 1;
        }
      }, { timeout: 30_000 }));
    }
    return out;
  }

  /** Stores one message once, on its person when exactly one has the number; STOP acts on its first delivery only. */
  private async store(tx: Tx, firmId: string, m: WaInboundMessage): Promise<"stored" | "stop" | "repeated" | "skipped"> {
    // FO-9b: the one phone reader (duplicates/phone.ts); a sender it does not read back as exactly this number is skipped (review N2).
    if (phoneE164Exact(m.fromE164) !== m.fromE164) return "skipped";
    const people = await tx.$queryRaw<{ id: string }[]>`SELECT "id"::text AS id FROM "fo_person" WHERE "firm_id" = ${firmId}::uuid AND "phone_e164" = ${m.fromE164} AND "merged_into_id" IS NULL LIMIT 2`;
    const personId = people.length === 1 ? people[0].id : null;
    const body = m.body && m.body.trim() ? m.body : null;
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO "fo_wa_message" ("id", "firm_id", "person_id", "wamid", "phone_number_id", "from_e164", "kind", "body", "sent_at")
      VALUES (gen_random_uuid(), ${firmId}::uuid, ${personId}::uuid, ${m.wamid}, ${m.phoneNumberId}, ${m.fromE164}, ${m.kind}, ${body}, ${m.sentAt}::timestamptz)
      ON CONFLICT ("firm_id", "wamid") DO NOTHING RETURNING "id"::text AS id`;
    if (!rows.length) return "repeated";
    const stop = isStop(body);
    await this.ports.audit.record(tx, {
      firmId, actor: ACTOR, action: "fo.whatsapp.received", entity: "fo_wa_message", entityKey: rows[0].id,
      summary: `A WhatsApp message was received${personId ? "" : " from a number no single person has"}${stop ? ": STOP" : ""}.`,
      detail: { personId, kind: m.kind, matched: !!personId, stop },
      before: null, after: { personId, kind: m.kind, matched: !!personId, stop },
    });
    if (!stop) return "stored";
    await this.ports.consent.suppress(tx, { firmId, channel: "WHATSAPP", address: m.fromE164, reason: "STOP", by: STOP_ACTOR });
    if (personId) for (const purpose of ["SERVICE", "MARKETING"] as const) {
      await this.ports.consent.withdraw(tx, { firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "WHATSAPP", purpose, via: "STOP", by: STOP_ACTOR, at: m.sentAt <= new Date() ? m.sentAt : undefined, sourceRef: `fo_wa_message:${rows[0].id}` });
    }
    return "stop";
  }
}
