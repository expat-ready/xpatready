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
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ConsentPort } from "../../../../ports/consent.ts";
import { withFirm } from "../../platform/firm-scope.ts";
import { parseInput } from "../../platform/http/input.ts";
import { applyWhatsAppStatus, type WaStatusResult, type WaStatusUpdate } from "../../platform/messages/channels/whatsapp/statuses.ts";
import { logPort } from "../../platform/observability/log.ts";

type Tx = Prisma.TransactionClient;
export const WHATSAPP_HOOK_PATH = "/api/hooks/whatsapp";
export const ACTOR = "system:whatsapp-webhook";
export const STOP_ACTOR = "system:whatsapp-stop";

/** The firm a connected WhatsApp number belongs to (Assumes, agreed with L-11a: their connection store answers it, the
 *  firm id only; phone_number_id is unique across firms). */
export type WaConnectionLookup = { firmOfPhoneNumber(phoneNumberId: string): Promise<string | null> };
/** A lookup over a fixed map: suites, and the stand-in until L-11a's store is bound (no number: every event unmatched). */
export function fixedConnections(entries: Record<string, string> = {}): WaConnectionLookup {
  const m = new Map(Object.entries(entries));
  return { firmOfPhoneNumber: async (id) => m.get(id) ?? null };
}

export class WaSignatureError extends Error { constructor() { super("the X-Hub-Signature-256 header does not match this body"); this.name = "WaSignatureError"; } }
/** Meta's webhook signature: `sha256=` and the hex HMAC-SHA256 of the exact raw body under the app secret. Throws
 *  WaSignatureError unless it matches (compared in constant time). */
export function verifyMetaSignature(rawBody: string, header: string | undefined, appSecret: string): void {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(typeof header === "string" ? header.trim() : "");
  if (!m || !appSecret) throw new WaSignatureError();
  const want = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  const got = Buffer.from(m[1].toLowerCase(), "hex");
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new WaSignatureError();
}
/** The header Meta would send for this body (suites sign recorded payloads with it). */
export const signMeta = (rawBody: string, appSecret: string) => `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`;

