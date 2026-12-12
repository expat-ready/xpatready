// CS-D1 part 1 (Release 1 rows R1.64, R1.66; brief design/briefs/CS-D1.md part 1; AG-9-16@32dbcf66, AG-9-17@d5ea489d,
// AG-9-20@461ebe6c, AG-9-31@070128cf): the case side's one way to store and read a case document's file, through the
// platform's FilesPort under the firm of the document's case.
// 1. The port is the app's bound store under PF-15's plan storage limit, behind PF-F3's scan gate (CaseFiles, the provider
//    below: gatedFiles(EntitledFiles(boundFiles())), as the retainers and the upload rail take it, so a firm refused on the
//    rail is refused here too; PR #4741 review); no case-side file makes its own LocalFiles (contract §1 rule 4). The move
//    tool keeps the raw bound store: a migration is never refused for the limit.
// 2. Keys carry no firm (the port puts each firm in its own folder). A file the case side writes itself (the multipart
//    routes kept until part 3; the move tool) goes under `case-files/<subject id>/<document id>.<ext>`. Not under the
//    rail's `case-documents/` folder: PF-F3's gate reads bytes there with no plat_file row as an upload still being
//    finished (409 for ever). The multipart routes' files get their plat_file row in the document row's transaction and are
//    scanned like every upload (SCAN-MULTIPART, withScannedCaseFile); the move tool's have none yet. A file that came through the rail's doors keeps the rail's own key (it has its plat_file row), so the gate judges it: 409 while
//    SCANNING or SCAN_PENDING, 410 once QUARANTINED (QA-819).
// 3. The bytes are put BEFORE the row is written and OUTSIDE its transaction (withStoredCaseFile): a slow store (S3, a
//    large file) never outlasts the transaction's time limit. A write that then fails (a refusal, a conflict, the commit)
//    deletes the key it put, so no unreferenced bytes stay in the firm's storage (PR #4741 review); never a half row.
//    A rail upload's key is the rail's and is never deleted here.
// 4. A read gets the file by the row's firm and key (a row from before this part, with no key yet, falls back to its
//    path under the workspace's files until tools/csd1-move-documents.ts moved it), then checks its sha256 against the
//    row (AG-9-31): a mismatch answers 409 in today's words. No file answers 404 "No such document.". The gate's own
//    refusals (409, 410) pass through as they are; any other failure of the store's read (S3's IntegrityMismatch, a
//    damaged object) is a changed file (CaseFileUnreadable: 409 on a read, "found changed" for the check), never a 500.
import { HttpException, HttpStatus } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FileKey, sha256Hex, type FilesPort } from "../../../ports/files.ts";
import { Db, fail, VAR, WORKSPACE_KEY } from "../core.ts";
import { EntitledFiles, StorageWatch } from "../platform/entitlements/storage.ts";
import { boundFiles } from "../platform/files/choose.ts";
import { firmScope, withFirm } from "../platform/firm-scope.ts";
import { gatedFiles } from "../platform/files/scan/gate.ts";
import type { ScanJob } from "../platform/files/scan/scan-job.ts";
import { logPort } from "../platform/observability/log.ts";
import type { Prisma } from "@prisma/client";
import { PlatformClock } from "../platform/identity/port.ts";

/** The Nest token for the case side's FilesPort. */
export abstract class CaseFiles {}
/** The one provider (the same object in every feature that lists it, so the app adds it once). */
export const caseFilesProvider = Object.freeze({ provide: CaseFiles,
  useFactory: (db: Db, clock: PlatformClock, watch?: StorageWatch) => gatedFiles(db, new EntitledFiles(db, () => clock.now(), watch ?? null, boundFiles())),
  inject: [Db, PlatformClock, { token: StorageWatch, optional: true }] });

/** Rule 2: the key of a file the case side writes itself. */
export const caseFileKey = (subjectId: string, documentId: string, extension: string): string =>
  FileKey.parse(`case-files/${subjectId}/${documentId}.${extension}`.toLowerCase());

/** Rule 3: the one write. Resolves with the key and the stored bytes' sha256. */
export async function storeCaseFile(files: FilesPort, firmId: string, key: string, bytes: Uint8Array, mediaType: string): Promise<{ key: string; sha256: string }> {
  return files.put(firmId, key, bytes, mediaType);
}

/** Rule 3 for a request: a new document id, its bytes put under the case's firm first, then `write` (the row's
 *  transaction) with the key; when `write` throws, the key it put is deleted and the error goes on. */
