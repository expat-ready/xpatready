// PF-19mi part 3 (R1.52, map row 52): bringing connected mailboxes' email in, in the running app. One MailMatchRegistry
// (each module registers its matcher on it at start-up: features/front-office-mail-match.ts for leads and prospects), the
// Unmatched inbox with Move and Un-file (sync/routes.ts), and the sync job: its worker and the 5-minute sweep that queues
// each firm with a connected mailbox. The provider is MailboxPort's Gmail adapter when the server has Google's client and a
// sealing key (gmailFor, as features/platform-mailbox.ts); without them nothing is read and the app says so once. Bodies go
// through the app's FilesPort (LocalFiles); the record owner's notice through NotificationPort when it is bound.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { FilesPort } from "../../../ports/files.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import { MailMatchRegistry } from "../../../ports/mail-match.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { LocalFiles } from "../front-office/files.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { PlatformConfigService } from "../platform/config/service.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { UnmatchedController } from "../platform/messages/mailbox/sync/routes.ts";
import { MailboxSync } from "../platform/messages/mailbox/sync/sync.ts";
import { UnmatchedInbox } from "../platform/messages/mailbox/sync/unmatched.ts";
import { NOTIFICATION_PORT } from "../platform/notifications/store.ts";
import { logPort } from "../platform/observability/log.ts";
import { gmailFor } from "./platform-mailbox.ts";

const started = new WeakSet<JobPort>();

@Injectable()
export class MailboxSyncJobs implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformConfigService) private readonly cfg: PlatformConfigService, @Inject(MailMatchRegistry) private readonly match: MailMatchRegistry,
    @Inject(LocalFiles) private readonly files: FilesPort, @Inject(PlatformJobs) private readonly jobs: JobPort,
    @Optional() @Inject(NOTIFICATION_PORT) private readonly notifications?: NotificationPort<Prisma.TransactionClient>) {}
  async onModuleInit() {
    const port = gmailFor(this.cfg);
    if (!port) { logPort.info("mailbox_sync_off", { why: "no Google client or sealing key: connected mailboxes are not read" }); return; }
    if (started.has(this.jobs)) return;
    started.add(this.jobs);
    const sync = new MailboxSync({ db: this.db, port, box: () => this.cfg.secretBox(), audit: auditEvent, match: this.match, files: this.files, ...(this.notifications ? { notifications: this.notifications } : {}) });
    try { await MailboxSync.start(this.jobs, sync, { sweep: true }); }
    catch (e) { started.delete(this.jobs); throw e; }
  }
}

export default {
  controllers: [UnmatchedController],
  providers: [
    { provide: MailMatchRegistry, useValue: new MailMatchRegistry() },
    { provide: UnmatchedInbox, useFactory: (db: Db, match: MailMatchRegistry) => new UnmatchedInbox({ db, audit: auditEvent, match }), inject: [Db, MailMatchRegistry] },
    MailboxSyncJobs,
  ],
} satisfies Feature;
