Migration: one new, additive migration (`20261204060000_shared__fo15a_assessment_record`) and one new schema area file. The tech lead reads the migration before the label (P-600, P-601).

**What and why.** FO-15a, the lead's assessment record, the shared data part of R1.106 (pathway assessment AS-1, Express Entry and FSW scores) and R1.107 (AS-2, five provincial streams, client copy). It adds the tables that FO-15b's routes and AS-2c's client copy write to. The row's text is followed as written (`task-spec.py FO-15a`).

**What changes**
* **`prisma/schema/front-office-assessment.prisma`** (new area file) with four tables:
  * `fo_assessment_fact`: the person's own answers (AG-3-2, BR-4). Holds firm, person, role (principal or spouse), canonical key, value (json), set by and set at. One answer per (firm, person, role, key). It is edited in place; the upsert is FO-15b's.
  * `fo_assessment`: one frozen run per release (AG-3-1, AG-3-25, BR-10). Holds firm, person, prospect (nullable), release id, content hash, the frozen result (json), disclaimer text and locale, run type `MANUAL`/`RERUN`, reason, created by and created at.
    * It is **insert-only**: a trigger refuses update, delete and truncate, and `xr_data` loses those grants.
    * A `RERUN` needs a reason that is not blank.
    * The creation time is the database's.
  * `fo_assessment_override`: a consultant's override of one program's outcome, kept beside the engine result (AG-3-33, BR-12). The reason is required and cannot be blank. Insert-only.
  * `fo_assessment_review`: reviewer, time and note (AG-3-34). Insert-only.
* **Firm-first keys:** every reference is `(firm_id, …)`: person → `fo_person(firm_id, id)`, prospect → `fo_prospect(firm_id, id)`, assessment → `fo_assessment(firm_id, id)`. A row can never name another firm's record.
* **PF-12's wall:** a forced policy and the firm-first gate on all four tables. Trigger functions run as `xr_wall_reader`.
* **Slot lines:** three back-relations in `front-office-sales.prisma` (FoPerson ×2, FoProspect ×1).
* **The migration and its `rollback.sql`.** The migration is named `shared` because a new schema file has no Mergify slot until the founder adds one (`migration-slots.py`).
* **Knock-on, needed to keep `main` green.** These touch files outside the row's Touch list; I'm naming each one:
  * FO-9b's merge inventory (`duplicates/merge/columns.ts`): both new person columns are **STAYS**. Assessments are insert-only. Answers are unique per person, role and key, so a move would collide with the survivor's own answers.
  * PF-21d's erasure inventory (`erase/columns.ts`) and `eraser.ts`: both are **KEEP** under a new "not yet erasable" class, `assessment_not_yet_erasable` ("assessment records"). An erasure request that meets them ends HELD/partial, never a false COMPLETED.
  * `check_fo1a_sales_schema.ts`: `fo_assessment_` joins the list of other areas' function prefixes, as FO-14 did for `fo_activity_`.
* **Module card:** `api/src/front-office/MODULE.rows/FO-15a.md` (P-712).

**Plan:** schema → migration → failing test first → knock-on inventories → journeys → reviewer.

