// AG11-DOCCHASE (R1.63): the client's two fixed document messages and the officer's review task
// (api/src/documents/chase.ts). At start-up: the two rows on the automatic-message registry, the chase
// handler on PF-14's job runner and the outbox sweep every minute. Messages go through MessagePort (PF-19b, its consent
// gate and outbox); the file owner's reminder and the task notice through NotificationPort once one is bound (PF-18n),
// else those two notices are skipped and the messages and tasks still go. The clock is the system's (P-607).
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { systemClock } from "../../../ports/clock.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import type { MessagePort } from "../../../ports/messages.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { automationRegistry } from "../platform/automation/registry.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { NOTIFICATION_PORT } from "../platform/notifications/store.ts";
import { DocumentChase, registerDocumentMessages } from "../documents/chase.ts";
import { CaseChecklists } from "../case-checklist.ts";

type Tx = Prisma.TransactionClient;
/** features/platform-messages.ts's MESSAGE_PORT, by its global name (as case-checklist.ts reads it). */
const MESSAGE_PORT = Symbol.for("platform.MessagePort");
const registered = new WeakSet<JobPort>();

@Injectable()
export class CaseDocumentChaseJobs implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformJobs) private readonly jobs: JobPort, @Inject(CaseChecklists) private readonly checklists: CaseChecklists, @Optional() @Inject(MESSAGE_PORT) private readonly messages?: MessagePort<Tx>,
    @Optional() @Inject(NOTIFICATION_PORT) private readonly notifications?: NotificationPort<Tx>) {}
  async onModuleInit() {
    // The rows show on the Automatic messages page whatever happens below.
    registerDocumentMessages(automationRegistry);
    if (!this.messages || registered.has(this.jobs)) return;
    registered.add(this.jobs);
    try { await new DocumentChase({ db: this.db, jobs: this.jobs, messages: this.messages, audit: auditEvent, clock: systemClock, registry: automationRegistry, notifications: this.notifications,
      typeName: (subjectId, type) => this.checklists.typeName(subjectId, type) }).register({ sweep: true }); }
    catch (e) { registered.delete(this.jobs); throw e; }
  }
}

export default { providers: [CaseDocumentChaseJobs] } satisfies Feature;
