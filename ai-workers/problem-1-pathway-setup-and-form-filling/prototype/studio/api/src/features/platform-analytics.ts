// PF-118 part 2 (R1.118): platform analytics' nightly Business numbers on PF-14's runner (api/src/platform/analytics/) and
// the feature-usage port plan-gated features call; part 3: the console's Business and Usage read and its audited CSV. Its status line joins PF-119's checks (platform-integrations.ts).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { NightlyNumbers } from "../platform/analytics/nightly.ts";
import { bindFeatureUsage, FeatureUsage } from "../platform/analytics/usage.ts";
import { BusinessNumbers, BusinessNumbersController } from "../platform/analytics/routes.ts";

/** The nightly job's registration (before the runner starts). */
export const ANALYTICS_NIGHTLY = Symbol("Analytics.nightly");

export default {
  controllers: [BusinessNumbersController],
  providers: [
    BusinessNumbers,
    { provide: NightlyNumbers, useFactory: (db: Db, clock: PlatformClock) => new NightlyNumbers({ db, now: () => new Date(clock.now()) }), inject: [Db, PlatformClock] },
    // QA-877: the plan-gated entry points record through it (featureUsed).
    { provide: FeatureUsage, useFactory: (db: Db, clock: PlatformClock) => { const u = new FeatureUsage({ db, now: () => new Date(clock.now()) }); bindFeatureUsage(u); return u; }, inject: [Db, PlatformClock] },
    { provide: ANALYTICS_NIGHTLY, useFactory: async (n: NightlyNumbers, jobs: PlatformJobs) => { await n.register(jobs); return true; }, inject: [NightlyNumbers, PlatformJobs] },
  ],
} satisfies Feature;
