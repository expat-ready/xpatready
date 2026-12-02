// PF-F3 part 1 (map row 66; R1.66; SA-8-36, SA8-D2; AG-9-21): the scan job. Every stored upload starts SCANNING (PF-F2's
// rail writes it so; the database refuses any other start); this job asks ScanPort about each and moves it once:
// 1. The sweep, every minute (a platform job on its declared bypass use, scan.bypass.ts): the firms with a SCANNING file
//    (firm ids only), each firm's platform.bypass line in its own transaction (a firm whose line cannot be written is
//    skipped, P-607), then, as that firm, one scan job per SCANNING file, key `pff3-scan:<file id>:1`. A key never queues
//    twice (JobPort), so a file waiting for its scan is never queued again by the next sweep.
// 2. One file's scan (a firm job, run as its firm by PF-14's runner): a file no longer SCANNING or SCAN_PENDING is left
//    alone (a second run of the same job changes nothing). CLEAN → CLEAN with its scan time, and the door's onClean in the
//    same transaction (it only makes the file ready to review; #1877 Q1). INFECTED → QUARANTINED with the scanner's name,
//    and one file.quarantined event in the same transaction; the file is kept (audit) and never served (part 2's gate).
// 3. ERROR (the scanner down, the file unreadable) → SCAN_PENDING, never CLEAN (AG-9-21), and the next try is queued first
//    (so a crash between the two loses no try): three retries after 1, 4 and 16 minutes (Sample; no source). After the
//    third the file stays SCAN_PENDING for staff. The 10-minute scanner-down alert and the Owner's notice (SA-8-36) are
//    part 3.
// The state change is one conditional update (only from SCANNING or SCAN_PENDING), so two runs at once change the file,
// call onClean and write the event once.
import type { PrismaClient } from "@prisma/client";
import type { JobPort } from "../../../../../ports/jobs.ts";
import type { ScanPort, ScanVerdict } from "../../../../../ports/scan.ts";
import { SignatureName } from "../../../../../ports/scan.ts";
import { FILE_EVENT, FileQuarantined } from "../../../../../ports/events/files.ts";
import { asBypass, touchEachFirm, withFirm } from "../../firm-scope.ts";
import { logPort } from "../../observability/log.ts";
import type { ScannedFile, UploadDoors } from "../uploads/doors.ts";
import { SCAN_SWEEP_USE } from "./scan.bypass.ts";

