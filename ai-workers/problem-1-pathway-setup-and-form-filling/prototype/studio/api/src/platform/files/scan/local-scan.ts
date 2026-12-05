// PF-F3 part 1 (R1.66): the reference app's stand-in scanner, bound while the store is the local folder (never on S3, the
// deployment, where the real adapter, AWS GuardDuty Malware Protection for S3 (P-624, outside check B195), is a later
// part). It is NOT a virus scanner: it finds only the EICAR test file, so the scan job's states, the quarantine and (part 2)
// the gate can be walked in the reference app on Sample files. It answers with the fake's own rule (ports/scan.ts
// eicarVerdict), reading through the scan gate's getForScan (PF-F3 part 2a: the gate refuses a plain read of a file still
// being checked, which is every file this scans), so it runs ScanPort's contract like the fake.
// Lead 19's ruling on #4583 (2): local app only, never on S3 or a deployment; what it marks CLEAN is labelled "not scanned"
// (STAND_IN below; the API's words are part 2b).
import type { StoredFile } from "../../../../../ports/files.ts";
import { eicarVerdict, type ScanPort, type ScanVerdict } from "../../../../../ports/scan.ts";

/** What the reference app's scanner is: a stand-in, so a file it passes has NOT been virus-scanned. */
export const STAND_IN = "stand-in" as const;

export class EicarOnlyScan implements ScanPort {
  readonly kind = STAND_IN;
  constructor(private readonly files: { getForScan(firmId: string, key: string): Promise<StoredFile | null> }) {}
  scan(firmId: string, key: string): Promise<ScanVerdict> {
    return eicarVerdict(async (f, k) => (await this.files.getForScan(f, k))?.bytes ?? null, firmId, key);
  }
}
