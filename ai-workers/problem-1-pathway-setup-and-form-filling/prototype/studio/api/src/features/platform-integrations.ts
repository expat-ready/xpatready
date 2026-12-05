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
import { existsSync } from "node:fs";
import { KEY_FILE } from "../../../../p2/policy.ts";
import { runtimeBillingPorts } from "../platform/firms/runtime-ports.ts";
import { makeCardRail } from "./client-money-card.ts";
import { CognitoIdentity } from "../platform/identity/cognito.ts";

/** Review I1: each adapter's own not-ready reason, from the rules on main that bind it (never a copy of a looser one). */
export function notReadyOf(config: ReturnType<typeof platformConfig>, aiLive: boolean) {
  const pool = (c: { userPoolId: string | null; clientId: string | null }, mfaRequired: boolean) => {
    if (!new CognitoIdentity({ ...c, mfaRequired }).ready) return "no Cognito pool and app client in ca-central-1 are configured";
    return mfaRequired ? null : "the pool does not require two-step sign-in (PLATFORM_POOL_MFA_REQUIRED=false), so every sign-in is refused";
  };
  const { secretKey: key, connectWebhookSecret: hook } = config.stripe;
  return {
    // channels.ts emailAdapter builds SES with no sender, and ses.ts refuses every send without one (named in the PR).
    email: config.environment !== "local" && config.ses.region ? "No verified sender is set, so Amazon SES refuses every email from this server." : null,
    firmSignIn: config.identity.via === "cognito" ? pool(config.cognito, config.identity.poolMfaRequired) : null,
    // The staff pool's adapter (system-identity/service.ts) is the same CognitoIdentity; its pool's two-step rule is its own.
    staffSignIn: config.systemIdentity.via === "cognito" ? (new CognitoIdentity({ userPoolId: config.systemIdentity.userPoolId, clientId: config.systemIdentity.clientId, mfaRequired: true }).ready ? null : "no Cognito pool and app client in ca-central-1 are configured") : null,
    billing: runtimeBillingPorts(config).notReady ?? null,
    // As client-money-card.ts cardRail() reads them.
    cardRail: makeCardRail({ environment: config.environment, secretKey: key ? key.reveal() : null, connectWebhookSecret: hook ? hook.reveal() : null, appUrl: "" }).notReady,
    // The live runner reads the key file (p2/guard.ts loadKey); only whether it is there is read here, never the key.
    ai: aiLive && !existsSync(KEY_FILE) ? "Live AI runs are on, but the AI provider's key file is missing on this server." : null,
  };
}

/** The check job's registration (before the runner starts). */
export const INTEGRATIONS_JOB = Symbol("Integrations.job");

export default {
  controllers: [IntegrationsController],
  providers: [
    { provide: INTEGRATION_CHECKS, useFactory: (db: Db, jobs: PlatformJobs): IntegrationCheck[] => {
      const config = platformConfig(), aiLive = process.env.STUDIO_AI_LIVE === "approved";
      return integrationChecks({ notReady: notReadyOf(config, aiLive),
        config, env: process.env, emailProvider: config.environment !== "local" && config.ses.region ? "ses" : "local",
        aiLive,   // sources.ts aiLive's rule, read here without loading the runs folder
        lastAiCall: () => db.draftingJob.findFirst({ where: { mode: "LIVE", finishedAt: { not: null } }, orderBy: { finishedAt: "desc" }, select: { status: true, message: true, finishedAt: true } }),
        jobsReady: async () => { const r = await jobs.ready(); return r.ok ? { ...r, ...(await jobs.counts()) } : r; }, signingProvider: () => signingPort().provider, probes: realProbes(),
        // PF-118 part 2 (SA-9-13): the nightly Business numbers' last finished run (the run table only).
        businessNumbers: async () => { const r = await db.platformAnalyticsRun.findFirst({ where: { finishedAt: { not: null } }, orderBy: { startedAt: "desc" }, select: { startedAt: true, ok: true, error: true } }); return r ? { at: r.startedAt, ok: r.ok, error: r.error } : null; },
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
