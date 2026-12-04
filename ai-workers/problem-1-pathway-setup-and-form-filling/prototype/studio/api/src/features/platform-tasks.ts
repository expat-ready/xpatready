// PF-29b (R1.75 part p1): the firm's tasks (PF-29c: queues and bulk); TaskHosts is the registry each module's task host joins at start-up (p2 adds them).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { OFFICE_CLOCK } from "../platform/settings/offices/clock.ts";
import type { OfficeClockPort } from "../../../ports/offices.ts";
import { TaskHosts } from "../platform/tasks/hosts.ts";
import { Tasks } from "../platform/tasks/service.ts";
import { TasksController } from "../platform/tasks/routes.ts";
import { TaskQueries } from "../platform/tasks/queries.ts";
import { TaskBulk } from "../platform/tasks/bulk.ts";
import { TaskHandover, TaskHandoverController } from "../platform/tasks/handover.ts";
import { TaskNotificationLabels } from "../platform/tasks/notice-labels.ts";
import { NOTIFICATION_PORT as NOTES } from "../platform/notifications/store.ts";   // short: the push guard reads "token: <16+ letters>" as a secret
import type { NotificationPort } from "../../../ports/notifications.ts";

export default {
  controllers: [TasksController, TaskHandoverController],   // PF-29e: a leaver's open tasks
  providers: [
    TaskHosts,
    // PF-29c part 2c: the "task assigned" notice through NotificationPort when the notifications feature is present.
    { provide: Tasks, useFactory: (db: Db, hosts: TaskHosts, offices: OfficeClockPort, notify?: NotificationPort<never>) => new Tasks({ db, audit: auditEvent, hosts, offices, notify }), inject: [Db, TaskHosts, OFFICE_CLOCK, { token: NOTES, optional: true }] },
    TaskNotificationLabels,
    TaskHandover,
    // PF-29c: the queues and bulk, over the same service and deps.
    { provide: TaskQueries, useFactory: (db: Db, hosts: TaskHosts, offices: OfficeClockPort, tasks: Tasks) => new TaskQueries(tasks, { db, audit: auditEvent, hosts, offices }), inject: [Db, TaskHosts, OFFICE_CLOCK, Tasks] },
    { provide: TaskBulk, useFactory: (db: Db, hosts: TaskHosts, offices: OfficeClockPort, tasks: Tasks) => new TaskBulk(tasks, { db, audit: auditEvent, hosts, offices }), inject: [Db, TaskHosts, OFFICE_CLOCK, Tasks] },
  ],
} satisfies Feature;
