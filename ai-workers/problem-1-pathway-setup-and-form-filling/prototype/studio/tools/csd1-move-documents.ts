// CS-D1 part 1 (Release 1 row R1.64; brief design/briefs/CS-D1.md part 1, "the move tool"): moves each case document
// stored before this part (a `path` under var/workspaces/<ws>/, no `storage_key`) into FilesPort under its firm, once.
//   * For each row with storage_key null: read its file under ITS OWN workspace's folder (var/workspaces/<the row's
//     workspace key>/<path>; a database may hold more than one workspace, PR #4741 review: never another workspace's
//     file under the same path), check its sha256 against the row (AG-9-31), put it under
//     `case-files/<subject id>/<document id>.<ext>` (documents/store.ts) and set storage_key. `path` stays (a later
//     migration drops it once this reports zero left).
//   * Idempotent: a moved row is skipped and counted as already moved; a put of a key already holding the same bytes is
//     accepted by the port (write-once), so a run stopped half way is simply run again.
//   * Prints `moved n, already n, missing n, changed n, failed n` and exits 1 when a file is missing or changed or its put
//     failed, naming each id; a failed row never stops the others.
// Run: npx tsx tools/csd1-move-documents.ts (the app's database and PLATFORM_FILES store). Test: tests/check_csd1_files_port.ts DW5.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sha256Hex, type FilesPort } from "../ports/files.ts";
import { Db, VAR } from "../api/src/core.ts";
import { caseFileKey, storeCaseFile } from "../api/src/documents/store.ts";
import { boundFiles } from "../api/src/platform/files/choose.ts";

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
export type MoveReport = { moved: number; already: number; missing: string[]; changed: string[]; failed: string[] };

/** The folder of a workspace's files, by the workspace's id (rows keep workspace_id; the folder is named by its key). */
export async function workspaceRoots(db: Db): Promise<(workspaceId: string) => string | null> {
  const keys = new Map((await db.workspace.findMany({ select: { id: true, key: true } })).map((w) => [w.id, w.key]));
  return (id) => { const k = keys.get(id); return k ? VAR(k) : null; };
}

export async function moveDocuments(db: Db, files: FilesPort, rootOf?: (workspaceId: string) => string | null): Promise<MoveReport> {
  const r: MoveReport = { moved: 0, already: 0, missing: [], changed: [], failed: [] };
  const root = rootOf ?? await workspaceRoots(db);
  r.already = await db.caseDocument.count({ where: { storageKey: { not: null } } });
  const rows = await db.caseDocument.findMany({ where: { storageKey: null }, orderBy: { id: "asc" }, select: { id: true, workspaceId: true, firmId: true, subjectId: true, mediaType: true, sha256: true, path: true } });
  for (const d of rows) {
    let bytes: Buffer;
    const dir = root(d.workspaceId);
    try { if (!dir || !d.path) throw new Error("no folder"); bytes = readFileSync(join(dir, d.path)); } catch { r.missing.push(d.id); continue; }
    if (await sha256Hex(bytes) !== d.sha256) { r.changed.push(d.id); continue; }
    try {   // one row's failure (a key already holding other bytes, the store down) is reported, never stops the rest
      const { key } = await storeCaseFile(files, d.firmId, caseFileKey(d.subjectId, d.id, EXT[d.mediaType] ?? "bin"), bytes, d.mediaType);
      const n = await db.caseDocument.updateMany({ where: { id: d.id, storageKey: null }, data: { storageKey: key } });
      if (n.count === 1) r.moved++; else r.already++;   // another run set it meanwhile
    } catch (e) { r.failed.push(`${d.id} (${e instanceof Error ? e.name : "error"})`); }
  }
  return r;
}

export const reportLine = (r: MoveReport) => `moved ${r.moved}, already ${r.already}, missing ${r.missing.length}, changed ${r.changed.length}, failed ${r.failed.length}`
  + (r.failed.length ? `; failed: ${r.failed.join(", ")}` : "") + (r.missing.length ? `; missing: ${r.missing.join(", ")}` : "") + (r.changed.length ? `; changed: ${r.changed.join(", ")}` : "");

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const db = new Db();
  try {
    const r = await moveDocuments(db, boundFiles());
    console.log(reportLine(r));
    process.exitCode = r.missing.length || r.changed.length || r.failed.length ? 1 : 0;
  } finally { await db.$disconnect(); }
}
