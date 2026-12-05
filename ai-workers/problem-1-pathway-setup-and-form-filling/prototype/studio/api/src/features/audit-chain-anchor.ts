// QA-844 (R1.97; SA-11-5): the audit chain's head anchored in the write-once archive every 30 minutes when it has
// advanced, and every chain checked against its anchored head (audit/chain/anchor.ts), on PF-14's runner. The archive
// is AUD-2's (CLOSURE_ARCHIVE, features/platform-audit-archive.ts): S3 with Object Lock when
// PLATFORM_AUDIT_ARCHIVE_BUCKET is set, else none, and each run then logs audit_chain_anchor_off. The job runs on its
// declared bypass use (asJob finds "job:<queue>", anchor.bypass.ts). Test: tests/check_qa844_chain_anchor.ts.
import type { Feature } from "../features.ts";
import type { AuditArchivePort } from "../../../ports/audit-archive.ts";
import { Db } from "../core.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { AuditChainAnchor, CHAIN_ANCHOR_CRON, CHAIN_ANCHOR_QUEUE, CHAIN_ANCHOR_ZONE } from "../platform/audit/chain/anchor.ts";
import { CLOSURE_ARCHIVE } from "./platform-firm-closure.ts";

/** The job's registration (before the runner starts). */
export const AUDIT_ANCHOR_JOBS = Symbol("AuditChainAnchor.jobs");

export default {
  providers: [{ provide: AuditChainAnchor, useFactory: (db: Db, archive: AuditArchivePort | null | undefined) => new AuditChainAnchor(db, archive ?? null), inject: [Db, { token: CLOSURE_ARCHIVE, optional: true }] },
    { provide: AUDIT_ANCHOR_JOBS, useFactory: async (anchor: AuditChainAnchor, jobs: PlatformJobs) => {
      await jobs.handle(CHAIN_ANCHOR_QUEUE, async () => { await anchor.run(); });
      await jobs.recurring(CHAIN_ANCHOR_QUEUE, CHAIN_ANCHOR_CRON, CHAIN_ANCHOR_ZONE);
      return true;
    }, inject: [AuditChainAnchor, PlatformJobs] }],
} satisfies Feature;
