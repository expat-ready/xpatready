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
// 5. PF-F3 part 4 (AG-9-21, SA-8-36): in that same quarantine transaction, after the event, the uploader's door hears it
//    (its onQuarantined, with the event's payload) and each active Owner of the firm gets one notice (NotificationPort,
//    kind file-quarantined, item the file: ids only), unless that Owner switched off in-app notices for NEEDS_YOU (the
//    port's own rule, AG-16 §3.3: every sender respects the switch; the quarantine still commits and the others are told). The conditional update makes it once per file; another firm's
//    Owners are never asked (the firm's own scope and its firm id). A notice that cannot be written rolls the quarantine
//    back like a failed onClean (rule 4): the file stays waiting and is retried, never served.
// 4. Nothing is left SCANNING for good (review round 1, I-1): a state write that fails (the door's onClean throws, the
//    database refuses) counts as an ERROR (rule 3), and a file still SCANNING an hour after it was stored (its job died
//    before any write: a crash, the database down through pg-boss's own retries) is queued again by the sweep, once an
//    hour, under a key of that hour. Fresh and stale files are taken in separate batches, so stuck files never crowd out
//    new uploads.
// 6. PF-F3 part 5 (SA-8-36; the row's "scanner down for more than 10 minutes (Sample): one AlertPort alert to the engineer
//    and one Owner notice"): an outage starts at the scanner's first ERROR answer (any reason but `not_found`, a file gone,
//    which is the file's fault, not the scanner's) and ends at its next CLEAN or INFECTED answer, or once no ERROR has come
//    for SCANNER_QUIET_MS (longer than the last retry's wait, so a scanner that came back while nothing was left to scan is
//    not still "down"; review I1, break M1). It remembers the firms whose files got an ERROR in it. Each minute's sweep, once
//    the outage is SCANNER_DOWN_MS old and those firms' files still wait (SCANNING or SCAN_PENDING), raises one `job_stuck`
//    alert (rule PF-F3.scanner_down, queue platform.files.scan, count = those firms) and tells each active Owner of each of
//    those firms once (NotificationPort, kind files-scanner-down, item the firm; group FIRM_AND_CONNECTIONS). A firm with no
//    ERROR in this outage (a new upload, files left from an earlier one) is never counted or told. Once per outage; a firm
//    whose notice cannot be written is tried again on the next sweep (P-607); the alert is not raised twice. Nothing waiting
//    when the 10 minutes pass: nobody is told and the outage is forgotten. The memory is this process's, as StuckCheck's
//    (Lead B ruling 3, 15 Nov). On S3 (GuardDuty, rule 7) the deployment runs two API tasks, each with its own memory: each
//    sees the answers its own jobs got, so an outage can be seen by both and alerted once by each (the alert adapter's
//    repeat window, and each Owner's notice list, may show it twice); a shared memory is a later row (named in the PR).
// 7. PF-F3 follow-up (GuardDuty; Lead 23's ruling, 5 Dec): a scanner that scans by itself answers PENDING until it has
//    finished the file. PENDING keeps the file waiting (never served): a file SCAN_PENDING from an earlier failed try goes
//    back to SCANNING (the scanner answers, it is still scanning; staff see the same words), so rule 4's hourly re-queue
//    looks at it again. It queues one more look PENDING_RECHECK_MS later, under its own key `pff3-scan:<file id>:<attempt>p<n>`
//    (the attempt in the key, and the count carried through a retry, so a retry's look never meets a key already used:
//    review I1), at most PENDING_CHECKS looks in all; past that, rule 4's hourly re-queue takes over. Each hourly re-queue
//    is a chain of its own: its retries and looks key under its hour (`h<yyyymmddhh>.<attempt>`, `h<…>.<attempt>p<n>`), so
//    a refused read on an hourly look still gets its three retries (review r2 I1). A file whose three retries all fail stays
//    SCAN_PENDING (rule 3, as before). A PENDING for a file
//    stored SCANNER_DOWN_MS ago or more counts as the scanner down (rule 6), from the time the file was stored, so "no tag
//    after 10 minutes" raises part 5's alert and notices; a younger PENDING neither starts nor ends an outage. A file counts
//    so once (this process remembers it until it gets an answer), so one stuck file among others scanned clean does not
//    start a new outage, and a new alert, at every look. While a file counted late is unanswered, an answer for another file
//    does not end the outage, so the next minute's sweep (a platform job: it may tell every firm's Owners) raises it; the
//    alert is never raised from inside a firm's scan job (break M2: there another firm's bypass line is refused).
//    An ERROR marked `final` (GuardDuty skipped, could not read, or failed the file: asking again changes nothing) moves the
//    file to SCAN_PENDING at once (held, never served), queues no retry, raises one `job_stuck` alert (rule
//    PF-F3.scan_unscannable, the file's id and firm; the alert adapter's repeat window keeps a second sighting quiet) and is
//    not the scanner down (the file's fault, as `not_found`).
import type { Prisma, PrismaClient } from "@prisma/client";
import type { JobPort } from "../../../../../ports/jobs.ts";
import { NOTIFICATION_KIND, type NotificationItem, type NotificationKind, type NotificationPort } from "../../../../../ports/notifications.ts";
import type { ScanPort, ScanVerdict } from "../../../../../ports/scan.ts";
import { SignatureName } from "../../../../../ports/scan.ts";
import { FILE_EVENT, FileQuarantined } from "../../../../../ports/events/files.ts";
import type { AlertPort } from "../../../../../ports/alert.ts";
import { asBypass, firmScope, touchEachFirm, withFirm } from "../../firm-scope.ts";
import { currentAlerts } from "../../observability/alerts.ts";
import { logPort } from "../../observability/log.ts";
import type { ScannedFile, UploadDoors } from "../uploads/doors.ts";
import { SCAN_SWEEP_USE, SCANNER_DOWN_USE } from "./scan.bypass.ts";

