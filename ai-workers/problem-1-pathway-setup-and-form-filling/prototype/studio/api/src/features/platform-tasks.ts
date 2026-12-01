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

export default {
  controllers: [TasksController],
  providers: [
    TaskHosts,
    { provide: Tasks, useFactory: (db: Db, hosts: TaskHosts, offices: OfficeClockPort) => new Tasks({ db, audit: auditEvent, hosts, offices }), inject: [Db, TaskHosts, OFFICE_CLOCK] },
    // PF-29c: the queues and bulk, over the same service and deps.
    { provide: TaskQueries, useFactory: (db: Db, hosts: TaskHosts, offices: OfficeClockPort, tasks: Tasks) => new TaskQueries(tasks, { db, audit: auditEvent, hosts, offices }), inject: [Db, TaskHosts, OFFICE_CLOCK, Tasks] },
    { provide: TaskBulk, useFactory: (db: Db, hosts: TaskHosts, offices: OfficeClockPort, tasks: Tasks) => new TaskBulk(tasks, { db, audit: auditEvent, hosts, offices }), inject: [Db, TaskHosts, OFFICE_CLOCK, Tasks] },
  ],
} satisfies Feature;
