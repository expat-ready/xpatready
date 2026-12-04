// PF-119 part 1 (R1.119): the Integrations status page's checks (api/src/platform/integrations/), its read-only route and
// the check job on PF-14's runner (every 5 minutes, Sample).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { platformConfig } from "../platform/config/settings.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { integrationChecks, realProbes } from "../platform/integrations/adapters.ts";
import { INTEGRATION_CHECKS, INTEGRATIONS_CRON, INTEGRATIONS_QUEUE, Integrations, type IntegrationCheck } from "../platform/integrations/checks.ts";
import { IntegrationsController } from "../platform/integrations/routes.ts";
import { signingPort } from "../front-office/signing/handlers.ts";

/** The check job's registration (before the runner starts). */
export const INTEGRATIONS_JOB = Symbol("Integrations.job");

export default {
  controllers: [IntegrationsController],
  providers: [
    { provide: INTEGRATION_CHECKS, useFactory: (db: Db, jobs: PlatformJobs): IntegrationCheck[] => {
      const config = platformConfig();
      return integrationChecks({
        config, env: process.env, emailProvider: config.environment !== "local" && config.ses.region ? "ses" : "local",
        aiLive: process.env.STUDIO_AI_LIVE === "approved",   // sources.ts aiLive's rule, read here without loading the runs folder
        lastAiCall: () => db.draftingJob.findFirst({ where: { mode: "LIVE", finishedAt: { not: null } }, orderBy: { finishedAt: "desc" }, select: { status: true, message: true, finishedAt: true } }),
        jobsReady: () => jobs.ready(), signingProvider: () => signingPort().provider, probes: realProbes(),
      });
    }, inject: [Db, PlatformJobs] },
    { provide: Integrations, useFactory: (db: Db, clock: PlatformClock, checks: IntegrationCheck[]) => new Integrations({ db, checks, now: () => new Date(clock.now()) }), inject: [Db, PlatformClock, INTEGRATION_CHECKS] },
    { provide: INTEGRATIONS_JOB, useFactory: async (integrations: Integrations, jobs: PlatformJobs) => {
      await jobs.handle(INTEGRATIONS_QUEUE, async () => { await integrations.runAll(); });
      await jobs.recurring(INTEGRATIONS_QUEUE, INTEGRATIONS_CRON, "UTC");
      return true;
    }, inject: [Integrations, PlatformJobs] },
  ],
} satisfies Feature;
