# PF-26 part 2: review round 6 (fresh reviewer, diff only)

PR #3733, branch claude/modest-brahmagupta-imlu9w, head 3510ec5891bb0c4efe7872993b2f92a0e5bddc94.
Scope: only `8d0a1d345..3510ec589` (the approved head to now), under root REVIEW.md §6. This is a risky PR (schema and migration, §5).

**1 Important, 0 Nit, 0 Pre-existing**

## What changed and what I checked

1. **Re-stamp d3c54d829: clean.** `git diff -M --name-status d3c54d829^ d3c54d829` shows `R100 …/20261125180000_platform__pf26_person_export/migration.sql → …/20261130045100_platform__pf26_person_export/migration.sql`, so the SQL is byte-identical. Two one-line comment edits: `prisma/schema/platform.prisma:530` and `api/src/platform/MODULE.rows/PF-26.md:3`. The new stamp is later than main's newest migration, `20261127005100_shared__csw2_review_firm_id`.
2. **Merge 17fe94ef8 of origin/main 0b89f3a17: clean.** `git diff-tree --cc 17fe94ef8` is empty, so no conflict was resolved by hand. Across the PR's own files, `8d0a1d345..HEAD` changes only the three re-stamp files and `columns.ts`. The other lines in `platform.prisma` (autoRecipes, foVideoPref, msgMailboxes) all come from main. I grepped main's nine migrations between 20261125180000 and 20261130 for fo_person, platform_person_export, data-export, audit, job and permission. Only `pf20_automation_tables` (audit/job words) and `pf21d_fo_erasure_exception` match. Neither touches fo_person's columns, the export table or the `agent/data-export:request` seed. origin/main has since moved to 3782a45, which changes only `product/tools/check-guard-parts.sh`: no migration and no eraser file.
3. **3510ec589, `api/src/front-office/erase/columns.ts:40`.** ELSEWHERE is the right class. The front-office eraser cannot clear platform storage. The row itself (who asked, for whom, when, why) is the platform's record of a request, the same as `plat_data_request.person_id` (line 39). The reason text is accurate, and it says openly that the row is not counted.

Re-run at this head: check_pf21d_fo_eraser 48 passed / 0 failed; check_pf26_person_export 32 passed / 0 failed. The builder's other runs (port 23/0, fo9b merge 88/0) were not repeated.

## Findings

### I1 (Important): an erasure can read ERASED while a READY export file still holds the whole person package
* **Where:** `api/src/front-office/erase/columns.ts:40` (the new line: "not yet counted as KEPT here"), against `api/src/front-office/erase/eraser.ts`, KEPT_SQL `awaiting_other_eraser` (about lines 90-93).
* **Bug class:** false completion claim (privacy).
* **Why it is Important:** `eraser.ts` states the rule for ELSEWHERE rows above that count (Break B2): rows another module's eraser answers for "are counted until that eraser is registered, so the request never reads COMPLETED while they still hold the person's words". `case_client` and `plat_complaint` follow that rule. The new line opts `platform_person_export` out of it. The platform's eraser (part 2c) is not registered yet. So a person with a READY export gets ERASED from the front-office eraser, and the erasure request reads COMPLETED. Meanwhile `person-export/<id>.json` is a full copy of their data and the requester can still download it. That lasts up to 7 days, or with no end under a legal hold. A hold is a good reason to keep the file, but then the answer should be KEPT, not ERASED. Each part was fine on its own: the merge brought the eraser and this PR's table together, and this PR's commit makes the call. So it is a bug this change adds, not Pre-existing. It does not need a tech-lead decision first, because the house rule already gives the answer.
* **Fix (small, matches the existing pattern):** in `awaiting_other_eraser` add `+ (SELECT count(*) FROM platform_person_export WHERE firm_id = $1::uuid AND person_id = $2::uuid AND state = 'READY')`. Do not count EXPIRED: its file is gone. Do not count QUEUED: it builds from the already-anonymised record. Widen `KEPT_WORDS.awaiting_other_eraser` to e.g. "case, complaint or export rows". In `columns.ts:40`, replace "not yet counted…" with "until it is registered the front office counts READY rows as KEPT (awaiting_other_eraser)". Add one check in `tests/check_pf21d_fo_eraser.ts`, written to fail first: a person with a READY export gets KEPT naming that class, and the same person whose export is EXPIRED gets ERASED. Check that the eraser's session can read the table under its pf12_firm policy, the same way it reads `plat_complaint`.
* **Other route (acceptable instead of the fix):** the builder may resolve I1 with a one-line reason under §5, and record the gap as a question for the tech lead on #3733. If so, the tech lead's acceptance must be on the PR before Approve. As the reviewer, I do not accept "question to the tech lead" alone, because the rule in `eraser.ts` already decides it.

## Questions (left-out work, P-582)
* None beyond I1. The platform eraser (part 2c), which will delete or expire export files at erasure, is already named as later work in `columns.ts`.

Fresh reviewer: Changes 3510ec5891bb0c4efe7872993b2f92a0e5bddc94