export const SCAN_QUEUE = "platform.files.scan";
export const SCAN_SWEEP_QUEUE = "platform.files.scan_sweep", SCAN_SWEEP_CRON = "* * * * *";
/** Sample (no source): the waits before the three retries of a scan that answered ERROR. */
export const SCAN_RETRY_DELAYS_MS: readonly number[] = Object.freeze([1, 4, 16].map((m) => m * 60_000));
/** The most SCANNING files one sweep queues per firm (the next minute's sweep takes the rest). */
export const SCAN_SWEEP_BATCH = 500;
const WAITING = ["SCANNING", "SCAN_PENDING"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sample (the row's "more than 10 minutes"; no source): the scanner down this long raises the alert and the notices (rule 6). */
export const SCANNER_DOWN_MS = 10 * 60_000;
/** Rule 6: an outage with no ERROR for this long is over: one minute past the longest retry wait (a file still failing
 *  answers again by then). */
export const SCANNER_QUIET_MS = Math.max(...SCAN_RETRY_DELAYS_MS) + 60_000;

/** Sample (no source): how long after a PENDING answer the file is looked at again (rule 7). */
export const PENDING_RECHECK_MS = 60_000;
/** Sample (no source): the most looks after PENDING answers, one a minute for the first hour; rule 4's hourly re-queue
 *  does the rest (rule 7). */
export const PENDING_CHECKS = 60;
/** Rule 7's alert rule for a file the scanner will not scan. */
export const UNSCANNABLE_RULE = "PF-F3.scan_unscannable";

/** Sample (no source): a file still SCANNING this long after it was stored is queued again (rule 4). */
export const SCAN_STALE_MS = 60 * 60_000;

export const scanJobKey = (fileId: string, attempt: number | string) => `pff3-scan:${fileId.toLowerCase()}:${attempt}`;
/** Rule 4's key: one per file and UTC hour (`h2026120203`). */
export const staleChainOf = (at: number) => `h${new Date(at).toISOString().slice(0, 13).replace(/[-T]/g, "")}`;
export const staleScanKey = (fileId: string, at: number) => scanJobKey(fileId, staleChainOf(at));
/** Rule 4's chain (review r2 I1): an hourly re-queue's retries and looks key under its hour (`h2026120203.2`,
 *  `h2026120203.1p1`), so they never meet a key the first chain, or an earlier hour, already spent. */
const CHAIN = /^h\d{10}$/;
const chainKey = (fileId: string, chain: string | undefined, rest: string | number) => scanJobKey(fileId, chain ? `${chain}.${rest}` : rest);

/** `notifications`: NotificationPort's real adapter (NOTIFICATION_PORT); none bound, no Owner notice (rule 5). */
export type ScanJobDeps = { db: PrismaClient; scan: ScanPort; doors: UploadDoors; jobs: Pick<JobPort, "enqueue" | "schedule">; now: () => number; notifications?: NotificationPort<Prisma.TransactionClient> | null; alerts?: () => AlertPort };
export type ScanOutcome = { state: "CLEAN" | "QUARANTINED" | "SCAN_PENDING" | "SCANNING"; changed: boolean; retryQueued?: boolean } | { state: "GONE"; changed: false };

/** Rule 6's memory: when the scanner first and last failed in this outage, the firms whose files failed, whether the
 *  alert went, and which firms were told (or are being told). */
type Outage = { since: number; last: number; firms: Set<string>; alerted: boolean; told: Set<string>; late: Set<string> };

export class ScanJob {
  #down: Outage | null = null;
  /** Rule 7: the files whose late PENDING has already counted as the scanner down (forgotten once the file is answered). */
  #late = new Set<string>();
  constructor(private readonly d: ScanJobDeps) {}

  /** Rule 6: since when the scanner has not answered (null: it answers), for tests and the state words. */
  get scannerDownSince(): number | null { return this.#live()?.since ?? null; }

  /** Rule 6: the outage, unless it has been quiet SCANNER_QUIET_MS (then it is over and forgotten). */
  #live(): Outage | null {
    if (this.#down && this.d.now() - this.#down.last >= SCANNER_QUIET_MS) this.#down = null;
    return this.#down;
  }

  /** Registers the sweep and the per-file scan on PF-14's runner (before it starts). */
  async register(jobs: Pick<JobPort, "handle" | "recurring">) {
    await jobs.handle(SCAN_QUEUE, async (job) => {
      const fileId = String(job.payload.fileId ?? ""), attempt = Number(job.payload.attempt ?? 1), check = Number(job.payload.check ?? 0);
      const chain = job.payload.chain === undefined ? undefined : String(job.payload.chain);
      if (!job.firmId || !UUID.test(fileId) || !Number.isInteger(attempt) || attempt < 1 || !Number.isInteger(check) || check < 0 || (chain !== undefined && !CHAIN.test(chain))) throw new Error("platform.files.scan: a firm job naming a file id and an attempt");
      await this.scanOne(job.firmId, fileId, attempt, check, chain);
    });
    await jobs.handle(SCAN_SWEEP_QUEUE, async () => { await this.sweep(); });
    await jobs.recurring(SCAN_SWEEP_QUEUE, SCAN_SWEEP_CRON, "UTC");
  }

  /** Rule 1: queues one scan job per SCANNING file, each as its own firm. */
  async sweep(): Promise<{ firms: number; queued: number; skipped: number }> {
    const { firms, skipped } = await asBypass(SCAN_SWEEP_USE, async () => {
      const rows = await this.d.db.platFile.groupBy({ by: ["firmId"], where: { scanState: "SCANNING" }, orderBy: { firmId: "asc" } });
      const ids = rows.map((r) => r.firmId.toLowerCase());
      const { failed } = await touchEachFirm(this.d.db, ids);
      return { firms: ids.filter((f) => !failed.has(f)), skipped: failed.size };
    });
    let queued = 0;
    for (const firmId of firms) {
      try {
        const now = this.d.now(), cutoff = new Date(now - SCAN_STALE_MS);
        const batch = (stale: boolean) => withFirm(firmId, () => this.d.db.platFile.findMany({ where: { firmId, scanState: "SCANNING", createdAt: stale ? { lt: cutoff } : { gte: cutoff } }, select: { id: true }, orderBy: { createdAt: "asc" }, take: SCAN_SWEEP_BATCH }));
        for (const f of await batch(false)) if ((await this.d.jobs.enqueue(SCAN_QUEUE, { fileId: f.id, attempt: 1 }, { firmId, key: scanJobKey(f.id, 1) })).queued) queued++;
        for (const f of await batch(true)) {
          // Its first key is queued too, in case the file never had one (stored while the job runner was off).
          if ((await this.d.jobs.enqueue(SCAN_QUEUE, { fileId: f.id, attempt: 1 }, { firmId, key: scanJobKey(f.id, 1) })).queued) queued++;
          else if ((await this.d.jobs.enqueue(SCAN_QUEUE, { fileId: f.id, attempt: 1, chain: staleChainOf(now) }, { firmId, key: staleScanKey(f.id, now) })).queued) queued++;
        }
      } catch (e) { logPort.error("scan_sweep_failed", e, { firmId }); }
    }
    try { await this.checkScannerDown(); } catch (e) { logPort.error("scanner_down_check_failed", e, {}); }
    return { firms: firms.length, queued, skipped };
  }

  /** Rule 6: once the scanner has been down SCANNER_DOWN_MS with files waiting, one alert and one notice per Owner of
   *  each waiting firm, once per outage. Returns what it did (tests). */
  async checkScannerDown(): Promise<{ alerted: boolean; told: string[] }> {
    const down = this.#live(), now = this.d.now();
    if (!down || now - down.since < SCANNER_DOWN_MS) return { alerted: false, told: [] };
    const firms = await asBypass(SCANNER_DOWN_USE, async () => {
      const rows = await this.d.db.platFile.groupBy({ by: ["firmId"], where: { firmId: { in: [...down.firms] }, scanState: { in: [...WAITING] } }, orderBy: { firmId: "asc" } });
      const ids = rows.map((r) => r.firmId.toLowerCase()).filter((f) => !down.told.has(f));
      if (!ids.length) return { ids, waiting: rows.length };
      const { failed } = await touchEachFirm(this.d.db, ids);
      return { ids: ids.filter((f) => !failed.has(f)), waiting: rows.length };
    });
    if (this.#down !== down) return { alerted: false, told: [] };   // the scanner answered while we read (review nit, break m1)
    if (!firms.waiting) { this.#down = null; return { alerted: false, told: [] }; }
    let alerted = false;
    if (!down.alerted) {
      down.alerted = true;   // before the raise: an adapter that throws is not asked again every minute (it logs)
      try { alerted = (await (this.d.alerts ?? currentAlerts)().raise("job_stuck", { rule: "PF-F3.scanner_down", queue: SCAN_QUEUE, count: firms.waiting })).raised; }
      catch (e) { logPort.error("scanner_down_alert_failed", e, {}); }
      logPort.warn("scanner_down", { downMs: now - down.since, firms: firms.waiting });
    }
    const told: string[] = [];
    if (this.d.notifications) for (const firmId of firms.ids) {
      if (down.told.has(firmId)) continue;   // a check running at the same time took it (break m5)
      down.told.add(firmId);
      try {
        await withFirm(firmId, () => this.d.db.$transaction(async (tx) => { await this.#tellOwners(tx, firmId, NOTIFICATION_KIND.FILES_SCANNER_DOWN, { kind: "firm", id: firmId }); }));
        told.push(firmId);
      } catch (e) { down.told.delete(firmId); logPort.error("scanner_down_notice_failed", e, { firmId }); }
    }
    return { alerted, told };
  }

  /** Rule 6: an answer from the scanner (CLEAN or INFECTED) ends the outage; an ERROR other than a missing file starts one
   *  (or adds to the live one) and names its firm. */
  #heard(verdict: ScanVerdict, firmId: string, fileId: string, storedAt: number) {
    const now = this.d.now();
    if (verdict.verdict !== "PENDING") this.#forget(fileId);   // review r2 nit 4: a final ERROR too
    if (verdict.verdict === "CLEAN" || verdict.verdict === "INFECTED") {
      // Rule 7 (break M2): an answer for one file does not end an outage while a file counted late is still unanswered; the
      // next sweep (a platform job, which may tell every firm) raises it.
      this.#down?.late.delete(fileId);
      if (!this.#down?.late.size) this.#down = null;
      return;
    }
    // Rule 7: a PENDING younger than SCANNER_DOWN_MS says nothing about the scanner; an older one is the scanner down since
    // the file was stored. A final ERROR is the file's fault, like a file gone.
    if (verdict.verdict === "PENDING" && (now - storedAt < SCANNER_DOWN_MS || this.#late.has(fileId))) return;
    if (verdict.verdict === "PENDING") this.#late.add(fileId);
    if (verdict.verdict === "ERROR" && (verdict.reason === "not_found" || verdict.final)) return;
    const since = verdict.verdict === "PENDING" ? storedAt : now;
    const down = this.#live() ?? (this.#down = { since, last: now, firms: new Set(), alerted: false, told: new Set(), late: new Set() });
    if (verdict.verdict === "PENDING") down.late.add(fileId);
    down.since = Math.min(down.since, since); down.last = now; down.firms.add(firmId.toLowerCase());
  }

  /** Rules 2 and 3: one file's scan, as its firm. */
  async scanOne(firmId: string, fileId: string, attempt = 1, check = 0, chain?: string): Promise<ScanOutcome> {
    if (chain !== undefined && !CHAIN.test(chain)) throw new Error("platform.files.scan: a chain is an hour tag (h<yyyymmddhh>)");
    return withFirm(firmId, async () => {
      const row = await this.d.db.platFile.findFirst({ where: { id: fileId, firmId }, select: { id: true, firmId: true, key: true, door: true, sha256: true, sizeBytes: true, mediaType: true, scanState: true, createdAt: true } });
      if (!row) { this.#forget(fileId); return { state: "GONE", changed: false }; }
      if (!(WAITING as readonly string[]).includes(row.scanState)) { this.#forget(fileId); return { state: row.scanState as "CLEAN" | "QUARANTINED", changed: false }; }
      let verdict: ScanVerdict;
      try { verdict = await this.d.scan.scan(row.firmId, row.key); } catch (e) { logPort.error("scan_failed", e, { firmId }); verdict = { verdict: "ERROR", reason: "scan_threw" }; }
      if (verdict.verdict === "INFECTED" && !SignatureName.safeParse(verdict.name).success) verdict = { verdict: "INFECTED", name: "Unnamed signature" };
      this.#heard(verdict, firmId, row.id, row.createdAt.getTime());   // rules 6 and 7
      if (verdict.verdict === "PENDING") return this.#recheck(row.id, firmId, attempt, check, row.scanState as "SCANNING" | "SCAN_PENDING", chain);
      if (verdict.verdict === "ERROR" && verdict.final) return this.#held(row.id, firmId, verdict.reason);
      if (verdict.verdict === "ERROR") return this.#pending(row.id, firmId, attempt, verdict.reason, check, chain);
      const file: ScannedFile = { id: row.id, firmId: row.firmId, key: row.key, door: row.door as ScannedFile["door"], sha256: row.sha256, sizeBytes: row.sizeBytes, mediaType: row.mediaType };
      const at = new Date(this.d.now());
      let changed: boolean;
      try { changed = await this.d.db.$transaction(async (tx) => {
        const n = verdict.verdict === "CLEAN"
          ? await tx.platFile.updateMany({ where: { id: row.id, firmId, scanState: { in: [...WAITING] } }, data: { scanState: "CLEAN", scannedAt: at } })
          : await tx.platFile.updateMany({ where: { id: row.id, firmId, scanState: { in: [...WAITING] } }, data: { scanState: "QUARANTINED", scannedAt: at, signatureName: verdict.name } });
        if (n.count !== 1) return false;
        if (verdict.verdict === "CLEAN") await this.d.doors.get(file.door)?.onClean?.(tx, file);
        else {
          const event = FileQuarantined.parse({ fileId: file.id, firmId: file.firmId, door: file.door, key: file.key, signatureName: verdict.name });
          await tx.moduleEvent.create({ data: { firmId, type: FILE_EVENT.FILE_QUARANTINED, subjectId: file.id, payload: event } });
          await this.d.doors.get(file.door)?.onQuarantined?.(tx, event);   // rule 5
          await this.#tellOwners(tx, firmId, NOTIFICATION_KIND.FILE_QUARANTINED, { kind: "file", id: file.id });
        }
        return true;
      }); } catch (e) {
        // Rule 4: the write failed (the door's onClean, the database): an ERROR, so a retry is queued; never CLEAN.
        logPort.error("scan_write_failed", e, { firmId });
        return this.#pending(row.id, firmId, attempt, "write_failed", check, chain);
      }
      if (changed && verdict.verdict === "INFECTED") logPort.warn("file_quarantined", { firmId });
      return { state: verdict.verdict === "CLEAN" ? "CLEAN" : "QUARANTINED", changed };
    });
  }

  /** Rules 5 and 6: one notice to each active Owner of the firm (SA-8-36), in the caller's transaction. */
  async #tellOwners(tx: Prisma.TransactionClient, firmId: string, kind: NotificationKind, item: NotificationItem) {
    if (!this.d.notifications) return;
    const owners = await tx.platformStaff.findMany({ where: firmScope(firmId, { status: "ACTIVE" as const, grants: { some: { firmId, role: "OWNER" as const, endedAt: null } } }), select: { id: true }, orderBy: { id: "asc" } });
    for (const o of owners) await this.d.notifications.notify(tx, { staffId: o.id }, kind, item);
  }

  /** Rule 7: a file gone or already answered is no longer late, nor holds an outage open. */
  #forget(fileId: string) {
    this.#late.delete(fileId); this.#down?.late.delete(fileId);
  }

  /** Rule 7: still scanning: no state change, one more look a minute later (while looks are left). */
  async #recheck(fileId: string, firmId: string, attempt: number, check: number, state: "SCANNING" | "SCAN_PENDING", chain?: string): Promise<ScanOutcome> {
    let retryQueued = false;
    if (check < PENDING_CHECKS) retryQueued = (await this.d.jobs.schedule(SCAN_QUEUE, new Date(this.d.now() + PENDING_RECHECK_MS), { fileId, attempt, check: check + 1, ...(chain ? { chain } : {}) }, { firmId, key: chainKey(fileId, chain, `${attempt}p${check + 1}`) })).queued;
    // Review I1: back to SCANNING from an earlier failed try, so rule 4's hourly re-queue covers it once the looks end.
    const back = state === "SCAN_PENDING" ? (await this.d.db.platFile.updateMany({ where: { id: fileId, firmId, scanState: "SCAN_PENDING" }, data: { scanState: "SCANNING" } })).count === 1 : false;
    return { state: "SCANNING", changed: back, retryQueued };
  }

  /** Rule 7: a file the scanner will not scan: held at once, no retry, one alert. */
  async #held(fileId: string, firmId: string, reason: string): Promise<ScanOutcome> {
    const n = await this.d.db.platFile.updateMany({ where: { id: fileId, firmId, scanState: "SCANNING" }, data: { scanState: "SCAN_PENDING" } });
    logPort.warn("scan_unscannable", { firmId, reason });
    try { await (this.d.alerts ?? currentAlerts)().raise("job_stuck", { rule: UNSCANNABLE_RULE, queue: SCAN_QUEUE, firmId, entity: "plat_file", entityKey: fileId.toLowerCase() }); }
    catch (e) { logPort.error("scan_unscannable_alert_failed", e, { firmId }); }
    return { state: "SCAN_PENDING", changed: n.count === 1, retryQueued: false };
  }

  /** Rule 3: the next try first (while one is left), then SCAN_PENDING. */
  async #pending(fileId: string, firmId: string, attempt: number, reason: string, check = 0, chain?: string): Promise<ScanOutcome> {
    const wait = SCAN_RETRY_DELAYS_MS[attempt - 1];
    let retryQueued = false;
    // Rule 7: the looks already spent are carried, so a scanner that answers PENDING after a failed try keeps one budget.
    if (wait !== undefined) retryQueued = (await this.d.jobs.schedule(SCAN_QUEUE, new Date(this.d.now() + wait), { fileId, attempt: attempt + 1, ...(check ? { check } : {}), ...(chain ? { chain } : {}) }, { firmId, key: chainKey(fileId, chain, attempt + 1) })).queued;
    const n = await this.d.db.platFile.updateMany({ where: { id: fileId, firmId, scanState: "SCANNING" }, data: { scanState: "SCAN_PENDING" } });
    logPort.warn("scan_pending", { firmId, attempt, reason, retry: wait !== undefined });
    return { state: "SCAN_PENDING", changed: n.count === 1, retryQueued };
  }
}
