# Review: claude/magical-heisenberg-mw0hmo (PF-11x, the case side's exporter for PF-11's firm full data download)

Round 1, full review of head 7db9932c8509a46862ca0141d023af6583675604 (diff `origin/main...7db9932c8`: 6 files, all part of this row).
Read with root `REVIEW.md` and `product/rules/review-judgement-rules.md`. Not a risky PR under REVIEW.md §5: no money, permissions or sign-in, schema, migration or CI change.

**1 Important, 2 Nit, 1 Pre-existing**

## Evidence run
* `npx --prefix prototype/studio tsx --tsconfig prototype/studio/api/tsconfig.json prototype/studio/tests/check_pf11x_case_firm_export.ts` (Postgres 127.0.0.1:54329, scratch database): **16 passed, 0 failed**, exit 0.
* Read: `case-export/firm-sections.ts`, `features/case-firm-export.ts`, the test, both row files. Compared with `front-office/export/sections.ts`, `features/front-office-firm-export.ts` and `features/platform-firm-export.ts`. Also read `platform/firm-export/platform-sections.ts` (`tableSection`), `registry.ts`, `package.ts`, `service.ts:138` (how files are fetched), `ports/firm-export.ts` (`checkModuleExport`), `ports/audit.ts:38` (`SECRET_FIELD`), and every model in the six area files plus `review`, `links`, `case-at-risk`, `case-search` and `platform-files.prisma`.
* Journey test (`.claude/skills/journey-test`): **not run, no score.** The row is API only (the caller said to skip the screen walk). The export screen is #5221, and its journey score belongs to that check.

## What holds
* **Walls (P-607, firm walls).** Every table read goes through `tableSection` with `where: { firmId }` (`platform-sections.ts:50`). The file list reads `case_document` and `plat_file` with `firmId` (`firm-sections.ts:69-70`). The exporter runs inside `withFirm` in a READ ONLY, REPEATABLE READ transaction (`registry.ts:12-15`), and `checkModuleExport` refuses any `firm_id` cell from another firm (`ports/firm-export.ts:74`). The bytes come from `files.get(firmId, key)` behind the scan gate (`service.ts:138`, `platform-firm-export.ts`), so a firm B object can never be served under firm A's key, even if the exporter listed one.
* **Done when, pass and fail.** Firm A's zip lists its cases, forms and documents (test lines 95-98). A firm B case planted in the copy appears nowhere in firm A's zip, file names and contents included (line 99). The opposite direction holds too (line 100). The "bare" run with no `withFirm` (lines 108-110) proves the exporter's own reads name the firm, which means the result does not depend on row-level security that the case tables may not have yet. That is the right strength for P-607.
* **Files.** Only a case document whose `plat_file` in the same firm is CLEAN is attached. A quarantined one is listed only. A firm B CLEAN `plat_file` under firm A's key is never attached (lines 101-102, 110). Names are `document-<uuid>-<name>`, unique even after the cut to 150 characters (`firm-sections.ts:63`), so `checkModuleExport`'s case-blind name check cannot fail. The sha256 is the stored file's (`plat_file`).
* **Held back.** I checked every column of the exported models. None is a credential or token. `path` (a server disk location) is held back from `form_instance`, `validated_copy`, `case_document`, `signed_scan` and `fee_receipt_file`, and the test proves no `/srv/disk/` text reaches the zip (line 103). `storage_key` and `idempotency_key` are exported, as the front office exports its `fileKey` columns. That is fine.
* **Registration.** It has the same shape as the front office's: one factory provider injecting `PgFirmExport`, with no edit to the platform's files. A second registration is refused (lines 84-86).
* **Left-out list.** `FirmCaseCounter` and `PackWorkPin` are plumbing. `AnswerSnapshot` has a stated reason. The coverage check (lines 112-116) fails if a new table with a `firmId` column is added to the six area files without being exported or listed.
* **House rules.** No personal names. Values are labelled Sample. The legal reading carries "Unconfirmed: no counsel" (`firm-sections.ts:18`).

## Findings

**1. Important: the firm's evidence work drops silently out of the "full data download", and the coverage check cannot see it (bug class: silent omission, coverage check blind spot).** `firm-sections.ts:47-50`, `:72` (the README words), and `tests/check_pf11x_case_firm_export.ts:113`.
Four case tables in `evidence.prisma`, one of the six area files this PR claims, belong to a firm's cases but have no `firm_id` column:
* `checklist_line`: each person's required documents, their state, and the officer's "Not applicable" or "Waived" reasons and provider choices;
* `document_review`: each read of a stored document and its "Confirm & use";
* `read_value`: the values a read proposed, and corrections;
* `answer_check`: conflicts between a typed answer and a document, each resolved with a reason.

They reach the firm only through `case_id` (`runtime_case.firm_id`). The coverage regex keeps only models with a `firmId` line (`:113`), so they pass the "a new table cannot slip by" check unseen. They are not in `CASE_LEFT_OUT`, and the README words (`:72`) name review rounds, portal links and at-risk flags as not yet included, but not these. A firm that takes its download to leave loses its checklist decisions and document checks, and nothing in the zip tells it so. That breaks PF-11's full-download promise (SA-2-33) and the PR's own "every case-side firm table exported or left out" claim.
*Fix (either one):*
* (a) Export them. Add four sections read with `where: { case: { firmId } }`. This needs a small custom read, or a `where` option on `TableSpec`. Then plant a firm B `checklist_line` and prove it is absent from A's zip.
* (b) At minimum, name them in the README words and a left-out list with the reason "not in this download yet", and open an X-row.

