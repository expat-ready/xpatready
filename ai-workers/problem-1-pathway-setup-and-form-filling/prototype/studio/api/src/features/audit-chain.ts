// AUD-1c part 2 (R1.97): the audit-chain checker on PF-14's runner: every 30 minutes from the last verified seq per
// chain, and a full pass weekly (audit/chain/checker.ts). Each job runs on its declared bypass use (asJob finds
// "job:<queue>", checker.bypass.ts). A run that could not raise its alert throws, so pg-boss retries it.
// Test: tests/check_aud1c_checker.ts.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { AuditChainChecker, CHAIN_CHECK_CRON, CHAIN_CHECK_QUEUE, CHAIN_FULL_CRON, CHAIN_FULL_QUEUE, CHAIN_ZONE } from "../platform/audit/chain/checker.ts";

/** The two jobs' registration (before the runner starts). */
export const AUDIT_CHAIN_JOBS = Symbol("AuditChain.jobs");

export default {
  providers: [{ provide: AuditChainChecker, useFactory: (db: Db) => new AuditChainChecker(db), inject: [Db] }, { provide: AUDIT_CHAIN_JOBS, useFactory: async (checker: AuditChainChecker, jobs: PlatformJobs) => {
    await jobs.handle(CHAIN_CHECK_QUEUE, async () => { await checker.run("incremental"); });
    await jobs.handle(CHAIN_FULL_QUEUE, async () => { await checker.run("full"); });
    await jobs.recurring(CHAIN_CHECK_QUEUE, CHAIN_CHECK_CRON, CHAIN_ZONE);
    await jobs.recurring(CHAIN_FULL_QUEUE, CHAIN_FULL_CRON, CHAIN_ZONE);
    return true;
  }, inject: [AuditChainChecker, PlatformJobs] }],
} satisfies Feature;
