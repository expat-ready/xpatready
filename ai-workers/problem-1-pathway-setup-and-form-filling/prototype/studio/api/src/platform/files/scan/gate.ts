// PF-F3 part 2a (map row 66; R1.66; SA-8-36, SA8-D2: "Staff can open a file only after a clean scan"; AG-9-21): the scan
// gate, inside the FilesPort every module is handed (batch 5: "the gate moves inside FilesPort itself", so no door can skip
// it). ScanGatedFiles wraps the bound store (LocalFiles or S3Files, PF-F1b; the retainers' EntitledFiles too):
// 1. `get` of a file the upload rail stored (it has a plat_file row) answers its bytes only when the row is CLEAN. While it
//    is SCANNING or SCAN_PENDING the read is refused with 409 "Still being checked"; once QUARANTINED, with 410 "Removed:
//    unsafe file". Every route that reads through FilesPort answers those words (HttpException), and an internal reader
//    (an export, an attachment) stops there too: nothing is served while scanning.
// 2. A file with no plat_file row is one the platform wrote itself (a rendered PDF, a sealed copy, an export, a message's
//    own file): it never came through an upload door, so there is nothing to scan and it is served as before. Uploads that
//    do not yet come through the rail (the case side's own multipart upload, support files, identity documents, imports)
//    have no row either, so they are not gated until their rows move onto the rail (CS-D1, CS-D1b, PF-10b; Lead 19 on
//    #4583's follow-up: R1.66 reaches Works only once CS-D1 lands).
// 3. `getForScan` reads the bytes without the gate: the scan job's stand-in scanner only (ScanPort reads the file to scan
//    it). PF-F3 follow-up: `tagsForScan` reads the object's tags the same way, for the GuardDuty adapter only (never bytes).
//    `scanState` answers the row's state for the firm's key, or null for a file with no row (another firm's key reads
//    as no row: PF-12's wall).
// 2b. Break B1/B2/B5 on #4610: the rail stores the bytes before it writes the row (and keeps them for a retry when the
//    door fails with a 5xx), so a file in an upload door's folder with bytes and no row is an upload whose row is not
//    written yet: it counts as SCANNING (409), never as a file the platform wrote. Another firm's key has no bytes for
//    that firm, so it still reads as absent.
// 4. The state is read on every `get`, in the firm's own scope (withFirm: PF-12's wall), from the database; a read that
//    fails throws, so a file is never served on a guess (fail closed).
// Writes, existence, deletion and usage pass straight through: the gate judges reads only.
import { HttpException, HttpStatus } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { FileKey, type FilesPort, type StoredFile } from "../../../../../ports/files.ts";
import { FirmId } from "../../../../../ports/audit.ts";
import { withFirm } from "../../firm-scope.ts";
import { isUploadKey } from "../uploads/doors.ts";

export type ScanState = "SCANNING" | "SCAN_PENDING" | "CLEAN" | "QUARANTINED";

import { REMOVED_UNSAFE, STILL_CHECKING } from "./words.ts";
export { REMOVED_UNSAFE, STILL_CHECKING };

/** 409: the file is SCANNING or SCAN_PENDING. */
export class FileStillChecking extends HttpException {
  constructor() { super({ type: "https://expatready.local/problems/file-still-checking", status: HttpStatus.CONFLICT, ...STILL_CHECKING }, HttpStatus.CONFLICT); this.name = "FileStillChecking"; }
}
/** 410: the file is QUARANTINED. */
export class FileRemovedUnsafe extends HttpException {
  constructor() { super({ type: "https://expatready.local/problems/file-removed-unsafe", status: HttpStatus.GONE, ...REMOVED_UNSAFE }, HttpStatus.GONE); this.name = "FileRemovedUnsafe"; }
}

/** The refusal for a state, or null when the file may be read (CLEAN, or no row). */
export function refusalFor(state: ScanState | null): FileStillChecking | FileRemovedUnsafe | null {
  if (state === null || state === "CLEAN") return null;
  return state === "QUARANTINED" ? new FileRemovedUnsafe() : new FileStillChecking();
}

/** What the scan job and part 3's state words read besides FilesPort. */
export interface ScanGate {
  scanState(firmId: string, key: string): Promise<ScanState | null>;
  getForScan(firmId: string, key: string): Promise<StoredFile | null>;
}

type Reader = Pick<PrismaClient, "platFile">;

export class ScanGatedFiles implements FilesPort, ScanGate {
  constructor(private readonly db: Reader, readonly store: FilesPort) {}

  async scanState(firmId: string, key: string): Promise<ScanState | null> {
    const firm = FirmId.parse(firmId).toLowerCase(), k = FileKey.parse(key);
    const row = await withFirm(firm, () => this.db.platFile.findUnique({ where: { firmId_key: { firmId: firm, key: k } }, select: { scanState: true } }));
    if (row) return row.scanState as ScanState;
    // 2b: bytes in an upload door's folder with no row yet: an upload still being finished, so still being checked.
    return isUploadKey(k) && await this.store.exists(firm, k) ? "SCANNING" : null;
  }

  async get(firmId: string, key: string): Promise<StoredFile | null> {
    const refused = refusalFor(await this.scanState(firmId, key));
    if (refused) throw refused;
    return this.store.get(firmId, key);
  }

  getForScan(firmId: string, key: string): Promise<StoredFile | null> { return this.store.get(firmId, key); }
  /** PF-F3 follow-up (GuardDuty): whether the store keeps object tags (S3Files: yes; the local folder: no). */
  get readsTags(): boolean { return typeof (this.store as { tagsOf?: unknown }).tagsOf === "function"; }
  /** PF-F3 follow-up (GuardDuty): the object's tags without the gate (GuardDuty's scan tag), for the scan job's GuardDuty
   *  adapter only, as getForScan is for the stand-in; tags are never a file's bytes. A store without tags refuses. */
  tagsForScan(firmId: string, key: string): Promise<{ key: string; value: string }[] | null> {
    const tagsOf = (this.store as { tagsOf?: (f: string, k: string) => Promise<{ key: string; value: string }[] | null> }).tagsOf;
    if (typeof tagsOf !== "function") return Promise.reject(new Error("files: this store keeps no object tags"));
    return tagsOf.call(this.store, firmId, key);
  }
  put(firmId: string, key: string, bytes: Uint8Array, contentType: string) { return this.store.put(firmId, key, bytes, contentType); }
  exists(firmId: string, key: string) { return this.store.exists(firmId, key); }
  delete(firmId: string, key: string) { return this.store.delete(firmId, key); }
  usedBytes(firmId: string) { return this.store.usedBytes(firmId); }
  /** EntitledFiles' `known` (a key ever written), passed through when the store has one. */
  known(firmId: string, key: string): Promise<boolean> {
    const k = (this.store as { known?: (f: string, k: string) => boolean | Promise<boolean> }).known;
    return typeof k === "function" ? Promise.resolve(k.call(this.store, firmId, key)).then(Boolean) : this.store.exists(firmId, key);
  }
}

/** The one way the app hands a module a FilesPort: the bound store behind the gate (a store already gated is kept). */
export function gatedFiles(db: Reader, store: FilesPort): ScanGatedFiles {
  return store instanceof ScanGatedFiles ? store : new ScanGatedFiles(db, store);
}
