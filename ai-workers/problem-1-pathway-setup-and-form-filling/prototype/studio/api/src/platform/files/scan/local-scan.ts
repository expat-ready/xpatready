// PF-F3 part 1 (R1.66): the reference app's stand-in scanner, bound while the store is the local folder (never on S3, the
// deployment, where the real adapter, AWS GuardDuty Malware Protection for S3 (P-624, outside check B195), is a later
// part). It is NOT a virus scanner: it finds only the EICAR test file, so the scan job's states, the quarantine and (part 2)
// the gate can be walked in the reference app on Sample files. It answers with the fake's own rule (ports/scan.ts
// eicarVerdict), reading through the app's FilesPort, so it runs ScanPort's contract like the fake.
import type { FilesPort } from "../../../../../ports/files.ts";
import { eicarVerdict, type ScanPort, type ScanVerdict } from "../../../../../ports/scan.ts";

export class EicarOnlyScan implements ScanPort {
  constructor(private readonly files: Pick<FilesPort, "get">) {}
  scan(firmId: string, key: string): Promise<ScanVerdict> {
    return eicarVerdict(async (f, k) => (await this.files.get(f, k))?.bytes ?? null, firmId, key);
  }
}
