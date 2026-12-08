// FO-11 parts (b) and (c) (P-574 (4)): the WhatsApp binding (whatsapp/binding.ts: the fake on `local`; Meta's adapter off
// local when our Meta app pair and the key ring are set), the one WhatsAppAccounts, and Settings → WhatsApp's routes.
// With no adapter bound, the accounts are null: the panel says WhatsApp is not available and messages go by email.
// The opt-in wording and a person's WhatsApp contact (FO-11u concept §6) need no adapter: they write ConsentPort only.
import { systemClock } from "../../../ports/clock.ts";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { createHmac } from "node:crypto";
import { pinDeriver, WhatsAppAccounts } from "../front-office/whatsapp/accounts.ts";
import { makeWhatsAppBinding, type WhatsAppBinding } from "../front-office/whatsapp/binding.ts";
import { WhatsAppContacts } from "../front-office/whatsapp/contact.ts";
import { WHATSAPP_SOURCE, WhatsAppContactController, WhatsAppController, WhatsAppSettings, WhatsAppWordingController } from "../front-office/whatsapp/routes.ts";
import { consentStore } from "../platform/messages/consent/index.ts";
import { WhatsAppHookController, WhatsAppMessages, WhatsAppMessagesController } from "../front-office/whatsapp/routes.ts";
import { accountConnections, WhatsAppHook } from "../front-office/whatsapp/webhook.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { ConfigRefused, platformConfig } from "../platform/config/settings.ts";

export const WHATSAPP_ACCOUNTS = Symbol.for("front-office.WhatsAppAccounts");
function loadedEnvironment(): string | undefined {
  try { return platformConfig().environment; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return undefined; throw e; }
}
let made: WhatsAppBinding | null = null;
/** The server's one binding (made once). */
export function whatsAppBinding(): WhatsAppBinding {
  if (made) return made;
  let ring: ReturnType<typeof platformConfig>["secretBox"], meta: ReturnType<typeof platformConfig>["meta"] | null;
  try { ({ secretBox: ring, meta } = platformConfig()); } catch { ring = null; meta = null; }
  return (made = makeWhatsAppBinding({ environment: loadedEnvironment(), ring, meta }));
}

/** Review I2: the two-step PIN's key, from the key ring's current key under its own label (the same in every task and
 *  across restarts), never the key itself; none without a ring (local: the service's own per-process key). */
function pinKey(): Buffer | null {
  let ring: ReturnType<typeof platformConfig>["secretBox"];
  try { ring = platformConfig().secretBox; } catch { return null; }
  const k = ring?.keys.get(ring.current);
  return k ? createHmac("sha256", Buffer.from(k.reveal(), "base64")).update("expatready whatsapp pin v1").digest() : null;
}

// FO-11 part (d) (L-11i): the webhook takes the platform's Meta app secret and verify token (PF-24's Secret, revealed
// only here, for the door that checks the signature); unset, the door answers 503 and the handshake 403. The connection
// lookup is L-11a's fo_whatsapp_account by its unique phone_number_id (Lead 56, Q1): a number no firm has connected is
// answered 200 with nothing stored and one log line.
export default {
  controllers: [WhatsAppController, WhatsAppWordingController, WhatsAppContactController, WhatsAppHookController, WhatsAppMessagesController],
  providers: [
    { provide: WHATSAPP_ACCOUNTS, useFactory: (db: Db) => { const b = whatsAppBinding(); return b.port && b.box ? new WhatsAppAccounts({ db, port: b.port, box: b.box, clock: systemClock, audit: auditEvent, ...(pinKey() ? { pinFor: pinDeriver(pinKey()!) } : {}) }) : null; }, inject: [Db] },
    { provide: WHATSAPP_SOURCE, useFactory: (a: WhatsAppAccounts | null) => () => { const b = whatsAppBinding(); return { accounts: a, appId: b.appId, clock: systemClock, notReady: b.notReady }; }, inject: [WHATSAPP_ACCOUNTS] },
    WhatsAppSettings,
    { provide: WhatsAppContacts, useFactory: (db: Db) => new WhatsAppContacts({ db, consent: consentStore }), inject: [Db] },
    { provide: WhatsAppHook, inject: [Db], useFactory: (db: Db) => {
      let w: ReturnType<typeof platformConfig>["whatsapp"];
      try { w = platformConfig().whatsapp; } catch { w = undefined; }   // settings not readable: as unset (503, handshake 403)
      return new WhatsAppHook(db, { connections: accountConnections(db), consent: consentStore, audit: auditEvent, appSecret: w?.appSecret?.reveal() ?? null, verifyToken: w?.verifyToken?.reveal() ?? null });
    } },
    WhatsAppMessages,
  ],
} satisfies Feature;
