Title: runtime: SCAN-MULTIPART — files stored by the multipart upload routes are scanned like every upload, never served before their scan (R1.66)

**Found on main (R1.66 needs a re-walk).** On main, a file stored by the multipart routes (`POST /runtime/cases/:id/documents`, `POST /runtime/checklist-lines/:id/documents`) gets **no `plat_file` record**. The PF-F3 scan gate (`platform/files/scan/gate.ts`) serves a file with no record, so these files were **served without any virus scan**. `check_csd5_preview` DW1 shows such a file as `NOT_SCANNED` and served. R1.66's earlier walk took the tus upload rail, which is scanned, so it never saw this route. The tech lead asked to be told at once (Lead 45).

**What and why.** Lead 45's row SCAN-MULTIPART, built as option 1, the one I recommended and Lead 46 approved (7 Dec): files from these routes go through the same scan as every other upload. They are queued for scanning, never served until clean, quarantined if infected, and never left at "Not scanned yet". No migration, live AI off.

**What it does.**
* `api/src/documents/store.ts` `withScannedCaseFile`: stores the bytes, as `withStoredCaseFile` does. In the same transaction as the document row it writes the file's `plat_file` record (door STAFF, SCANNING, its sha256, size and media type). After the commit it runs `ScanJob.scanOne`.
  * With the local stand-in scanner the file is CLEAN, or QUARANTINED with the `file.quarantined` event, the STAFF door's re-upload ask and the Owners' notice, before the route answers.
  * On S3 (GuardDuty) it stays SCAN_PENDING/SCANNING until the sweep finishes it. The gate answers 409 meanwhile.
  * If the scan call itself throws, it is logged (`scan_failed`). The record stays SCANNING, so the file is still never served, and the sweep picks it up.
* `api/src/case-documents.ts` and `api/src/case-checklist.ts`: the two multipart upload routes call `withScannedCaseFile`. They take `ScanJob` as optional (`@Optional()`), as other readers of the platform providers do.
* `api/src/MODULE.cases.rows/SCAN-MULTIPART.md`: the cases card's row (tests, tables).
* Not changed: the preview link's `scan` label. Today it says `NOT_SCANNED` for every case file. FILE-PROBLEMS (#5577) makes it read this record, so after both merge, these files read "Checked: clean".

**Done when** (Lead 45): a check uploads through the multipart route, on a copy with the stand-in scanner, and sees:
* the file served after it is clean;
* the file refused and quarantined when it is infected;
* nothing ever served before the scan.

That check is `tests/check_scan_multipart.ts` (copy started with `PLATFORM_IDENTITY=local`), 14 lines:
* SM1, case route: a clean PDF has its STAFF record, CLEAN when the route answers. Bytes 200, preview link 200.
* SM2, checklist-line route: the same.
* SM3: with the record set back to SCANNING, the bytes answer 409 and so does the preview link, both with `file-still-checking`. No stored document lacks a record.
* SM4: an EICAR PDF is stored (201) and QUARANTINED, with exactly one `file.quarantined` event. Bytes and preview link answer 410 with `file-removed-unsafe`.

Mutation: withScannedCaseFile's `scan.scanOne` call removed -> check_scan_multipart fails 8 of 14 (SM1/SM2 stay SCANNING and answer 409, SM4 is not quarantined and has 0 events); the file is still never served, because its record holds it at 409

**Checks and results** (isolated copies, never :4400; live AI off; US$0):
* `check_scan_multipart` on a fresh copy (`isolated.sh scanmp 4473 start PLATFORM_IDENTITY=local`): **14/14**.
* The same with the scan call removed (copy `scanmpm 4474`): **6/14**, the 8 FAILs listed above.
* `typecheck.mjs`: PASS (15 known, 0 new). eslint on the new check: clean.
* Suites that use the multipart routes, run with `run-suites.sh --only`: RESULTS_PENDING
