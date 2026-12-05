// PF-121 part 1 (R1.121): the at-risk sweep on PF-14's runner (api/src/case-deadlines/at-risk.ts) registers when the app
// starts; it needs no other port. Moved out of features/case-at-risk.ts by CS-W3 part 4 (R1.3), so that file's case reads
// run only in requests; the sweep lists every firm's candidates on its bypass use and marks each firm in its own scope.
// The clock is the system's (P-607).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { systemClock } from "../../../ports/clock.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import { AtRiskMarks } from "../case-deadlines/at-risk.ts";
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";

const registered = new WeakSet<JobPort>();

@Injectable()
export class AtRiskJobs implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(PlatformJobs) private readonly jobs: JobPort) {}
  async onModuleInit() {
    if (registered.has(this.jobs)) return;
    registered.add(this.jobs);
    try { await new AtRiskMarks({ db: this.db, jobs: this.jobs, clock: systemClock }).register({ sweep: true }); }
    catch (e) { registered.delete(this.jobs); throw e; }
  }
}

export default { providers: [AtRiskJobs] } satisfies Feature;
