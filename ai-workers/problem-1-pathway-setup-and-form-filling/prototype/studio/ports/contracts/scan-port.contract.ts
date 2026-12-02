// PF-F3 part 1 (PF-0c, P-606 (8)): ScanPort's contract (ports/scan.ts). Run by fakeScan and by the reference app's stand-in,
// EicarOnlyScan (api/src/platform/files/scan/local-scan.ts); the real adapter (AWS GuardDuty Malware Protection for S3,
// a later part) runs it too. The port file's sentences: CLEAN only for a file read whole with nothing found; INFECTED with
// the scanner's name for the EICAR test file; ERROR, never CLEAN, for a file absent or another firm's; a malformed firm id
// or key is refused before any read; a failed scan answers ERROR and never throws.
// The harness stores a file where the adapter reads it (a FilesPort for the fake and the stand-in, a bucket for S3's).
import { defineContract, expect, expectRefused } from "./contract.ts";
import { EICAR, type ScanPort } from "../scan.ts";

export type ScanHarness = { scan: ScanPort; put(firmId: string, key: string, bytes: Uint8Array): Promise<void> };

const A = "0b6f6d1e-6d1a-4c55-9a59-6a4f3c2d1e01", B = "0b6f6d1e-6d1a-4c55-9a59-6a4f3c2d1e02";
let n = 0;
const fresh = () => `pff3-contract/${Date.now().toString(36)}-${++n}.pdf`;
const enc = (s: string) => new TextEncoder().encode(s);

export const scanPortContract = defineContract("ScanPort", (make: () => ScanHarness) => [
  {
    name: "a clean stored file is CLEAN",
    async run() {
      const h = make(), key = fresh();
      await h.put(A, key, enc("%PDF-1.4\nan ordinary letter\n%%EOF\n"));
      const r = await h.scan.scan(A, key);
      expect(r.verdict === "CLEAN", "CLEAN", r);
    },
  },
  {
    name: "the EICAR test file is INFECTED, with a name",
    async run() {
      const h = make(), key = fresh();
      await h.put(A, key, enc(EICAR));
      const r = await h.scan.scan(A, key);
      expect(r.verdict === "INFECTED" && typeof r.name === "string" && r.name.length > 0, "INFECTED with a name", r);
    },
  },
  {
    name: "an absent file, or another firm's, is ERROR (never CLEAN), and no scan throws",
    async run() {
      const h = make(), key = fresh();
      await h.put(A, key, enc("%PDF-1.4\nfirm A's\n%%EOF\n"));
      const absent = await h.scan.scan(A, fresh()), other = await h.scan.scan(B, key);
      expect(absent.verdict === "ERROR", "absent: ERROR", absent);
      expect(other.verdict === "ERROR", "another firm's: ERROR", other);
    },
  },
  {
    name: "a malformed firm id or key is refused",
    async run() {
      const h = make();
      await expectRefused(() => h.scan.scan("not-a-firm", fresh()), "a malformed firm id");
      await expectRefused(() => h.scan.scan(A, "../escape"), "a key with ..");
      await expectRefused(() => h.scan.scan(A, "Upper/Case.pdf"), "a key that is not lower-case path segments");
    },
  },
]);
