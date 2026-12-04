# Review: CS-D1 part 1 (case documents through FilesPort), round 1

Branch `claude/youthful-ramanujan-ftjmsc`, head `ca0c26ebf4b5d14f66868d6a67d902e961da8c8a`, against `origin/main` `c2ed00c1e`.
Read: `git diff origin/main..ca0c26ebf`, brief `design/briefs/CS-D1.md` (points above Part 1, and Part 1), and the touched
code (`documents/store.ts`, `case-documents.ts`, `case-checklist.ts`, `case-document-reads.ts`, `documents/staff-door.ts`,
`documents/client-link-door.ts`, `platform/files/scan/gate.ts`, `platform/files/choose.ts`, `ports/files.ts`, the migration,
`tools/csd1-move-documents.ts`, `tests/check_csd1_files_port.ts`). Not run: the caller asked for no isolated copy (the
working tree is in use by other runs); findings below are from reading and from parsing the changed files with the
TypeScript parser. Risky PR (schema and migration, REVIEW.md §5).

Journey test (journey-test skill, reviewer role): not run. This is an API and schema change with no screen, and the
caller ruled out starting a copy. Score: n/a.

## Summary

3 Important, 3 Nit, 0 Pre-existing

## Findings

1. **Important** (test file does not parse; bug class "comment swallows code"):
   `studio/tests/check_csd5_preview_browser.ts:107`. The new `// CS-D1 part 1: FilesPort` comment was put in the middle of
   the line, so `return p && existsSync(p) ? p : null; };` is now inside the comment and the arrow function's `{` is never
   closed. The TypeScript parser reports `'}' expected` at the end of the file; the whole CS-D5 preview browser suite
   cannot run. Fix: move the comment to the end of the line (after `};`) or to its own line above.

