// CS-D1 part 1 (Release 1 rows R1.64, R1.66; brief design/briefs/CS-D1.md part 1; AG-9-16@32dbcf66, AG-9-17@d5ea489d,
// AG-9-20@461ebe6c, AG-9-31@070128cf): the case side's one way to store and read a case document's file, through the
// platform's FilesPort under the firm of the document's case.
// 1. The port is the app's bound store behind PF-F3's scan gate (CaseFiles, the provider below: gatedFiles(boundFiles()),
//    as platform-messages and firm export take it); no case-side file makes its own LocalFiles (contract §1 rule 4).
// 2. Keys carry no firm (the port puts each firm in its own folder). A file the case side writes itself (the multipart
//    routes kept until part 3; the move tool) goes under `case-files/<subject id>/<document id>.<ext>`. Not under the
//    rail's `case-documents/` folder: PF-F3's gate reads bytes there with no plat_file row as an upload still being
//    finished (409 for ever), and these writes have no row until part 2 registers every write for the scan. A file that
//    came through the rail's doors keeps the rail's own key (it has its plat_file row), so the gate judges it: 409 while
//    SCANNING or SCAN_PENDING, 410 once QUARANTINED (QA-819).
// 3. The bytes are put BEFORE the row is written; a failed transaction leaves the key unreferenced (write-once, harmless;
//    a later clean-up can find it: no row names it), never a half row.
// 4. A read gets the file by the row's firm and key (a row from before this part, with no key yet, falls back to its
//    path under the workspace's files until tools/csd1-move-documents.ts moved it), then checks its sha256 against the
//    row (AG-9-31): a mismatch answers 409 in today's words. No file answers 404 "No such document.".
import { HttpStatus } from "@nestjs/common";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FileKey, sha256Hex, type FilesPort } from "../../../ports/files.ts";
import { Db, fail, VAR, WORKSPACE_KEY } from "../core.ts";
import { boundFiles } from "../platform/files/choose.ts";
import { gatedFiles } from "../platform/files/scan/gate.ts";

/** The Nest token for the case side's FilesPort. */
export abstract class CaseFiles {}
/** The one provider (the same object in every feature that lists it, so the app adds it once). */
export const caseFilesProvider = Object.freeze({ provide: CaseFiles, useFactory: (db: Db) => gatedFiles(db, boundFiles()), inject: [Db] });

/** Rule 2: the key of a file the case side writes itself. */
export const caseFileKey = (subjectId: string, documentId: string, extension: string): string =>
  FileKey.parse(`case-files/${subjectId}/${documentId}.${extension}`.toLowerCase());

/** Rule 3: the one write. Resolves with the key and the stored bytes' sha256. */
export async function storeCaseFile(files: FilesPort, firmId: string, key: string, bytes: Uint8Array, mediaType: string): Promise<{ key: string; sha256: string }> {
  return files.put(firmId, key, bytes, mediaType);
}

export const CHANGED_WORDS = "This document's file changed on disk since it was uploaded; upload it again.";
export type StoredCaseFile = { firmId: string; storageKey: string | null; path: string | null; workspaceId?: string; sha256: string };

/** Rule 4 without the hash check: the stored bytes, or null when there are none (the gate's 409 and 410 are thrown). */
export async function caseFileBytes(files: FilesPort, d: StoredCaseFile): Promise<Buffer | null> {
  if (d.storageKey) { const f = await files.get(d.firmId, d.storageKey); return f ? Buffer.from(f.bytes) : null; }
  if (!d.path) return null;
  try { return readFileSync(join(VAR(WORKSPACE_KEY), d.path)); } catch { return null; }
}

/** Rule 4: the checked bytes (404 with no file, 409 on a changed file, the gate's 409 and 410 as they are). */
export async function readCaseFile(files: FilesPort, d: StoredCaseFile): Promise<Buffer> {
  const b = await caseFileBytes(files, d);
  if (!b) return fail("No such document.", HttpStatus.NOT_FOUND);
  if (await sha256Hex(b) !== d.sha256) fail(CHANGED_WORDS, HttpStatus.CONFLICT);
  return b;
}
