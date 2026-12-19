// CS-98b part 1 (R1.98): the LMIA file's set-up routes (api/src/case-delivery/corporate/); CS-98c: its recruitment record.
// CS-98c part 2: the recruitment reminders (DW9) arm only once a NotificationPort is bound to CASE_DEADLINE_NOTIFICATIONS
// (PF-18n's adapter, as CS-DL1's): unbound, RECRUITMENT_REMINDERS is null and nothing arms.
// CS-98s1a: RECRUITMENT_CLOCK is the real clock, or the demo clock fixture on a local copy started with CLOCK_FIXTURE=on (demo-clock.ts).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { CorporateAfterController, CorporateClientController, CorporateDecisionController, CorporateFileController } from "../case-delivery/corporate/routes.ts";
import { CorporateDecisions } from "../case-delivery/corporate/decision.ts";   // CS-98d: submit and decide
import { CorporateAfter, VALIDITY_REMINDERS, ValidityReminders } from "../case-delivery/corporate/after.ts";   // CS-98d part 2
import { CorporateSetup } from "../case-delivery/corporate/setup.ts";
import { CorporateRecruitment, CorporateRecruitmentController, RECRUITMENT_CLOCK, RECRUITMENT_REMINDERS, RECRUITMENT_RENDER } from "../case-delivery/corporate/recruitment.ts";
import { RecruitmentReminders } from "../case-delivery/corporate/recruitment-reminders.ts";
import { RecruitmentReportDocuments } from "../case-delivery/corporate/report.ts";
import { CASE_DEADLINE_NOTIFICATIONS } from "./case-deadlines.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { systemClock, type ClockPort } from "../../../ports/clock.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { recruitmentClock } from "../demo-clock.ts";

const registered = new WeakSet<JobPort>();
async function reminders(db: Db, jobs: JobPort | null | undefined, clock: ClockPort, notifications?: NotificationPort | null) {
  if (!notifications || !jobs) return null;   // a test app without the job runner (CS-98b's suite) arms nothing
  const r = new RecruitmentReminders({ db: db as never, jobs, notifications: notifications as never, clock });
  if (!registered.has(jobs)) { registered.add(jobs); try { await r.register(); } catch (e) { registered.delete(jobs); throw e; } }   // review p2 N3, as CS-DL1
  return r;
}

// CS-98d part 2: the validity reminders arm as the recruitment ones do (unbound: null, nothing arms).
const validityRegistered = new WeakSet<JobPort>();
async function validity(db: Db, after: CorporateAfter, jobs: JobPort | null | undefined, clock: ClockPort, notifications?: NotificationPort | null) {
  if (!notifications || !jobs) return null;
  const v = new ValidityReminders({ db: db as never, jobs, notifications: notifications as never, clock });
  if (!validityRegistered.has(jobs)) { validityRegistered.add(jobs); try { await v.register(); } catch (e) { validityRegistered.delete(jobs); throw e; } }
  after.reminders = v;
  return v;
}

export default { controllers: [CorporateClientController, CorporateFileController, CorporateRecruitmentController, CorporateDecisionController, CorporateAfterController],
  providers: [CorporateSetup, CorporateRecruitment, CorporateDecisions, CorporateAfter, { provide: RECRUITMENT_CLOCK, useFactory: () => recruitmentClock(systemClock) }, { provide: RECRUITMENT_RENDER, useClass: RecruitmentReportDocuments },
    { provide: RECRUITMENT_REMINDERS, useFactory: reminders, inject: [Db, { token: PlatformJobs, optional: true }, RECRUITMENT_CLOCK, { token: CASE_DEADLINE_NOTIFICATIONS, optional: true }] },
    { provide: VALIDITY_REMINDERS, useFactory: validity, inject: [Db, CorporateAfter, { token: PlatformJobs, optional: true }, RECRUITMENT_CLOCK, { token: CASE_DEADLINE_NOTIFICATIONS, optional: true }] }] } satisfies Feature;
