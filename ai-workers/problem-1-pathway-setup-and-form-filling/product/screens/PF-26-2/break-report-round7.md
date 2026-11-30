# PF-26 part 2 (one person's data export) — break report, round 7 (diff only)

PR #3733, head 02884a7145d882813e0933f1e5d3698458dcdb5b, scope `git diff 3510ec589..02884a714` only:
(a) 505bfa784, the front office's eraser (`api/src/front-office/erase/eraser.ts:91-93`) counts READY
`platform_person_export` rows under `awaiting_other_eraser`; (b) ffcf7602f, `tests/check_pf3_platform_schema.ts:80-85`
leaves the tables and types of migrations >= CS-W1 part 2 out of the demo-copy diff.
Accepted and not raised again: F3 (an erasure that runs while an export is still being built, part 3a) and F4 (the reason survives erasure, part 2c).

Method: the local Postgres was down, so I started it with pg_ctl (start.sh's PGDATA). I ran the two suites at the head
commit, then ran scratch copies of them with extra probes. The copies used DB names `xr_breaker_r7_*`; I deleted them and
their databases are dropped. Port :4400 was not touched. No commit, no push, no GitHub comment.

## Suites at head
| Suite | Result |
|---|---|
| tests/check_pf3_platform_schema.ts | 75 passed, 0 failed |
| tests/check_pf21d_fo_eraser.ts | 50 passed, 0 failed (it runs as xr_app behind PF-12's walls, the walled pool) |

## Findings

**N1 — Minor. After a merge is undone, the survivor's READY export still holds the split-off record's data, yet erasing that record ends COMPLETED.**
- What I did: merged L into S. Inserted a READY export of S with `records = [S, L]`; the build reads FO-9b's
  merged-record lineage, so the file holds L's old words. Undid the merge the way merge/service.ts:318 does it
  (`merged_into_id = NULL`). Logged and approved a deletion request for L and ran the daily job (`Erasure.run()`).
- Expected: KEPT (`awaiting_other_eraser`) and the request HELD, because a downloadable file still holds L's data.
- Actual: `front-office: ERASED — Cleared: person 1, leads 1, …`, and plat_data_request is **COMPLETED** while the export
  stays `READY` with L's id in `records`.
- Where: eraser.ts:93 counts only `person_id = $2`. It never looks at `records`, the column that says whose data the file holds.
- Why Minor: it needs an export taken during the merge, an Undo, and the split-off record's erasure, all within the 7 days
  the export stays ready. It is still a false COMPLETED, the very thing this commit exists to prevent (SA-11-28). Counting
  `(person_id = $2::uuid OR $2::uuid = ANY(records))` would close it. The tech lead may grade it higher.

**N2 — Minor. An export marked EXPIRED is not proof that its file is gone, but the new comment treats it as proof.**
- What I did: read `PersonExports.expire()` (service.ts, the "READY past its 7 days, no hold" branch). The row becomes
  EXPIRED and commits; the file is deleted after the commit. A failed delete is retried by pg-boss: 3 retries with back-off,
  then the dead-letter list (pgboss-jobs.ts:10-11).
- Expected: the eraser holds the answer back while a file still exists.
- Actual: if the delete keeps failing (the file store is down for longer than the retries), the row stays EXPIRED with its
  file still stored, the eraser counts 0, and an erasure answers ERASED / COMPLETED. The comment at eraser.ts:90
  ("an EXPIRED one's is gone") and the suite's pass case (check_pf21d_fo_eraser.ts:188) both assume the delete worked.
- Severity Minor: it needs a run of failed deletes that ends on the dead-letter list, which operators can see. No probe:
  the file store is not wired into this suite. The question of who owns a leftover file belongs with part 2c's eraser.

## Attempts that held
| # | Attempt | Result |
|---|---|---|
| a1 | A READY export of a record that was then merged into the person (FO-9b lineage); erase the survivor, directly and through the daily job | KEPT ("case, complaint or export rows 1"), request HELD. The KEPT loop runs over every merged record (eraser.ts:149-153). Held |
| a2 | Order with the person id in upper case | KEPT 1 (the `$2::uuid` cast normalises it). Held |
| a3 | A READY export of the same person id in another firm | Cannot hold this firm's person: the build reads only its own firm (`lineageOf` → null → FAILED "(person)"), and firm_id = $1 is correct. Held by reading |
| a4 | The pf21d.erasing session setting (the daily job's claim) | The job path with a READY export answered KEPT and the request HELD. The setting only affects `insert_only_records`, not this count. Held |
| a5 | RLS (row-level security) hiding rows from the eraser's session | The eraser runs as xr_app (`has_table_privilege` = t) under the `pf12_firm` policy, with the firm set by `withFirm`. The suite's READY case and my job-path probe both count 1, so no silent 0. Held |
| a6 | A READY export past its expiry before the expiry job has run | KEPT. Correct: the file still exists and download already answers 410 (`view()`). Held, not a defect |
| a7 | KEPT forever? | A READY export under a legal hold stays READY and counts as KEPT for as long as the file is kept. That is true, not a false hold. Without a hold, the expiry job moves it to EXPIRED within 7 days plus at most one daily recheck. A FAILED export (no file, enforced by the table's check) answered ERASED. QUEUED is F3, accepted. Held |
| b1 | Planted `ALTER TABLE platform_firm ADD COLUMN zz_breaker int` on the demo copy before the diff | The diff showed "[*] Changed the `platform_firm` table" and the suite FAILED (74/1). Held |
| b2 | Planted `CREATE INDEX … ON platform_firm(id)` | FAILED, same line. Held |
| b3 | Planted `ALTER TABLE module_event ADD COLUMN zz text` (a PF-3 table outside the platform_ name prefix) | FAILED, "[*] Changed the `module_event` table". Held |
| b4 | What the exclusion list removes | Computed from migrations >= 20261126160000: only `case_review_fill_mark`, `PlatformPersonExportState` and `platform_person_export`. The `\b…\b` match cannot swallow `platform_firm` lines. The empty database still gets every migration and checks the full diff (line 69). Held |

Note: a database `xr_studio_pf21dfo_6565` was on the cluster before my last run and is not mine (probably another session's
run in progress). I left it.

Findings: Blocker 0 · Major 0 · Minor 2 (N1, N2).
Verdict: Approve 02884a7145d882813e0933f1e5d3698458dcdb5b
