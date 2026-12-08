// FO-11 (b): the server's WhatsApp binding, made once. On PLATFORM_ENVIRONMENT=local: WhatsAppPort's fake
// (ports/whatsapp.ts fakeWhatsApp; nothing leaves the machine), the credential sealed by the server's box (AES-GCM when
// the key ring is set, else the fake box, local only). In test and production: Meta's adapter when the server has our
// Meta app pair (PLATFORM_META_APP_ID and _SECRET) and the key ring, sealed by the ring's AES-GCM box, never the fake's.
// Missing either, WhatsApp is off there: the panel says it is not available, and every message goes by email.
import { fakeSecretBox, type SecretBoxPort } from "../../../../ports/secret-box.ts";
import { fakeWhatsApp, type WhatsAppFake, type WhatsAppPort } from "../../../../ports/whatsapp.ts";
import type { Secret } from "../../platform/config/secret.ts";
import type { SecretBoxKeys } from "../../platform/config/settings.ts";
import type { FetchLike } from "../../platform/oauth/oauth.ts";
import { aesGcmSecretBox } from "../../platform/secret-box/aes-gcm.ts";
import { MetaWhatsAppAdapter } from "./meta.adapter.ts";

export const NOT_BOUND = "WhatsApp is not available on this server yet (no Meta app is set up here). Nothing was changed.";
export type MetaPair = Readonly<{ appId: string | null; appSecret: Secret | null }>;
export type WhatsAppBinding = { port: WhatsAppPort | null; box: SecretBoxPort | null; fake: WhatsAppFake | null; appId: string | null; notReady: string | null };

/** `fetch` is for tests (Meta's recorded answers), never set by the app. */
export function makeWhatsAppBinding(s: { environment: string | undefined; ring: SecretBoxKeys | null; meta?: MetaPair | null; fetch?: FetchLike }): WhatsAppBinding {
  if (s.environment !== "local") {
    const m = s.meta;
    if (!m?.appId || !m.appSecret || !s.ring) return { port: null, box: null, fake: null, appId: null, notReady: NOT_BOUND };
    return { port: new MetaWhatsAppAdapter({ appId: m.appId, appSecret: m.appSecret, fetch: s.fetch }), box: aesGcmSecretBox(s.ring), fake: null, appId: m.appId, notReady: null };
  }
  const fake = fakeWhatsApp();
  return { port: fake, box: s.ring ? aesGcmSecretBox(s.ring) : fakeSecretBox(), fake, appId: "100000000000000", notReady: null };
}