export async function withStoredCaseFile<T>(files: FilesPort, firmId: string, subjectId: string, extension: string, bytes: Uint8Array, mediaType: string,
  write: (stored: { key: string; docId: string }) => Promise<T>): Promise<T> {
  const docId = randomUUID(), { key } = await storeCaseFile(files, firmId, caseFileKey(subjectId, docId, extension), bytes, mediaType);
  try { return await write({ key, docId }); }
  catch (e) { await files.delete(firmId, key).catch(() => undefined); throw e; }   // a failed delete leaves what the old code left
}

/** SCAN-MULTIPART (R1.66; AG-9-20, AG-9-21, SA-8-36; the tech lead's option 1, 7 Dec): a file the multipart routes store
 *  goes through PF-F3's scan like every upload. Its plat_file row (door STAFF: a staff member's upload; SCANNING, the only
 *  start the database takes) is written in the SAME transaction as the document's row, so no moment exists where the
 *  document can be read and its file has no scan record: the gate refuses it (409) until the scan says CLEAN, and 410 once
 *  QUARANTINED. Once the rows commit, the bound scanner is asked at once (ScanJob.scanOne, the scan job's own path: CLEAN;
 *  QUARANTINED with file.quarantined, the STAFF door's re-upload ask and the Owners' notice; PENDING on S3's GuardDuty, or
 *  an ERROR with its retries): with the local stand-in the answer is known before the route answers. A scan that throws or
 *  waits leaves the file SCANNING for the minute's sweep: never served. `write` runs inside the transaction, as its firm. */
export async function withScannedCaseFile<T>(db: Db, scan: Pick<ScanJob, "scanOne"> | null, files: FilesPort, firmId: string, subjectId: string, extension: string,
  bytes: Uint8Array, mediaType: string, write: (tx: Prisma.TransactionClient, stored: { key: string; docId: string }) => Promise<T>): Promise<T> {
  const firm = firmScope(firmId).firmId, sha256 = await sha256Hex(bytes);
  let fileId: string | null = null;
  const out = await withStoredCaseFile(files, firm, subjectId, extension, bytes, mediaType, (stored) => withFirm(firm, () => db.$transaction(async (tx) => {
    fileId = (await tx.platFile.create({ data: { firmId: firm, key: stored.key, door: "STAFF", sha256, sizeBytes: bytes.length, mediaType }, select: { id: true } })).id;
    return write(tx, stored);
  })));
  if (scan && fileId) await scan.scanOne(firm, fileId).catch((e: unknown) => logPort.error("scan_failed", e, { firmId: firm }));
  return out;
}

/** Rule 4: the store could not give the file's bytes for a reason other than the scan gate (a changed or damaged object). */
export class CaseFileUnreadable extends Error {
  constructor(readonly reason: unknown) { super("the stored file could not be read"); this.name = "CaseFileUnreadable"; }
}

export const CHANGED_WORDS = "This document's file changed on disk since it was uploaded; upload it again.";
export type StoredCaseFile = { firmId: string; storageKey: string | null; path: string | null; workspaceId?: string; sha256: string };

/** Rule 4 without the hash check: the stored bytes, or null when there are none (the gate's 409 and 410 are thrown). */
export async function caseFileBytes(files: FilesPort, d: StoredCaseFile): Promise<Buffer | null> {
  if (d.storageKey) {
    let f: Awaited<ReturnType<FilesPort["get"]>>;
    try { f = await files.get(d.firmId, d.storageKey); }
    catch (e) { if (e instanceof HttpException) throw e; throw new CaseFileUnreadable(e); }   // the gate's 409 and 410 as they are
    return f ? Buffer.from(f.bytes) : null;
  }
  if (!d.path) return null;
  try { return readFileSync(join(VAR(WORKSPACE_KEY), d.path)); } catch { return null; }
}

/** Rule 4: the checked bytes (404 with no file, 409 on a changed file, the gate's 409 and 410 as they are). */
export async function readCaseFile(files: FilesPort, d: StoredCaseFile): Promise<Buffer> {
  const b = await caseFileBytes(files, d).catch((e: unknown) => { if (e instanceof CaseFileUnreadable) fail(CHANGED_WORDS, HttpStatus.CONFLICT); throw e; });
  if (!b) return fail("No such document.", HttpStatus.NOT_FOUND);
  if (await sha256Hex(b) !== d.sha256) fail(CHANGED_WORDS, HttpStatus.CONFLICT);
  return b;
}
