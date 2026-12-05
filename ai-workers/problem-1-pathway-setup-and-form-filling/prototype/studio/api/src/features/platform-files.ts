// PF-F2 part 1 (R1.64): the upload rail. UploadDoors is UploadDoorPort's registry (modules register their doors on it at
// start-up); UploadRail is tus at /api/platform/files/uploads, storing finished files through the app's FilesPort (the
// `LocalFiles` token: PF-15's EntitledFiles over the bound store, so plan storage limits hold), asking PgLegalHolds before
// the hourly cleanup removes an expired upload. Off (every request 503) where the store is S3, i.e. the deployment, which
// runs two API tasks: disk staging and tus's in-process lock would lose resumes between them (review M1).
// PF-F3 part 1 (R1.66): ScanJob, the scan sweep and each file's scan (platform/files/scan/scan-job.ts); on S3 its scanner
// is GuardDuty (PF-F3 follow-up).
// PF-F3 part 6 (R1.66): FileStates and GET /api/platform/files/state?key= (platform/files/scan/state.ts, state-routes.ts).
import type { Feature } from "../features.ts";
import { logPort } from "../platform/observability/log.ts";
import { Db } from "../core.ts";
import { LocalFiles } from "../front-office/files.ts";
import { UploadDoors } from "../platform/files/uploads/doors.ts";
import { UploadRail } from "../platform/files/uploads/rail.ts";
import { UploadsController } from "../platform/files/uploads/routes.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { PgLegalHolds } from "../platform/register/holds/adapter.ts";
import { boundFiles, filesAdapterOf } from "../platform/files/choose.ts";
import { S3Files } from "../platform/files/s3-files.ts";
import { GuardDutyScan } from "../platform/files/scan/guardduty-scan.ts";
import { gatedFiles } from "../platform/files/scan/gate.ts";
import { EicarOnlyScan } from "../platform/files/scan/local-scan.ts";
import { ScanJob } from "../platform/files/scan/scan-job.ts";
import { FileStates } from "../platform/files/scan/state.ts";
import { FileStateController } from "../platform/files/scan/state-routes.ts";
import type { FilesPort } from "../../../ports/files.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { NOTIFICATION_PORT } from "../platform/notifications/store.ts";
import type { Prisma } from "@prisma/client";

export default {
  controllers: [UploadsController, FileStateController],
  providers: [
    FileStates,
    { provide: UploadDoors, useValue: new UploadDoors() },
    { provide: UploadRail, useFactory: async (db: Db, files: FilesPort, doors: UploadDoors, holds: PgLegalHolds, clock: PlatformClock, jobs: PlatformJobs) => {
      // Off on S3 (the deployment's two tasks), read from the same setting PF-F1b binds the store by.
      const rail = new UploadRail({ db, files, doors, holds, now: () => clock.now(), off: process.env.PLATFORM_FILES?.trim() === "s3" });
      await rail.register(jobs);
      return rail;
    }, inject: [Db, LocalFiles, UploadDoors, PgLegalHolds, PlatformClock, PlatformJobs] },
    // PF-F3 part 1 (R1.66): the scan job, while the store is the local folder, on the reference app's stand-in scanner (it
    // finds only the EICAR test file: NOT a virus scanner). On S3 (the deployment) the real adapter, GuardDuty's scan tag
    // (scan/guardduty-scan.ts, PF-F3 follow-up).
    // Part 2a: the stand-in only when the store is the local folder (filesAdapterOf, the store's own setting; review nit 2 on
    // #4583), and the stand-in reads through the gate's getForScan.
    // Part 4: the Owner's notice goes through NotificationPort's real adapter (optional: a build without it tells nobody).
    { provide: ScanJob, useFactory: async (db: Db, files: FilesPort, doors: UploadDoors, clock: PlatformClock, jobs: PlatformJobs, notifications?: NotificationPort<Prisma.TransactionClient>) => {
      // Only PLATFORM_FILES is passed (PF-24w: PLATFORM_ENVIRONMENT is read once, by the loader); an unset store in
      // production has already stopped the start-up in the store's own binding (boundFiles).
      // PF-F3 follow-up (GuardDuty, R1.66): on S3 the scanner is GuardDuty's tag on the bound store's object (never the
      // stand-in); a store that is not S3Files there binds nothing (fail closed: files stay SCANNING, never CLEAN).
      let scan: EicarOnlyScan | GuardDutyScan;
      if (filesAdapterOf({ PLATFORM_FILES: process.env.PLATFORM_FILES }) === "local") scan = new EicarOnlyScan(gatedFiles(db, files));
      else {
        // Through the gate, as the stand-in reads (tagsForScan, the scan code's own way past it); the bound store itself,
        // so the S3 object's tags are read, not a wrapper's.
        const gated = gatedFiles(db, boundFiles());
        if (!(gated.store instanceof S3Files) || !gated.readsTags) return null;
        scan = new GuardDutyScan({ tagsOf: (firm, key) => gated.tagsForScan(firm, key) });
      }
      // Review nit 2: a job without the port tells no Owner; say so once at start rather than drop notices silently.
      if (!notifications) logPort.warn("scan_job_no_notifications", { why: "no NotificationPort bound (PF-18n): a quarantined file's Owner notice is not sent" });
      const job = new ScanJob({ db, scan, doors, jobs, now: () => clock.now(), notifications: notifications ?? null });
      await job.register(jobs);
      return job;
    }, inject: [Db, LocalFiles, UploadDoors, PlatformClock, PlatformJobs, { token: NOTIFICATION_PORT, optional: true }] },
  ],
} satisfies Feature;