const Digits = z.string().regex(/^[0-9]{1,30}$/);
const Seconds = z.string().regex(/^[0-9]{1,12}$/).transform((s) => new Date(Number(s) * 1000));
const Wamid = z.string().regex(/^[\x21-\x7e]{1,200}$/);
const Words = z.string().max(4096);
/** One inbound message (Meta's `messages[]` item). Not strict: Meta adds fields and types; the signature proves who sent it. */
const InMessage = z.object({
  from: Digits, id: Wamid, timestamp: Seconds, type: z.string().regex(/^[a-z_]{1,30}$/),
  text: z.object({ body: Words }).optional(),
  button: z.object({ text: Words.optional() }).optional(),
  interactive: z.object({ button_reply: z.object({ title: Words }).optional(), list_reply: z.object({ title: Words }).optional() }).optional(),
});
const InStatus = z.object({
  id: Wamid, status: z.string().max(30), timestamp: Seconds,
  errors: z.array(z.object({ code: z.union([z.number(), z.string()]).optional() })).max(10).optional(),
});
const Change = z.object({
  field: z.string().max(60),
  value: z.object({
    messaging_product: z.string().max(30).optional(),
    metadata: z.object({ phone_number_id: Digits }).optional(),
    messages: z.array(InMessage).max(100).optional(),
    statuses: z.array(InStatus).max(100).optional(),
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
export type HookAnswer = { received: true; messages: number; repeated: number; stops: number; statuses: Partial<Record<WaStatusResult, number>>; unmatchedNumbers: number };

export class WhatsAppHook {
  constructor(private readonly db: PrismaClient, private readonly ports: WhatsAppHookPorts) {}

  /** GET /api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…: Meta's subscription check. Answers
   *  the challenge only for our verify token; anything else is 403. */
  handshake(q: Record<string, unknown>): string {
    const expected = this.ports.verifyToken, given = typeof q["hub.verify_token"] === "string" ? q["hub.verify_token"] : "";
    const challenge = typeof q["hub.challenge"] === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(q["hub.challenge"]) ? q["hub.challenge"] : null;
    const same = !!expected && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    if (q["hub.mode"] !== "subscribe" || !same || !challenge) throw problem(403, "NOT_SUBSCRIBED", "Not subscribed", "This is not our webhook's verify token.");
    return challenge;
  }

  /** POST /api/hooks/whatsapp: the raw body and its X-Hub-Signature-256 header. */
  async receive(raw: unknown, signature: string | undefined): Promise<HookAnswer> {
    if (!this.ports.appSecret) { logPort.warn("whatsapp_webhook_not_set_up", {}); throw problem(503, "WHATSAPP_NOT_SET_UP", "WhatsApp is not set up here", "This server does not take WhatsApp events."); }
    const body = Buffer.isBuffer(raw) ? raw.toString("utf8") : typeof raw === "string" ? raw : null;
    if (body === null || body.length === 0) throw problem(400, "SIGNATURE", "Not signed", "A WhatsApp event needs its raw body and its X-Hub-Signature-256 header.");
    try { verifyMetaSignature(body, signature, this.ports.appSecret); } catch { throw problem(400, "SIGNATURE", "Not signed", "The X-Hub-Signature-256 header does not match this body."); }
    let json: unknown;
    try { json = JSON.parse(body); } catch { throw problem(400, "NOT_AN_EVENT", "Not an event", "The body is not a WhatsApp event."); }
    const env = parseInput(WaEnvelope, json);   // after the signature: nothing is read as ours before Meta signed it
    const out: HookAnswer = { received: true, messages: 0, repeated: 0, stops: 0, statuses: {}, unmatchedNumbers: 0 };
    for (const e of env.entry) for (const c of e.changes) {
      const v = c.value, number = v.metadata?.phone_number_id;
      if (c.field !== "messages" || !number || (!v.messages?.length && !v.statuses?.length)) continue;
      const firmId = await this.ports.connections.firmOfPhoneNumber(number);
      if (!firmId) { out.unmatchedNumbers++; logPort.info("whatsapp_event_unmatched_number", {}); continue; }
      await withFirm(firmId, () => this.db.$transaction(async (tx) => {
        for (const m of v.messages ?? []) {
          const r = await this.store(tx, firmId, { wamid: m.id, phoneNumberId: number, fromE164: `+${m.from}`, kind: m.type, sentAt: m.timestamp,
            body: m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null });
          if (r === "repeated") out.repeated++; else { out.messages++; if (r === "stop") out.stops++; }
        }
        for (const s of v.statuses ?? []) {
          if (!STATUSES.has(s.status)) continue;
          const u: WaStatusUpdate = { wamid: s.id, status: s.status as WaStatusUpdate["status"], at: s.timestamp, errorCode: s.errors?.[0]?.code !== undefined ? String(s.errors[0].code) : null };
          const r = await applyWhatsAppStatus(tx, firmId, u);
          out.statuses[r] = (out.statuses[r] ?? 0) + 1;
        }
      }, { timeout: 30_000 }));
    }
    return out;
  }

  /** Stores one message once, on its person when exactly one has the number; STOP acts on its first delivery only. */
  private async store(tx: Tx, firmId: string, m: WaInboundMessage): Promise<"stored" | "stop" | "repeated"> {
    if (!/^\+[1-9][0-9]{6,14}$/.test(m.fromE164)) return "repeated";   // not a phone number Meta would send: nothing to store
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
      await this.ports.consent.withdraw(tx, { firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "WHATSAPP", purpose, via: "STOP", by: STOP_ACTOR, at: m.sentAt <= new Date() ? m.sentAt : undefined });
    }
    return "stop";
  }
}
