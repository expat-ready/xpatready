# PF-26 part 2 (one person's data export, API only): break report, round 6 (diff only)

Head under test: `3510ec5891bb0c4efe7872993b2f92a0e5bddc94`. Rounds 1-5 approved `8d0a1d345`.
Changes since then: the migration re-stamp (`d3c54d829`), the main merge (`17fe94ef8`) and the eraser map line (`3510ec589`).
Focus: personal data, permissions, schema. Paths are under `prototype/studio/`.

The shared checkout moved to `505bfa784` while I was testing (`ffcf7602f`, then `505bfa784`). So every result for 3510 comes from a `git archive` of exactly that commit in my scratchpad, with node_modules linked in. My own databases were `xr_breaker_r6_*`. I dropped all of them. I did not touch :4400.

## Findings at 3510ec589

**F1 (Major): an erasure reads COMPLETED while a READY export file still holds the whole person package** (`api/src/front-office/erase/eraser.ts:90-91` `awaiting_other_eraser`; `columns.ts:40` says "not yet counted as KEPT here").
* What I did: ran all migrations on a fresh database. Seeded one person (name, email, phone) with a lead owned by user-R, plus a READY `platform_person_export` row for them. Its reason was "Amira Sample (amira.sample@example.com) asked for her data before her deletion". I registered the front-office eraser, approved a DELETION request and ran the real daily job (`Erasure.run`, as xr_app behind the PF-12 walls).
* Expected: KEPT "waiting for another module's eraser" and the request HELD (partial). That is the Break B2 rule in eraser.ts, which `case_client` and `plat_complaint` already follow.
* Actual: `run.erased = [request]`, status **COMPLETED**, step "front-office: ERASED — Cleared: person 1." The person now reads "Erased person 394392244". The export row is still READY, with its file key and an expiry in 9 days. The lead stays, so `canSee` still lets the requester through `own()` → `download()` (service.ts:172-197). The pre-erasure copy can still be downloaded after a COMPLETED erasure.
* Grade: Major, not Blocker.
  * Against Blocker: the copy ends by itself at the 7-day expiry (Sample), and only the staff member who asked for it can download it.
  * Against Blocker: through the app's own paths a person almost always has activity-log lines keyed on their lead. Those keep the answer PARTIAL (check_pf21d_fo_eraser "arrival path answers KEPT"). So in practice a false COMPLETED needs rows that were not written through the app.
  * For Major: even then, the PARTIAL note never names the surviving copy, and SA-11-28 requires the note to say what was kept.
  * For Major: a person who asks for a copy and then for deletion is the ordinary order of events.
* Script: `/tmp/claude-0/-home-user-xpatready/58354d26-5c31-5527-93a3-a07275534d2c/scratchpad/r6/e3510.mts`.
* **Already fixed at 505bfa784** (round 6 I1). The same script there gives HELD with "Kept (waiting for another module's eraser): case, complaint or export rows 1". That count runs over the person and every record merged into them, so a merged-away record's READY export counts too.

**F2 (Major, CI): `tests/check_pf3_platform_schema.ts` is red at 3510** (74 passed / 1 failed).
* "migrate diff after it on the demo-data copy names no PF-3 table or type" now lists `PlatformPersonExportState` and `platform_person_export`.
* Cause: the demo copy applies migrations only up to `CSW1_PART2` = 20261126160000 (`tests/runtime/sample-firms.ts:18`). The re-stamp moved this migration after that point.
* So the re-stamp is a pure rename of the SQL, but it is not neutral for this suite.
* Fixed at `ffcf7602f`: the demo diff now leaves out the tables and types created at or after CSW1_PART2. The empty database still diffs everything, so the check keeps its strength.

**F3 (Minor, still open at 505bfa784): a build and an erasure running at the same moment can still leave a READY copy made before the erasure** (service.ts:240-266; eraser.ts counts READY rows only).
* The build reads inside a RepeatableRead snapshot and only afterwards writes READY.
* If the erasure commits between those two steps, it counts the row as QUEUED (0 rows). The request reads ERASED or COMPLETED, and then the row turns READY holding the old words.
* Shown by reading the code, not by a run.
* The window is a few seconds against a daily job, so Minor.

**F4 (Minor, note): a reason that names the person outlives the erasure.**
* The reason check (migration.sql:33-36) accepts an email or a full name. The `pf26_person_export_kept` trigger refuses any change to the reason, even from the owner: `update … set reason='Erased.'` → "who asked, for whom, why and when never change".
* columns.ts:40 says part 2c "answers for it". But part 2c cannot clear the reason without a new migration exception, of the kind pf21d added for fo_note.
* Rounds 1-5 accepted the row as a record, so this is not a regression. It is a fact part 2c will hit.

## What held
* **The re-stamp is a pure rename.** `git diff` of the old and new migration.sql is empty. Exactly one folder has stamp 20261130045100, and it is the last one.
* **All migrations, in order, on a fresh database** (`xr_breaker_r6_pf26`):
  * RLS is on and forced. There is one `pf12_firm` policy: USING and WITH CHECK `firm_id = platform_session_firm()`.
  * Triggers: `0_pf12_firm_first`, `pf26_person_export_kept` and `pf26_person_export_no_delete` are all enabled. Both pf26 functions are SECURITY DEFINER, owned by xr_wall_reader, with search_path pinned, and PUBLIC cannot execute them.
  * Grants: only xr_data has `arwd`; xr_studio is the owner. There is no grant to PUBLIC, xr_case_lookup or xr_wall_reader. xr_app and xr_staff_bypass come in through xr_data, the same as every firm table.
  * `agent/data-export:request` is seeded on exactly OWNER, ADMIN and CASE_MANAGER.
  * Function names (`pf26_*`), the enum name and the trigger names do not collide with main's nine migrations from 25-27 Nov. None of those migrations alters default privileges, changes xr_data membership, revokes from xr_app or xr_wall_reader, or changes `platform_firm_first` or `platform_session_firm`. All of them use the same GRANT/REVOKE CREATE pairing that this migration uses.
  * check_pf8b_f4_migrations: 9/9.
* **Main's code after the merge:**
  * FO-9b's merge map marks `platform_person_export.person_id` STAYS (`duplicates/merge/columns.ts:39`), so a merge or its Undo never tries to move a row, which the trigger would refuse.
  * After a merge, a READY export of the merged-away record is 404 under both the old and the new person id (`seen` → `lineageOf` requires `merged_into_id is null`; `own()` requires the person id to match). It fails closed.
  * The pf21d definer reads only `plat_data_request` and `fo_person`, never the export table.
  * `canSee` sweeps in no family member; check_pf26 covers this.
* **Suites at 3510:** check_pf26_person_export 32/0, check_pf21d_fo_eraser 48/0, check_pf12_walls 110/0, check_fo9b_merge 88/0, check_pf18a_offices 87/0.
* check_aud1a_insert_only and check_csw1_firm_id fail the same way at 505bfa784: they need a running server (fetch failed, ECONNREFUSED :4440). That is the environment, not this PR.

## Not tried
A real pg-boss run or S3; the platform eraser (part 2c), which is not built yet.
