// FO-11 part (d) (L-11i): Meta's WhatsApp webhook and the staff read of a person's WhatsApp messages
// (api/src/front-office/whatsapp/). The webhook takes the platform's Meta app secret and verify token (PF-24's Secret,
// revealed only here, for the door that checks the signature); unset, the door answers 503 and the handshake 403. The
// connection lookup (which firm a WhatsApp number belongs to) is L-11a's store: until it is bound here, the fixed empty
// lookup leaves every event unmatched (answered 200, nothing stored).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { platformConfig } from "../platform/config/settings.ts";
import { consentStore } from "../platform/messages/consent/index.ts";
import { WhatsAppHookController, WhatsAppMessages, WhatsAppMessagesController } from "../front-office/whatsapp/routes.ts";
import { fixedConnections, WhatsAppHook } from "../front-office/whatsapp/webhook.ts";

export default {
  controllers: [WhatsAppHookController, WhatsAppMessagesController],
  providers: [
    { provide: WhatsAppHook, inject: [Db], useFactory: (db: Db) => {
      const w = platformConfig().whatsapp;
      return new WhatsAppHook(db, { connections: fixedConnections(), consent: consentStore, audit: auditEvent, appSecret: w?.appSecret?.reveal() ?? null, verifyToken: w?.verifyToken?.reveal() ?? null });
    } },
    WhatsAppMessages,
  ],
} satisfies Feature;
