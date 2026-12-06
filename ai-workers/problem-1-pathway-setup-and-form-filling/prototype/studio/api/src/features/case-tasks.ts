// CS-T1 (R1.75 part 2): the case side's task hosts (`case`, `case_client`), which register on the platform's TaskHosts
// (features/platform-tasks.ts) at start-up. Registration only: the task routes are the platform's. CS-W3 part 4 (access):
// the registration moved here word for word from case-tasks-host.ts (CaseTaskHostsStart), so that file holds only the
// hosts' reads, which run in the request that reads the tasks (its firm).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Feature } from "../features.ts";
import { CaseTaskHosts } from "../case-tasks-host.ts";
import { CaseQueue, CaseQueueController } from "../case-queue.ts";
import { TaskHosts } from "../platform/tasks/hosts.ts";

@Injectable()
export class CaseTaskHostsStart implements OnModuleInit {
  constructor(@Inject(TaskHosts) private readonly hosts: TaskHosts, @Inject(CaseTaskHosts) private readonly own: CaseTaskHosts) {}
  onModuleInit() {
    this.hosts.register("case", (reader, refs, db) => this.own.cases(reader, refs, db));
    this.hosts.register("case_client", (reader, refs, db) => this.own.clients(reader, refs, db));
    this.hosts.registerCaseQueue((reader, db) => this.own.unassignedCases(reader, db));
    this.hosts.registerCaseItems({ list: (reader, db) => this.own.afterFiling(reader, db), owns: async (reader, id, db) => (await this.own.afterFiling(reader, db, id)).length > 0 });
  }
}

// CS-T1 part p3: the Unassigned-cases queue and Take it on a case.
export default { controllers: [CaseQueueController], providers: [CaseTaskHosts, CaseTaskHostsStart, CaseQueue] } satisfies Feature;