export const SCAN_QUEUE = "platform.files.scan";
export const SCAN_SWEEP_QUEUE = "platform.files.scan_sweep", SCAN_SWEEP_CRON = "* * * * *";
/** Sample (no source): the waits before the three retries of a scan that answered ERROR. */
export const SCAN_RETRY_DELAYS_MS: readonly number[] = Object.freeze([1, 4, 16].map((m) => m * 60_000));
/** The most SCANNING files one sweep queues per firm (the next minute's sweep takes the rest). */
export const SCAN_SWEEP_BATCH = 500;
const WAITING = ["SCANNING", "SCAN_PENDING"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const scanJobKey = (fileId: string, attempt: number) => `pff3-scan:${fileId.toLowerCase()}:${attempt}`;

export type ScanJobDeps = { db: PrismaClient; scan: ScanPort; doors: UploadDoors; jobs: Pick<JobPort, "enqueue" | "schedule">; now: () => number };
export type ScanOutcome = { state: "CLEAN" | "QUARANTINED" | "SCAN_PENDING" | "SCANNING"; changed: boolean; retryQueued?: boolean } | { state: "GONE"; changed: false };

export class ScanJob {
  constructor(private readonly d: ScanJobDeps) {}

  /** Registers the sweep and the per-file scan on PF-14's runner (before it starts). */
  async register(jobs: Pick<JobPort, "handle" | "recurring">) {
    await jobs.handle(SCAN_QUEUE, async (job) => {
      const fileId = String(job.payload.fileId ?? ""), attempt = Number(job.payload.attempt ?? 1);
      if (!job.firmId || !UUID.test(fileId) || !Number.isInteger(attempt) || attempt < 1) throw new Error("platform.files.scan: a firm job naming a file id and an attempt");
      await this.scanOne(job.firmId, fileId, attempt);
    });
    await jobs.handle(SCAN_SWEEP_QUEUE, async () => { await this.sweep(); });
    await jobs.recurring(SCAN_SWEEP_QUEUE, SCAN_SWEEP_CRON, "UTC");
  }

  /** Rule 1: queues one scan job per SCANNING file, each as its own firm. */
  async sweep(): Promise<{ firms: number; queued: number; skipped: number }> {
    const { firms, skipped } = await asBypass(SCAN_SWEEP_USE, async () => {
      const rows = await this.d.db.platFile.findMany({ where: { scanState: "SCANNING" }, select: { firmId: true }, distinct: ["firmId"], orderBy: { firmId: "asc" } });
      const ids = rows.map((r) => r.firmId.toLowerCase());
      const { failed } = await touchEachFirm(this.d.db, ids);
      return { firms: ids.filter((f) => !failed.has(f)), skipped: failed.size };
    });
    let queued = 0;
    for (const firmId of firms) {
      try {
        const files = await withFirm(firmId, () => this.d.db.platFile.findMany({ where: { firmId, scanState: "SCANNING" }, select: { id: true }, orderBy: { createdAt: "asc" }, take: SCAN_SWEEP_BATCH }));
        for (const f of files) if ((await this.d.jobs.enqueue(SCAN_QUEUE, { fileId: f.id, attempt: 1 }, { firmId, key: scanJobKey(f.id, 1) })).queued) queued++;
      } catch (e) { logPort.error("scan_sweep_failed", e, { firmId }); }
    }
    return { firms: firms.length, queued, skipped };
  }

  /** Rules 2 and 3: one file's scan, as its firm. */
  async scanOne(firmId: string, fileId: string, attempt = 1): Promise<ScanOutcome> {
    return withFirm(firmId, async () => {
      const row = await this.d.db.platFile.findFirst({ where: { id: fileId, firmId }, select: { id: true, firmId: true, key: true, door: true, sha256: true, sizeBytes: true, mediaType: true, scanState: true } });
      if (!row) return { state: "GONE", changed: false };
      if (!(WAITING as readonly string[]).includes(row.scanState)) return { state: row.scanState as "CLEAN" | "QUARANTINED", changed: false };
      let verdict: ScanVerdict;
      try { verdict = await this.d.scan.scan(row.firmId, row.key); } catch (e) { logPort.error("scan_failed", e, { firmId }); verdict = { verdict: "ERROR", reason: "scan_threw" }; }
      if (verdict.verdict === "INFECTED" && !SignatureName.safeParse(verdict.name).success) verdict = { verdict: "INFECTED", name: "Unnamed signature" };
      if (verdict.verdict === "ERROR") return this.#pending(row.id, firmId, attempt, verdict.reason);
      const file: ScannedFile = { id: row.id, firmId: row.firmId, key: row.key, door: row.door as ScannedFile["door"], sha256: row.sha256, sizeBytes: row.sizeBytes, mediaType: row.mediaType };
      const at = new Date(this.d.now());
      const changed = await this.d.db.$transaction(async (tx) => {
        const n = verdict.verdict === "CLEAN"
          ? await tx.platFile.updateMany({ where: { id: row.id, firmId, scanState: { in: [...WAITING] } }, data: { scanState: "CLEAN", scannedAt: at } })
          : await tx.platFile.updateMany({ where: { id: row.id, firmId, scanState: { in: [...WAITING] } }, data: { scanState: "QUARANTINED", scannedAt: at, signatureName: verdict.name } });
        if (n.count !== 1) return false;
        if (verdict.verdict === "CLEAN") await this.d.doors.get(file.door)?.onClean?.(tx, file);
        else await tx.moduleEvent.create({ data: { firmId, type: FILE_EVENT.FILE_QUARANTINED, subjectId: file.id, payload: FileQuarantined.parse({ fileId: file.id, firmId: file.firmId, door: file.door, key: file.key, signatureName: verdict.name }) } });
        return true;
      });
      if (changed && verdict.verdict === "INFECTED") logPort.warn("file_quarantined", { firmId });
      return { state: verdict.verdict === "CLEAN" ? "CLEAN" : "QUARANTINED", changed };
    });
  }

  /** Rule 3: the next try first (while one is left), then SCAN_PENDING. */
  async #pending(fileId: string, firmId: string, attempt: number, reason: string): Promise<ScanOutcome> {
    const wait = SCAN_RETRY_DELAYS_MS[attempt - 1];
    let retryQueued = false;
    if (wait !== undefined) retryQueued = (await this.d.jobs.schedule(SCAN_QUEUE, new Date(this.d.now() + wait), { fileId, attempt: attempt + 1 }, { firmId, key: scanJobKey(fileId, attempt + 1) })).queued;
    const n = await this.d.db.platFile.updateMany({ where: { id: fileId, firmId, scanState: "SCANNING" }, data: { scanState: "SCAN_PENDING" } });
    logPort.warn("scan_pending", { firmId, attempt, reason, retry: wait !== undefined });
    return { state: "SCAN_PENDING", changed: n.count === 1, retryQueued };
  }
}