Whichever you choose, widen the coverage check so that a model in the area files with a `caseId` (or `case` relation) and no `firmId` is also counted. A future case table without `firm_id` should then fail the check, not pass it.

**2. Nit: the planted firm B case covers only some of the 35 sections (bug class: thin fixture).** `tests/check_pf11x_case_firm_export.ts:57-74`.
Firm B gets rows in about 12 tables. `case_task`, `case_decision`, `party_profile`, `sign_step`, `signed_scan`, `fee_receipt_file`, `filing_record` and the others have no firm B row, so a per-table slip there could only be caught by the generic bare-run check (line 109), which passes trivially on an empty table. The uniform `tableSection` path makes such a slip unlikely, so this is a Nit. If you touch the fixture for finding 1, seeding firm B rows in the document tables (`signed_scan`, `fee_receipt_file`) would close most of the gap.

**3. Nit: the left-out reason for `AnswerSnapshot` overstates what answers.csv gives back.** `firm-sections.ts:58`.
`form_instance.snapshot_id` points at the frozen facts each form was filled from. Rebuilding them from the answer history needs the filling time and the history rules, so "the answers and their history are in answers.csv" reads as an equivalent when it is not. Suggest: "a frozen copy … (rebuildable from answers.csv by date; not in this download yet)", or export it.

**4. Pre-existing: `SECRET_FIELD`'s `hash` word holds back plain content hashes (bug class: over-broad secret filter).** `ports/audit.ts:38`, applied at `platform-sections.ts:43`.
`validated_copy.facts_hash` (a sha256 of the facts, not a secret) is dropped from validated-copies.csv, while this README says only `path` is held back. The same applies to any `*_hash` integrity column in other modules. Log it for a later PF-11 row (for example, exempt `*_sha256` and `facts_hash`, or check the column's meaning, not just its name). Not this PR's to fix.

## Questions (left-out work, REVIEW.md §1, P-582)
* If finding 1 is fixed by (b): an X-row for exporting `checklist_line`, `document_review`, `read_value` and `answer_check` (joined through the case's firm).
* `case_party_index` (case-search.prisma, firm-scoped) is neither exported nor named. It looks like a derived search index (plumbing), so naming it in a left-out note would do. The Lead decides whether that needs a row.
* The PR body already raises the platform README sentence ("client files are not in the download yet") held by #5220. Agreed it is out of scope here.

Reviewer: Changes 7db9932c8509a46862ca0141d023af6583675604

## Round 2 (diff only: `git diff 7db9932c8..423f939e8 -- prototype`)

**0 Important, 0 Nit, 0 Pre-existing**

Evidence: at 423f939e8, `tests/check_pf11x_case_firm_export.ts` ran against postgres :54329: **18 passed, 0 failed**. That includes the new r1 I1 check, the break r1 minor check and the widened coverage check. No screen in this diff, so no journey score.

**Round 1 finding 1 (Important): fixed (root cause).**
* `firm-sections.ts:53-55` adds `checklist`, `document-reads`, `document-read-values` and `answer-checks` as sections. `VIA_CASE` (`:58`) sends these four through `throughCase` (`:72-75`).
* **Is the proxy correct and safe?** `tableSection` (`platform-sections.ts:40-52`) makes one call on the delegate: `findMany({ where, orderBy })`. It makes no other call. The proxy keeps `orderBy` and replaces only `where`, with `{ case: { firmId } }`.
* All four models (`evidence.prisma`) name their relation to `Case` `case`, so the relation filter holds for each. A row whose case has a null `firm_id`, or another firm's case, is not matched.
* If `tableSection` ever calls a delegate method other than `findMany`, the proxy returns no such method. The export then fails with an error (fails closed); it does not drop rows silently.
* **Fixture:** every `caseOf` now plants all four tables carrying its marker, including firm B's `PlantedB` case (`check_…:72-76`). This also closes most of round 1 Nit 2.
* **Wall checks:** "no entry holds PlantedB" passes on the zip and on the run with no firm scope. That run also requires exactly 5 rows (firm A's 5 cases) in each case-linked section, since those sections have no `firm_id` column for `checkModuleExport` to test.
* **Coverage:** `check_…:123` now counts models with `firmId` or `caseId` in the eight area files (`case-at-risk` and `case-search` added). `missed` is empty, so a future case table with no firm column fails the check. `CaseAtRisk` (in `cases`) and `AnswerSnapshot` (in `forms`) are exported.
* **Left out:** `CasePartyIndex` is left out with the reason "derived search index". It is firm-scoped and built from rows that are exported, so that reason is sound. This answers round 1's question on it.
* **README words:** they no longer claim at-risk flags are missing (they are now exported). They still name review rounds and findings, and portal links, as not yet included.

**Round 1 finding 3 (Nit): resolved.** `AnswerSnapshot` is now exported (`form-inputs`), so the left-out reason that overstated answers.csv is gone.

**Break r1 minor (file names keep their extension): fixed.**
* `fileName` (`firm-sections.ts:79-83`) takes the name's extension, or the storage key's when the name has none. It strips leading `._-`, cuts the stem at 140 characters, then adds the extension (at most 10 letters or digits).
* Results: an empty name gives `document-<uuid>.pdf`. `паспорт.pdf` gives `document-<uuid>.pdf`, since its underscores are stripped as leading characters. The test accepts both shapes, and documents.csv keeps the real name.
* The id keeps names unique, and the extension pattern allows only letters and digits, so no path characters can come back in.

Nothing raised outside the diff.

Reviewer: Approve 423f939e83081d7393bb4af2339e6bc9a423a145
