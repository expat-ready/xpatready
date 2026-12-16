// PF-19b part 1: MessagePort (the outbox, the gate, the worker and the daily cap; api/src/platform/messages/send/) as
// MESSAGE_PORT, its job handlers on PF-14's runner, and the demo-only platform inbox of the local email adapter;
// MESSAGES_MAIL, MailPort over MessagePort (booking mail: qa #1855). Part 2: the email adapter by setting (local or SES),
// the one-click unsubscribe door and SES's bounce and complaint notices (api/src/platform/messages/public-routes.ts).
// Part 3: SES's Delivery notices, the local adapter's test events (connected here when email goes by the local adapter)
// and the staff read GET /api/platform/messages (api/src/platform/messages/staff-routes.ts).
// PF-19mi part 2: the email channel sends a message that names a connected mailbox as that mailbox (Gmail, when this
// server has Google's client and a sealing key: features/platform-mailbox.ts's gmailFor), and POST
// /api/platform/emails/:id/reply (api/src/platform/messages/channels/mailbox/).
// R1.52-F1 (QA-925): the send uses the server's one mailbox binding (features/platform-mailbox.ts's MAILBOX_BINDING), the
// one connect and sync use: Gmail when set, else on PLATFORM_ENVIRONMENT=local only MailboxPort's fake, with the same
// sealing box; off local without Gmail it is still none and a mailbox send is refused NOT_SET_UP, as before.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { boundFiles } from "../platform/files/choose.ts";
import { platformConfig } from "../platform/config/settings.ts";
import { SesNotices } from "../platform/messages/channels/email/bounces.ts";
import { connectLocalNotices, LOCAL_PROVIDER } from "../platform/messages/channels/email/local.ts";
import { SENT_FROM, StaffMessages, StaffMessagesController } from "../platform/messages/staff-routes.ts";
import { Unsubscribe, UnsubscribeTokens } from "../platform/messages/channels/email/unsubscribe.ts";
import { consentStore } from "../platform/messages/consent/index.ts";
import { PlatformInbox, PlatformInboxController } from "../platform/messages/demo-inbox.ts";
import { MessagesPublicController } from "../platform/messages/public-routes.ts";
import { appChannels, emailAdapter } from "../platform/messages/send/channels.ts";
import { MessagesMail } from "../platform/messages/send/mail.ts";
import { gatedFiles } from "../platform/files/scan/gate.ts";
import { Messages } from "../platform/messages/send/messages.ts";
import { withMailbox } from "../platform/messages/channels/mailbox/adapter.ts";
import { MailboxReplies } from "../platform/messages/channels/mailbox/reply.ts";
import { MailMatchRegistry } from "../../../ports/mail-match.ts";
import { MailboxReplyController } from "../platform/messages/channels/mailbox/routes.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { MAILBOX_BINDING, type MailboxBinding } from "./platform-mailbox.ts";
import { currentAlerts } from "../platform/observability/alerts.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";

export const MESSAGE_PORT = Symbol.for("platform.MessagePort");
export const MESSAGES_MAIL = Symbol.for("platform.MessagesMail");
// PF-F3 part 2a: the providers below hand the store out behind the scan gate. The email adapter's own copy reads only the
// attachments Messages.send let through, and send reads each attachment through the gate first (break B3 on #4610), so
// an upload not yet CLEAN is refused before it is queued.
const files = boundFiles();
const config = platformConfig(), tokens = new UnsubscribeTokens(config.secretBox);
/** Where the unsubscribe link points (the same address PF-5's sign-up links use). */
const publicBase = process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;
const email = emailAdapter(config, { files, tokens, publicBase });
/** The mailbox send's port and box: the server's one binding, so a reply goes out through the mailbox it was connected on. */
export const mailboxSendDeps = (b: MailboxBinding) => ({ port: () => b.port, box: b.box });
export default {
  controllers: [PlatformInboxController, MessagesPublicController, StaffMessagesController, MailboxReplyController],
  providers: [
    { provide: MESSAGE_PORT, useFactory: (db: Db, jobs: PlatformJobs, b: MailboxBinding) =>
      new Messages({ db, consent: consentStore, files: gatedFiles(db, files), jobs, alerts: currentAlerts, channels: appChannels(withMailbox(email, mailboxSendDeps(b))), log: (l) => console.warn(l) }),
    inject: [Db, PlatformJobs, MAILBOX_BINDING] },
    // PF-19mi-2b: the reply asks each record's module whether the person may see it, through the one MailMatchRegistry
    // (features/platform-mailbox.ts; a record kind no module answers for is seen by no one).
    { provide: MailboxReplies, useFactory: (db: Db, messages: Messages, match: MailMatchRegistry) => new MailboxReplies({ db, messages, audit: auditEvent, match }), inject: [Db, MESSAGE_PORT, MailMatchRegistry] },
    { provide: MESSAGES_MAIL, useFactory: (db: Db, messages: Messages) => new MessagesMail({ db, messages, files: gatedFiles(db, files), log: (l) => console.warn(l) }), inject: [Db, MESSAGE_PORT] },
    { provide: PlatformInbox, useFactory: (db: Db) => new PlatformInbox(db, gatedFiles(db, files), undefined, { tokens, publicBase }), inject: [Db] },
    { provide: Unsubscribe, useFactory: (db: Db) => new Unsubscribe({ db, consent: consentStore, tokens }), inject: [Db] },
    { provide: SesNotices, useFactory: (db: Db) => {
      const n = new SesNotices({ db, consent: consentStore, requireTopics: config.environment !== "local" });
      if (email.provider === LOCAL_PROVIDER) connectLocalNotices(n);   // part 3: the local adapter's test events
      return n;
    }, inject: [Db] },
    StaffMessages,
    { provide: SENT_FROM, useExisting: MESSAGE_PORT },   // QA-603: the From each message went out with
  ],
} satisfies Feature;
