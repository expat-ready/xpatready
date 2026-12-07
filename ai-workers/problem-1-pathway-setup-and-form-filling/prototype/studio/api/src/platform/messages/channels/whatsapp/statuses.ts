// FO-11 part (d) (L-11i; P-574 (4); AG-10-88 delivery results): WhatsApp's delivery states, from Meta's verified webhook
// (api/src/front-office/whatsapp/webhook.ts calls apply() after the signature, as the firm the number belongs to). A status
// acts only on the firm's own WhatsApp outbox row whose provider id is `whatsapp:<wamid>` (the id the WhatsApp channel
// adapter returns on send, as SES's `ses:<id>`), so a status can only move a message we sent. States only move forward,
// as SES's (bounces.ts): sent changes nothing (the send already wrote SENT and its event); delivered moves SENT to DELIVERED; read is an OPENED
// event (a read message was delivered: SENT moves to DELIVERED first); failed moves QUEUED or SENT to FAILED with Meta's
// error code. DELIVERED, BOUNCED, FAILED and SUPPRESSED are never moved back. One event per wamid and status (the
// provider event id `<wamid>:<status>`): a redelivered status is "repeated". The row is locked first (FOR UPDATE), so two
// statuses for one message apply one after the other. Events keep ids and codes, never a number or words.
import type { Prisma } from "@prisma/client";
import { firmScope } from "../../../firm-scope.ts";

type Tx = Prisma.TransactionClient;
/** The WhatsApp channel's provider name: an outbox row's provider id is `whatsapp:<wamid>` (Assumes, agreed with L-11a). */
export const WA_PROVIDER = "whatsapp";
export type WaDeliveryStatus = "sent" | "delivered" | "read" | "failed";
export type WaStatusResult = "applied" | "repeated" | "ignored";
/** One status as the webhook read it (Meta's `statuses[]` item, already checked by its schema). */
export type WaStatusUpdate = { wamid: string; status: WaDeliveryStatus; at: Date; errorCode: string | null };

const code = (s: string | null) => (s ? s.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || null : null);

/** Applies one verified status to the firm's outbox, in the caller's transaction and firm. */
export async function applyWhatsAppStatus(tx: Tx, firmIdIn: string, s: WaStatusUpdate): Promise<WaStatusResult> {
  const { firmId } = firmScope(firmIdIn);
  const providerId = `${WA_PROVIDER}:${s.wamid}`;
  const [row] = await tx.$queryRaw<{ id: string; state: string }[]>`
    SELECT "id"::text AS id, "state"::text AS state FROM "msg_outbox"
    WHERE "firm_id" = ${firmId}::uuid AND "channel" = 'WHATSAPP'::"MsgChannel" AND "provider_id" = ${providerId} FOR UPDATE`;
  if (!row) return "ignored";
  const eventId = `${s.wamid}:${s.status}`;   // a wamid is at most 180 characters (the webhook's schema): never cut (breaker m6)
  if (await tx.msgEvent.findFirst({ where: firmScope(firmId, { outboxId: row.id, providerEventId: eventId }), select: { id: true } })) return "repeated";
  const where = { firmId_id: { firmId, id: row.id } };
  const event = (kind: "DELIVERED" | "OPENED" | "FAILED", detail: Record<string, string | null>) =>
    tx.msgEvent.create({ data: { firmId, outboxId: row.id, kind, providerEventId: eventId, occurredAt: s.at, detail: { provider: WA_PROVIDER, ...detail } } });
  switch (s.status) {
    case "sent":
      return "ignored";   // the send itself wrote SENT and its event (send/messages.ts): nothing new
    case "delivered":
    case "read":
      if (row.state !== "SENT" && row.state !== "DELIVERED") return "ignored";
      if (row.state === "SENT") await tx.msgOutbox.update({ where, data: { state: "DELIVERED", stateReason: null } });
      await event(s.status === "read" ? "OPENED" : "DELIVERED", {});
      return "applied";
    case "failed":
      if (row.state !== "SENT" && row.state !== "QUEUED") return "ignored";
      await tx.msgOutbox.update({ where, data: { state: "FAILED", stateReason: `WhatsApp could not deliver it${code(s.errorCode) ? ` (error ${code(s.errorCode)})` : ""}` } });
      await event("FAILED", { error: code(s.errorCode) });
      return "applied";
  }
}