2. **Important** (suites not updated for `path` null; bug class "NULL concatenation in a test query"):
   `studio/tests/check_csd1u_staff_door.ts:100-103` and `studio/tests/journeys/j_64.ts:131-134` still read
   `case_document.path` and look for the file under `var/…/workspaces/demo/<path>`. A rail upload now writes `storage_key`
   only (`path` null), so `... || '|' || path || ...` is NULL for the whole row: CS-D1u DW1 ("the file on disk is the
   original") and J-64 W1 ("database and the file kept") fail. Both are PF-F2 rail suites the brief's Done-when line
   requires to pass. Fix: read `firm_id || '/' || storage_key` and find the file under `front-office-files/`, as the
   seven updated suites do (for a rail upload the key is `case-documents/<person>/<upload id>`).

3. **Important** (claim not proved by the named test; bug class "test proves nothing"):
   `api/src/documents/staff-door.ts:133-134`, `api/src/documents/client-link-door.ts:58` versus
   `tests/check_csd1_files_port.ts:94-101`. The PR closes QA-819 by having the rail doors keep the rail's own key
   (`{ key: file.key }`), so the gate judges the plat_file row. The named test's QA-819 cases insert a `plat_file` row by
   hand for a multipart `case-files/` key; they prove that reads go through the gate, not that a rail upload's row points
   at the rail key. Remove `{ key: file.key }` from either door and every named test still passes, while a rail upload
   gets a second, ungated copy under `case-files/` (served while SCANNING or QUARANTINED: the exact QA-819 bug). Fix:
   add an assertion that a rail upload's `case_document.storage_key` equals its `plat_file.key` and that its read is 409
   while SCANNING (or name `tests/qa/check_qa818_case_document_scan_gate.ts`, which drives the rail, in the module row's
   `Tests:` line and show it green on this head).

4. **Nit** (comment states something the code does not do; bug class "stale claim"): `api/src/documents/store.ts:13`
   says an unreferenced key left by a failed transaction is counted by the move tool. `tools/csd1-move-documents.ts` only
   counts rows. Fix: drop "the move tool counts it" (or count unreferenced `case-files/` keys; the brief asks for it, see
   Questions).

5. **Nit** (failure reporting; bug class "one bad row aborts the run"): `tools/csd1-move-documents.ts:29`. A throw from
   `put` (`FileKeyTaken` for a retired key, a store error) leaves the loop with a stack trace and no `moved …` line, and
   the rows after it are never tried. The rerun is idempotent, so nothing is lost. Fix: catch per row, list the id under a
   `failed` count and exit 1.

6. **Nit** (migration comment; bug class "partial apply"): `prisma/migrations/20261203060000_evidence__csd1_case_document_store/migration.sql:13-17`.
   Under Prisma the script runs as one implicit transaction, which is fine. The comment says the DO block keeps it "one
   transaction also under psql -f", but the three `ALTER TABLE` lines before it commit on their own there. After a stop,
   "migrate again" then fails on `firm_id already exists`. Fix: say that only the DO block is atomic under psql, or use
   `ADD COLUMN IF NOT EXISTS`.

## Checked and fine
* Firm wall: every reader gets the row through its case (Runtime.reach, or `caseScope` in `case-document-reads.ts`) and
  reads with the row's own `firm_id`. The rail doors' `lineFor` and `target` check that the case's platform firm is the
  session's, so the rail key's firm (`file.firmId`) equals the row's `c.firmId`. DW2 covers another firm's id (404).
* No reader skips the gate: `caseFilesProvider` is `gatedFiles(db, boundFiles())`, and all three readers (both
  `bytesOf`, and `checkUnchanged`) go through `caseFileBytes`. The only remaining `path` reader is the fallback in
  `store.ts:45-46`. No other `caseDocument.create` and no SQL insert in `api/` lacks `firm_id` (two creates, both set it).
* Migration: the backfill takes subjects with exactly one distinct `firm_id`. A subject on two firms' cases and a subject
  on no case both stay NULL and are listed with the right words. The LOCK is held to the end of the implicit
  transaction. The storage_key CHECK matches `FileKey` (same segment regex, at most 300 characters, no `.` or `..`
  segment), and `caseFileKey` lower-cases and parses it. The rollback names its limit.
* Move tool idempotency: only rows with `storage_key IS NULL` are selected, and `put` of the same bytes is accepted
  (write-once). `updateMany … storageKey: null` stops a second run from setting the key twice. Missing and changed files
  give exit 1, with each id named.
* Ordering: on the multipart path the bytes are put before the row inside the callback. A failed version check or
  commit leaves only a unique, unreferenced key; the rail path does not put again.
* The `case-files/` folder departure is justified by `gate.ts` rule 2b (`isUploadKey` treats bytes with no row in a
  door folder as SCANNING).

## Questions (left-out work, P-582)
* Brief Part 1 asks that the move tool's report count unreferenced keys left by a failed transaction. It does not (see 4).
* The brief's PF-F4 size limits (25 MB documents, 10 MB images) are deliberately not adopted (the limit stays 20 MB).
  DW4's "25 MB + 1 refused" therefore proves nothing about the change. The Lead should record the deviation and its row.
* Key folder `case-files/` instead of the brief's `case-documents/` (DW2's text): this needs the Lead's acceptance, and
  part 2 should name the move into the scan (registering `plat_file` rows for `case-files/` writes and moved files).
* `checkUnchanged` on a rail document that is still SCANNING now answers 409 instead of writing a "checked unchanged" or
  "found changed" line. I think that is right, but it is not named in the PR.
* Not checked here: whether any existing suite opens a rail-uploaded document expecting 200 while it is still SCANNING
  (it now gets 409). The builder should run the PF-F2/F3 suites and `check_csd1_doors.ts` on this head.

**Verdict: Block** (REVIEW.md: Changes). Fix 1-3.

Reviewer: Changes ca0c26ebf4b5d14f66868d6a67d902e961da8c8a
