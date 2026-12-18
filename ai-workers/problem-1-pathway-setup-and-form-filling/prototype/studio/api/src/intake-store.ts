// NIGHTLY-RED-1218 (nightly 18 Dec 2026, run 50185395768 part 7, check_screen01_api "source-trust race"): every upload
// of one file stores it at one path (its checksum and name), and the reader runs as a separate process. writeFileSync
// truncates the file and then writes it, so a second upload of the same file at the same moment could empty the file
// under a reader that was just opening it: that upload was held as "we could not read the form code and edition (not a
// PDF …)" and every later upload answered "Already waiting" on that wrong record. The bytes are written to a file of this
// request's own and renamed onto the path: a rename replaces the path in one step, so a reader opens either the earlier
// whole file or this whole file (same checksum, same bytes), never a half-written one.
import { randomUUID } from "node:crypto";
import { renameSync, rmSync, writeFileSync } from "node:fs";

/** Write `bytes` at `path` whole, as one step for any reader of `path`. */
export function storeWhole(path: string, bytes: Uint8Array): void {
  const part = `${path}.${randomUUID()}.part`;
  try { writeFileSync(part, bytes); renameSync(part, path); }
  catch (e) { rmSync(part, { force: true }); throw e; }
}
