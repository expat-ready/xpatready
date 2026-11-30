# PF-26 part 2 (#3733): review round 7 (fresh reviewer, diff only)

0 Important, 2 Nit, 0 Pre-existing

**Scope.** Only `git diff 3510ec589..02884a714` (the tech lead's line allowing round 7), head `02884a7145d882813e0933f1e5d3698458dcdb5b`. The range has three commits: ffcf7602f (the schema check), 505bfa784 (round 6 I1/F1) and 02884a714 (records, skipped under REVIEW.md §2). F3 (part 3a) and F4 (part 2c) were accepted by the tech lead and are not raised again. This is a risky PR (a schema migration, REVIEW.md §5). Round 6's two Majors are both fixed (below), and neither Nit blocks.

## Re-run on 02884a714 (studio folder, local Postgres 127.0.0.1:54329)
* `tests/check_pf21d_fo_eraser.ts`: 50 passed, 0 failed. This includes the new "READY person export keeps the answer KEPT awaiting_other_eraser" and "EXPIRED person export does not hold the answer back" checks.
* `tests/check_pf3_platform_schema.ts`: 75 passed, 0 failed. The `audit_write_failed` lines in the output come from the suite's own failure case, not from a failing check.
* `tests/check_pf26_person_export.ts`: 32 passed, 0 failed.

## Round 6 Importants
* **Round 6 I1 / break F1 (an erasure reads COMPLETED while a READY export file holds the person package): fixed at the root cause.** `api/src/front-office/erase/eraser.ts:91-93` adds `platform_person_export ... state = 'READY'` to `awaiting_other_eraser`. Checked:
  * **Firm scope and walls.** The eraser test runs through `walledPool` (xr_app) inside `withFirm` (`tests/check_pf21d_fo_eraser.ts:51-55`). The table has the forced `pf12_firm` policy on `platform_session_firm()`, which reads the same `app.firm_id`, and table rights come by PF-12's default privileges (migration lines 79-82). The READY check could only pass if xr_app can read the row in the firm, so the passing check proves the row is visible. Each subquery is also filtered on `firm_id = $1`.
  * **Merged-away records.** `KEPT_SQL` runs once for each entry in `people`: the person plus the recursive `merged_into_id` chain (`eraser.ts:150-160`). So a READY export whose `person_id` is a record later merged away is counted. Both the erasure order (`platform/erasure/service.ts:58`) and the export (`platform/person-export/service.ts:88`) accept only a live record (`merged_into_id IS NULL`). An export's `records` therefore hold only that record's own lineage, so testing `person_id` is enough and `ANY(records)` is not needed.
  * **QUEUED rows.** These are not counted, which is the accepted F3 (part 3a). FAILED rows have no file (`file_key` is null outside READY/EXPIRED, migration line 38). A READY row past `expires_at` that the sweeper has not expired yet is still counted, which is the safe side.
  * **Other readers of the label.** Searching for "case or complaint" finds only the B2 assertion (updated, `check_pf21d_fo_eraser.ts:178`) and old review records. No code parses the note.
  * **`columns.ts:40`.** The reason now matches the code ("until part 2c is registered a READY export counts as KEPT").
* **Round 6 Major (the demo-copy diff named `platform_person_export` as drift): fixed. The check is narrowed, but not in a way that hides PF-3 drift today.** `tests/check_pf3_platform_schema.ts:80-85`.
  * Today the regex collects exactly three names from migrations at or after `20261126160000`: `case_review_fill_mark`, `PlatformPersonExportState` and `platform_person_export`. `platformDiff` already keeps only lines matching `/platform|webhook_receipt|module_event|Platform/`, and the names are matched with `\b…\b`. So a line about a PF-3 table (`platform_firm`, `platform_staff` …) is dropped only if it also names one of these three. The only such lines are foreign keys going from the new table to PF-3 tables, which are expected to be absent on the demo copy.
  * The empty database (line 62) still gets every migration, and its diff is unfiltered.
  * The demo copy never applied those migrations, so leaving out their own objects is the honest scope of this check. Any later migration that ALTERs a PF-3 table would still show as drift.

## Findings
1. **Nit: fragile parse, a schema-qualified CREATE disables the demo diff.** `tests/check_pf3_platform_schema.ts:83`, `/CREATE\s+(?:TABLE|TYPE)\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?/`. A later migration written by `prisma migrate dev` in the `CREATE TABLE "public"."x"` form makes the capture `public`, and `\bpublic\b` would then drop any diff line that names the schema. No migration in the repository uses that form today (grep finds none), so nothing is hidden now. Fix: allow an optional schema part, `(?:"?\w+"?\.)?"?(\w+)"?`, or refuse a capture of `public`.
2. **Nit: the merged-away case is proved by hand only (untested claim).** The break report (`break-report-round6.md:21`) says a merged-away record's READY export counts too. The code supports this (see above), but the new checks use only unmerged people (`check_pf21d_fo_eraser.ts:183-188`). Fix: one more row, a READY export on a LOSER merged into a survivor, then erase the survivor and expect KEPT with "export rows 1".

## Questions (left-out work, P-582)
Nothing new. F3 (part 3a) and F4 (part 2c) are already with the tech lead. Part 2c must also drop `platform_person_export` from `awaiting_other_eraser` when its eraser is registered. That is the same rule as review-2b1's m-R2-4 for `plat_complaint`, which is already logged.

Verdict: Approve 02884a7145d882813e0933f1e5d3698458dcdb5b