**Checks** (this lane's scratch databases and isolated copies, never :4400; live AI off; US$0):
* `tests/check_fo15a_assessment_schema.ts`: **45/45, exit 0**.
  * Failing first: with the migration folder removed, it gives 0 passed, 3 failed, exit 1.
* Related suites:
  * `check_fo9b_merge.ts` 88/0, exit 0.
  * `check_pf21d_fo_eraser.ts` 57/0, exit 0.
  * `check_fo1a_sales_schema.ts` 124/0, exit 0.
  * `check_pf12_walls.ts` 110/0, exit 0.
  * `check_pf3_platform_schema.ts` 75/0, exit 0.
  * `check_pf10t_targets.ts` 38/0, exit 0 (the import undo's list, breaker F5).
  * Before the knock-on fixes, the first three were red, each on the new columns or functions.
* Repository scripts:
  * `migration-slots.py check origin/main..HEAD`: PASS.
  * `own-migration-guard.py`: PASS.
  * `check-migration-additive.sh`: 59/0.
  * `module-cards.py pr`: exit 0.
  * `graph.mjs --check`: exit 0.
  * `count-any.mjs`: 413 → 413.
  * `tsc --noEmit`: clean. eslint on the changed files: clean.
* `run-suites.sh --changed` selects ALL (a schema file is shared), so per `/next` §4 the PR's own check runs the rest.
* **Journeys (isolated copies j106 :4476, j107 :4477):**
  * **j_107: 22/23, exit 1.** W5's FO-15a half now holds (`tables: fo_assessment,fo_assessment_fact`, which was `none` before). The step also needs `api/src/front-office/assessment/share.ts` (AS-2c), so W5 stays red until AS-2c lands.
  * **j_106: 4/10, exit 1.** W4's FO-15a half now holds (same two tables). The step also needs FO-15b's `GET …/assessment/assessable` route (404 today) and AS-1c's Express Entry release. W1-W3 and W5 wait on AS-1c, AS-1s and CS-106c, as before.

**Done when** (the row's lines; each with a pass and a fail in `check_fo15a_assessment_schema.ts`):
* DW1: updating `fo_assessment.result` → refused by the trigger. Pass: the result is unchanged.
* DW2: deleting an assessment → refused, and truncate too. Pass: both rows are still there.
* DW3: an override with an empty reason → refused by the check, and a blank one too. Pass: an override with a reason is stored.
* DW4: an override pointing at another firm's assessment → refused by the composite key. So are an assessment naming another firm's person or prospect, a fact naming another firm's person, and a review of another firm's assessment. Pass: firm B overrides its own.
* DW5: a second fact for the same person, role and key → refused. Pass: the spouse's fact with the same key, and another key, are accepted.
* DW6: the migration re-stamps cleanly (P-600 (d)).
  * It is found on disk by name, and its stamp is later than every migration before it and unique.
  * `rollback.sql` names its own folder, runs in one transaction, drops everything and clears its row.
  * The migration then applies again, and a second apply is refused.
  * **Rev 16.7:** the test measures right after its own migration and then applies the later ones. It never assumes its migration is the newest.

Mutation: the `fo_assessment_kept` trigger and the override-reason check removed from migration.sql -> check_fo15a_assessment_schema fails DW1 fail, DW1 pass, DW2 fail, DW2 pass and stops at DW3 (6 passed, 6 failed, exit 1); restored -> 44/44. Also: the round-1 migration under the round-2 test -> 33 passed, 10 failed (each breaker fix's fail case)

No "Completes:" line: R1.106 still needs AS-1c, AS-1s, FO-15b, FO-15s and CS-106c. R1.107 still needs FO-15b, AS-2c and AS-2cs.

Stop after 3 tries on the same test, then ask the tech lead.

Docs read: none (no new library API; Prisma relations and composite keys as already used in front-office-consult.prisma).

Card: `api/src/front-office/MODULE.rows/FO-15a.md` (its tables and test, P-712).

Checks changed: one new check (`check_fo15a_assessment_schema.ts`). `check_fo1a_sales_schema.ts` adds `assessment` to the list of other areas' prefixes. No suite left the run.

**Explainer**
What changed: the database can now hold a lead's assessment answers and frozen assessment results, with consultant overrides and reviews beside them. Nothing reads or writes these tables yet.
Why: R1.106 and R1.107 both store the lead's assessment (AG-3-1: an immutable, version-stamped snapshot; a re-run is a new one).
What could break: nothing existing. The change is additive and the tables are empty. An erasure request for a person with assessment rows now ends HELD/partial and names them as "assessment records".

**Review rounds**
* **Round 1 on 271a475:**
  * Reviewer: Approve, 0 Important, 2 Nits.
  * Breaker: Changes, 1 Important and 5 Nits (`product/screens/FO-15a/break-report.md`).
  * The worse of the two is **Changes**.
* **Fixed in 955da2b and d3dfc41:**
  * F1 (Important): a reason, disclaimer or actor made only of tabs, line breaks or invisible Unicode spaces passed `btrim()`. Every such field now needs one visible character.
  * F6: an empty reason on a manual run is refused.
  * F2: an answer's `set_at` is the database's time, on insert and on edit.
  * F4: size caps, 1 MB for a result and 20,000 bytes for a fact value.
  * F5: the import undo's list of person links includes both new tables.
  * Reviewer nit 1: the refused update, delete and truncate by `xr_data` are now tested.
  * Reviewer nit 2: an index on `(firm_id, prospect_id)`.
  * F3 is left to FO-15b: the prospect must be the assessed person's. The key already keeps it inside the firm.
* **Round 2 on d3dfc41:** Reviewer: Approve, 0 Important. Every breaker finding F1-F6 is resolved, or accepted as a reasoned Nit (F3).
  * It re-ran the breaker's reproductions as `xr_data`, and the schema drift is empty.
  * It had two optional Nits: some rarer invisible characters still counted as words, and the pattern was written with raw characters. Both are fixed in 5a3c4fa (below).
* **Head b3a16c1:** the commit after d3dfc41 adds only this body file and the review files (`product/screens/FO-15a/`). The reviewer confirmed that and named that head.
* **Amendment in 5a3c4fa, found while starting FO-15b (one row on, the same lane):**
  * `release_id` was a uuid and `content_hash` 64 hex characters. EligibilityPort gives both as strings of 1-200 characters, and its fake uses `sample-release-visit-1` and `sample-hash-visit-1`. So FO-15b, whose Done when is tested on the fake, could not have stored a run.
  * Both are now text, 1-200 characters, and not blank. Test first: the fake's ids failed with `invalid input syntax for type uuid`, then passed.
  * Round 2's two Nits are done in the same commit: the blank check is written with `\u` escapes, and the characters it named are added, with tests.
  * This is past round 2, so a fresh reviewer reviewed the whole head (REVIEW.md §6): **`Fresh reviewer: Approve e29c26802cc43ad5d13fd42ad59b2523e7671ed9`**, 0 Important, 2 Nits.
    * The checks: six suites green on a clean export, drift empty, 34 blank and non-blank values tried as `xr_data`.
    * Nit 1: a few more invisible characters still count as words (U+061C, U+17B4-17B5, U+180B-180D, U+180F, U+E0100-E01EF).
    * Nit 2: the "has words" pass cases are all ASCII.
    * Both Nits are left for a small follow-up, so the approved head does not move again.
  * The commit after e29c268 adds only the review files (`product/screens/FO-15a/`).
  * Its line on the records-only head: `Fresh reviewer: Approve 4fa6c55819d139d1031f259d511e71ace0e25e0f`.
  * **CI on 4fa6c55819, and the fix (bd6c1e487a):**
    * parts (6), `check_prisma_schema` F: the area file's first line needs its Owner (it was on line 2). Fixed: the Owner moves to line 1.
    * parts (9), `check_pf8b_f7_data_walls`: its text reader finds a loop's walls only by `'ALTER TABLE %I FORCE ROW LEVEL SECURITY'`; the migration said `ENABLE …, FORCE …` in one statement, so the four tables were walls the text did not see. Fixed: two statements, same order, same effect.
    * Both red locally before the fix and green after (8/8, 17/17); FO-15a's own suite stays 45/45. pr-suites is the parts' roll-up.
    * `walk j_85` (4 FAIL: W2's In progress move answers 409, W5's DELETION log answers 422, and two "part missing" steps) is **not this PR's**: the same walk on `origin/main` (a4bd17b2c) gives the same 17 PASS, 4 FAIL. It runs here only because the PR changes the eraser's column list; no other PR has walked j_85 in the last 157 walk runs. It needs its own row (the data-request register, PF-21b part 3 / PF-21d part 1b).
  * Diff-only review of 4fa6c55819..bd6c1e487a: **`Reviewer: Approve bd6c1e487a91f809fbb5133828ade38d01bdc638`**. The commit after it adds only records (`product/screens/FO-15a/`).

**Deviations, said plainly (never silently):**
1. **Insert-only also on overrides and reviews.** The row asks for it only on `fo_assessment`. Overrides and reviews are attributed records (AG-3-33 "version-stamped and attributed"), so changing one would rewrite history. A wrong one is answered by a new one.
2. **The release is an id plus the content hash, as EligibilityPort gives them, with no foreign key.** `config_release` is the screens area's table, and the hash pins exactly what was run.
3. **Knock-on files outside Touch:**
   * The merge and erasure inventories, the eraser's kept class and FO-1a's prefix list (above). Each was red without its line.
   * The import undo's link list (breaker F5).

**Questions for the tech lead**
1. **Erasure of assessment data.** Today it is counted as kept ("not yet erasable"), so a request never reads COMPLETED. I recommend that FO-15b (the first writer) adds the clearing: facts deleted, and the assessment's `result` replaced under the job's narrow exception, as FO-14 did for client updates. OK?
2. **Merge.** A merged-away person's answers and assessments stay on its record (STAYS). FO-15b's row should say its reads follow the merge chain for both:
   * **Assessments:** all of them, from the whole chain.
   * **Facts:** the merged-away record's answer only for a key the survivor lacks.
   I recommend adding that line to FO-15b. OK?
3. **FO-15b:** I recommend it checks that a given prospect is the assessed person's (breaker F3). OK?
4. **This PR could not be opened from the builder's cloud session** (the create call was refused). This file is its body, for the Founder desk to open the PR as a draft, post `Reviewer: Approve <head>`, mark it ready and add the `review: approved` label (P-277).

**Before and after:** no screen, no route. **On the demo:** nothing visible yet; the tables are created on the next reset or migrate. **Cost:** US$0; live AI off.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-15a, fo_assessment), open PRs (FO-15, assessment: none open), merged and closed PRs (only qa reports naming FO-15a as missing), `main`'s code (no `fo_assessment` table or file; only j_106 and j_107 read the names) and qa/BUGS.md: none. The case side's `assessment` tables (C6.9) are per case, not these. A screens lane looked at j_107 today (4 Dec) and stopped without code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpP9w4KTohow79ZBdE
