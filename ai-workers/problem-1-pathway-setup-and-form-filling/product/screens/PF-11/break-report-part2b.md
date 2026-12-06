# PF-11 part 2b: break report (client money's sections in the firm's full data download)

Branch `claude/zealous-wright-7hb9do`, head b53ec6cf. During the run the branch moved to 9b45833e, which changes only the platform README words (finding m1). Scratch databases only (`xr_studio_pf11b_break_<pid>` on 127.0.0.1:54329, created and dropped the way `tests/check_pf11_firm_export.ts` does). Never :4400, never the demo database, live AI off. The probe ran in a scratch folder and used the production wiring: PgFirmExport with the platform, front-office and client-money exporters, and FirmExports with **`gatedFiles(db, fakeFiles())`**, as in `features/platform-firm-export.ts`. The existing check passes 81/81 here (`tsx --tsconfig api/tsconfig.json tests/check_pf11_firm_export.ts`).

## Findings

### B1 (Blocker): one payment evidence file that is still being scanned or was quarantined makes the firm's whole download fail, every time
- **What I did:** firm A, a payment whose `evidence_file_key` names a file that has a `plat_file` upload record in state SCANNING (the state every new upload starts in), then the same in state QUARANTINED (EICAR). The Owner asks for the download and the build job runs.
- **Expected:** the download is still made. The file is left out and named in the README, the way part 2 handles a file missing from the store ("one lost object never blocks the firm's whole download", review Major 4). Platform, front-office and the other money sections are still in it.
- **Actual:** the export is `FAILED | the download could not be made; ask for a new one`. Logs show `firm_export_build_failed` with `FileStillChecking` (409) or `FileRemovedUnsafe` (410), thrown by `ScanGatedFiles.get` (`platform/files/scan/gate.ts:70`) inside `buildPackage` (`platform/firm-export/package.ts`, the `await p.file(f.key)` in the file loop). `buildPackage` handles a `null` result but not an exception. Asking again fails the same way: tries 2 and 3 were also FAILED. A quarantined file never becomes CLEAN, and `money_payment` is insert-only, so the firm can never download its data again. That breaks R1.22's "Owner downloads full data" for every module, not only money.
- **Why it reaches everyone:** `client-money/export/sections.ts:44-47` adds only evidence keys that *have* an upload record, so every file it adds goes through the scan gate. On the deployment's S3 store no scanner is bound (`features/platform-files.ts:40-42`: "every stored file stays SCANNING until the real adapter lands"). So on S3, any firm with one rail-uploaded evidence file can never download its data. The deposit route checks the key only against a pattern (`client-money/trust/service.ts:72`), so any staff member with `agent/payment:record` (not only an Owner) can set this off by naming a case document they just uploaded, or one that was quarantined.
- **Why the check misses it:** DW10 inserts its `plat_file` row with the default `scan_state` (SCANNING) but builds with the ungated `fakeFiles()` (`tests/check_pf11_firm_export.ts`, DW10 block: `files` is passed to `mSvc`).
- **Repro:** run DW10's setup with `files: gatedFiles(nestDb(), files)` on `mSvc`. The money build is FAILED. Set the row to QUARANTINED (`scanned_at`, `signature_name`) and build again: FAILED again.

### m1 (Minor, at b53ec6cf; fixed in 9b45833e): the platform's README line said client money is not in the download
- At b53ec6cf, `platform/firm-export/platform-sections.ts:69` still said "…and client money (invoices, payments, trust entries) are not in this download yet either". The same zip also held `client-money/*.csv`. 9b45833e (pushed during this run) changes it to "Client money … is under client-money/". The probe at 9b45833e shows the new words. Nothing is left to do but confirm it is in the PR.

### m2 (Minor): the audit line never lists client money's sections in production; DW10's audit test passes only because its port has no front office
- **What I did:** a build with all three exporters registered, as in production. Then I read the `platform.firm_export.ready` line's `detail.rowCounts`.
- **Expected:** going by the DW10 claim ("the ready line counts client money's sections"), at least `client-money/invoices:n`.
- **Actual:** `counts()` (`platform/firm-export/service.ts:178`) keeps only the first 49 sections. Platform has 15 sections and the front office fills the rest of the list, which ends at `front-office/retainer-versions:0`. No `client-money/*` entry appears. Only `total:` includes money rows. The row's `row_counts` column keeps them all, so nothing is lost. The test passes only because `mPort` registers platform and client money without the front office.

### m3 (Minor): rows are held in memory until the size cap trips; money tables are the largest
- **What I did:** 150,000 and 1,000,000 `money_payment` rows in firm A, then a direct build.
- **Actual:** 150k rows: `FAILED | too large for one download` in 3.6 s, peak RSS 821 MB. 1M rows: the same result in 27 s, peak RSS **~3.98 GB**. Every module's rows are read in full (`tableSection` `findMany` with no limit) before `buildPackage` checks the size. A few million rows would crash the API/job process before the cap refuses the build. The 25 MB cap is part 1's named contract gap. This is not a finding against 2b's scope, but money is the module that grows fastest.

## What held
- **Cross-firm:**
  - Firm A's payment naming a key that only firm B has (B's `plat_file` row and bytes): left out. Only A's payment id appears, in the README's "no upload record" sentence. B's bytes ("FIRM B CONFIDENTIAL") are not in the zip.
  - A key shaped like `<firmB-id>/uploads/x/statement.pdf`, with an A-side record but no A bytes: listed as "missing from the store", no bytes.
  - The exporter run as firm B for firm A reads nothing (DW10).
- **Formula injection:**
  - `=`, `+`, `-` and `@` at the start of `description` and `reference` are written with a leading `'`, and `=HYPERLINK(...)` is quoted and prefixed.
  - Tab, CR and LF at the start of `description` are refused by the database (`money_invoice_line_text_check`). `csvCell` would escape them anyway.
  - ` =1+1` (leading space), `＝1+1` (full-width) and `|cmd` are left as written. They are outside OWASP's list and spreadsheets show them as text.
  - Negative amounts stay numbers, by design.
- **Credentials:**
  - `pay_link_token_hash` (invoice and trust request) is dropped by the secret-name rule. `idempotency_key` (payment, refund, the only two tables that have it) is held back by MONEY_HELD.
  - The remaining identifiers are not secrets: `stripe_account_id` (acct_…), `stripe_payment_intent_id`, `stripe_refund_id`. No money table stores a Stripe secret (schema note AG-16-18).
- **Currency:**
  - Every `*_minor` column on all 19 tables names a currency column that exists, and every money table has one.
  - CAD 11111 and USD 22222 are written as they are, and their sum (33333) appears nowhere in the zip, README or audit line.
  - The README and the module's words add no amounts. The audit line's `total:` is a row count.
- **Roles and firm states:**
  - Case Officer asks: 403. Admin asks: 403. Admin downloads the Owner's export: 403.
  - Another firm's Owner downloads A's id: 404.
  - A held (PAYMENT_HOLD) Owner downloads: 200.
  - An Owner demoted after the export was made downloads with the old session and with a fresh one: 403.
  - A deactivated Owner's token: 401.
- **Audit line:** sha256, size and row counts only. No amount, reference, person or file name (DW10, and the probe's ready line).
- **Schema coverage:** every `money_` table is a section, and MONEY_LEFT_OUT is empty with the schema check guarding it. An empty table keeps its header.
