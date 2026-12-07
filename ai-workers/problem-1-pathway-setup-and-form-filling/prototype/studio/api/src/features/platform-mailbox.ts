// PF-19mc (R1.52): connecting a mailbox. MailboxConnections (api/src/platform/messages/mailbox/connections.ts) over
// MailboxPort's Gmail adapter, bound only when this server has Google's OAuth client (PLATFORM_GOOGLE_CLIENT_ID and
// _SECRET, R1.43 part 0) and a credential-sealing key; without them every connect answers "not set up" in plain words and
// nothing reaches Google. PF-19mx: "Other provider (IMAP/SMTP)" needs only the sealing key (imapFor). The redirect address is this server's own (STUDIO_PUBLIC_URL, as features/platform-messages.ts).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { PlatformConfigService } from "../platform/config/service.ts";
import { GmailMailbox } from "../platform/messages/mailbox/gmail.ts";
import { ImapMailbox } from "../platform/messages/mailbox/adapters/imap.ts";
import { MailboxConnections } from "../platform/messages/mailbox/connections.ts";
import { CALLBACK_PATH, MailboxCallbackController, MailboxController } from "../platform/messages/mailbox/routes.ts";
import { NOTIFICATION_PORT } from "../platform/notifications/store.ts";

const publicBase = () => process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;

/** The Gmail adapter when the server has Google's client and a sealing key; else null (connections off). */
export function gmailFor(cfg: PlatformConfigService): GmailMailbox | null {
  const g = cfg.config.google;
  if (!g.clientId || !g.clientSecret || !cfg.config.secretBox) return null;
  return new GmailMailbox({ clientId: g.clientId, clientSecret: g.clientSecret, redirectUri: `${publicBase()}${CALLBACK_PATH}`, box: cfg.secretBox() });
}

/** PF-19mx: the IMAP and SMTP adapter when the server has a sealing key (the settings are kept only sealed); else null. */
export function imapFor(cfg: PlatformConfigService): ImapMailbox | null {
  return cfg.config.secretBox ? new ImapMailbox() : null;
}

export default {
  controllers: [MailboxController, MailboxCallbackController],
  providers: [
    { provide: "MAILBOX_APP_URL", useFactory: publicBase },
    { provide: MailboxConnections, useFactory: (db: Db, cfg: PlatformConfigService, notifications: NotificationPort<never>) =>
      new MailboxConnections({ db, port: gmailFor(cfg), imap: imapFor(cfg), box: () => cfg.secretBox(), audit: auditEvent, notifications }), inject: [Db, PlatformConfigService, NOTIFICATION_PORT] },
  ],
} satisfies Feature;
