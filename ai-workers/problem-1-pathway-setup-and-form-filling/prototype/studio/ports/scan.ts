// PF-F3 part 1 (map row 66; R1.66; SA-8-36, SA8-D2: "Staff can open a file only after a clean scan"): ScanPort, the one way
// the platform asks whether a stored file is safe. The scan job (api/src/platform/files/scan/scan-job.ts) asks it for every
// plat_file in SCANNING and moves the file to CLEAN, QUARANTINED or SCAN_PENDING; nothing else calls it. An adapter reads
// the file itself by its firm and key (AWS GuardDuty's Malware Protection for S3 scans the object where it lies, P-624),
// so the bytes never pass through the caller. A file it cannot read, or a scanner that does not answer, is ERROR: never
// CLEAN by default (AG-9-21).
// The fake is here, in the port's own file (tools/check-port-contracts.mjs finds a port's fake only there): every file is
// clean except one holding the EICAR test string, the anti-virus industry's harmless test file (eicar.org), which is
// infected. The string is built from two halves, so no scanner on a developer's machine flags this source file.
// This folder imports only zod and its own files.
import { z } from "zod";
import { FirmId } from "./audit.ts";
import { FileKey } from "./files.ts";

/** What a scan found. `name` is the scanner's name for what it found (kept as plat_file.signature_name); `reason` is an
 *  id-shaped word for the log (never a file's content).
 *  PF-F3 follow-up (GuardDuty, Lead 23's ruling 5 Dec): PENDING is a scanner that scans by itself (GuardDuty scans each
 *  object as it lands) and has not finished this file yet: still scanning, not an error, never served. An ERROR with
 *  `final: true` is an answer the scanner will not change by being asked again (GuardDuty skipped the file, could not read
 *  it, or failed it): the file is held and an alert raised at once, with no retries. */
export type ScanVerdict = { verdict: "CLEAN" } | { verdict: "INFECTED"; name: string } | { verdict: "PENDING" } | { verdict: "ERROR"; reason: string; final?: boolean };

/** A signature name as kept: letters, digits and . _ : / ( ) - and spaces, 1 to 200 characters. */
export const SignatureName = z.string().regex(/^[A-Za-z0-9 ._:/()-]{1,200}$/, "a scanner's signature name");

export interface ScanPort {
  /** Scans the firm's stored file `key`. CLEAN only when the scanner read every byte and found nothing; INFECTED with the
   *  scanner's name; ERROR for anything else (the file absent or another firm's, the scanner down or slow). Never throws
   *  for a scan that failed: it answers ERROR. PENDING only from a scanner that scans by itself (never CLEAN while it waits). A malformed firm id or key is refused (a ZodError), before any read. */
  scan(firmId: string, key: string): Promise<ScanVerdict>;
}

/** The EICAR test string (eicar.org, "Anti-Malware Testfile"), built from two halves. */
export const EICAR = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-", "STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"].join("");
/** The name the fake and the reference app's stand-in give it (GuardDuty and ClamAV each have their own). */
export const EICAR_NAME = "EICAR-Test-File";

const EICAR_BYTES = new TextEncoder().encode(EICAR);
/** Whether `bytes` holds the EICAR string anywhere (a stricter scanner wants it at the start; holding it anywhere is
 *  enough for a test file, and a file that holds it is never served). */
export function holdsEicar(bytes: Uint8Array): boolean {
  outer: for (let i = 0; i + EICAR_BYTES.length <= bytes.length; i++) {
    for (let j = 0; j < EICAR_BYTES.length; j++) if (bytes[i + j] !== EICAR_BYTES[j]) continue outer;
    return true;
  }
  return false;
}

/** The one rule the fake and the stand-in share: read the firm's file (null: absent or another firm's), then EICAR or
 *  clean. A read that throws, or no file, is ERROR. */
export async function eicarVerdict(read: (firmId: string, key: string) => Promise<Uint8Array | null>, firmId: string, key: string): Promise<ScanVerdict> {
  const firm = FirmId.parse(firmId), k = FileKey.parse(key);
  let bytes: Uint8Array | null;
  try { bytes = await read(firm, k); } catch { return { verdict: "ERROR", reason: "read_failed" }; }
  if (!bytes) return { verdict: "ERROR", reason: "not_found" };
  return holdsEicar(bytes) ? { verdict: "INFECTED", name: EICAR_NAME } : { verdict: "CLEAN" };
}

/** The fake: reads through `read` (a FilesPort's get, or a map), EICAR is infected, everything else clean. `failNext(n)`
 *  makes the next n scans answer ERROR (the scanner down), and `calls` counts every scan asked. */
export function fakeScan(read: (firmId: string, key: string) => Promise<Uint8Array | null>): ScanPort & { failNext(n: number): void; readonly calls: number } {
  let failing = 0, calls = 0;
  return {
    async scan(firmId, key) {
      FirmId.parse(firmId); FileKey.parse(key);
      calls++;
      if (failing > 0) { failing--; return { verdict: "ERROR", reason: "scanner_down" }; }
      return eicarVerdict(read, firmId, key);
    },
    failNext(n) { failing = Math.max(0, Math.floor(n)); },
    get calls() { return calls; },
  };
}
