Title: runtime: SA1B-KEYDATES — a status expiry typed from an approved decision's letter becomes one government step with staff reminders (migration 20261213150100_cases__sa1b_keydates_decision)

Migration (case side, additive, after main's newest 20261213140000): `prisma/migrations/20261213150100_cases__sa1b_keydates_decision/`, with its `rollback.sql`; the tech lead reads it before it queues (P-601). It adds one nullable column, `case_milestone.decision_id`. A check allows it only on a `status_expiry` step. A partial unique index allows one open status expiry per decision. Two new trigger functions (`case_milestone_decision_check_insert`, `case_milestone_decision_kept`; triggers `sa1b_status_expiry_decision_insert` and `_update`) require an APPROVED DECISION of the same case and firm on a new status expiry, and keep `decision_id` on a cancel. They are SECURITY DEFINER, owned by `xr_wall_reader`, with search_path pinned, as PF-12/CS-W4 requires. CS-DL3's own functions are not touched (fresh review R2-1). There is no foreign key into `case_decision`: one would change how CS-C1's DW7 refuses a TRUNCATE. No new table. The step is a CS-DL3 `case_milestone` line with a new key, `status_expiry`, and the key check already allows it. `prisma/schema/cases.prisma` gains the field. Changed shared contract: `contracts/milestones.ts` gains `STATUS_EXPIRY_KEY`, `STATUS_EXPIRY_WORDS`, `STATUS_REMINDER_DAYS` and `RecordStatusExpiryBody`. These are new names only. `MILESTONE_KEYS` and the record body stay the same.

## Explainer
What changed: a decision letter that approves an application gives the person a new status end date. Staff can now type that date against the case's approved decision. It becomes one government step, "Status expiry (from the decision letter)", and the case's lead representative and officer get reminders 30, 15, 7 and 2 days before it. When a point falls on a closed day, the reminder moves to the open day before. API only, no screen yet: `POST /api/runtime/cases/:id/milestones/status-expiry` with `{ decisionId, expiresOn, reference?, idempotencyKey? }` (key `agent/case:edit`). The step is listed, cancelled and reminded like every other government step (CS-DL3).
Why: row SA1B-KEYDATES, the last missing part of GJ14 "Renewal or extension" (RQ-04 #6563, RQ-07 part 1 #6636 and RQ-03 #6635 are on main). Requirements: SA-1B-104 rules 2-4 (the date from an accepted document or letter, confirmed by staff; a refusal writes nothing), SA-1B-157 (the status date), SA-1B-233 rule 4 (staff reminders 30, 15, 7, 2 days before) and rule 5's example.
What could break: (1) every other government step: its reminders are unchanged. `milestoneRemindersOf` now takes the step's key, and only `status_expiry` uses the new offsets (`check_csdl3_milestones.ts` 43/43 and `check_csdl1_deadlines.ts` 64/64, unchanged files). (2) `CaseMilestones`' four helpers (`caseOf`, `view`, `run`, `record_`) are no longer TypeScript-private, so the new feature writes the same line, audit line and event. CS-DL3's DW2 already lists them as helpers.

## What and why
* **Typed, never computed (P-170):** the expiry is the date staff type from the letter. The step's letter date is the decision's `decidedOn`, and its due date is the typed expiry.
* **Only an approved decision gives a date:** the decision must be a DECISION on this case (else 404), and it must be the filing's latest (a decision corrected since: 409 `DECISION_SUPERSEDED`). Its outcome must be APPROVED. A refusal is 409 `DECISION_REFUSED`, and nothing is written.
* **Past date 422:** an expiry before today in the firm's zone is 422 `DATE_PAST` at `expiresOn`. An expiry before the decision's date is 422 `BEFORE_DECISION`. Today itself is accepted (no reminder left to come).
* **Another firm 404:** another firm's case, or another firm's decision named on the firm's own case, is 404, and nothing is written.
* **One open status expiry per filing (one person's application), not per case** (fresh review I1): a family case keeps each person's date. A second one on the same filing is 409 `STATUS_EXPIRY_EXISTS`, even from a newer decision row of that filing. The step stores its `decision_id`. To replace it, staff cancel the first with a reason, then record the new date. The first line stays as history (SA-1B-104 rule 3, SA-1B-157 test 3), and its waiting reminders are cancelled by CS-DL3's own `case.milestone_cancelled` sweep.
* **Reminder offsets: Sample.** They are 30, 15, 7 and 2 calendar days before the date, at 09:00 in the firm's zone, and a closed day moves earlier, never later. The source is the team's requirement SA-1B-233 rule 4 and its example (SA-01B v2.8, 19 Nov 2026): "Staff reminders for a `STATUS` date: 30, 15, 7 and 2 days before". No canada.ca page states reminder timings, and this lane's network does not reach canada.ca, so the values are labelled Sample in code until the immigration expert confirms them (AGENTS rule 4, P-541).
* Each write is one audit line and one outbox event, ids and codes only (the letter's reference is in neither), as CS-DL3.

Not built here (named, not silent): watching after the case closes, and the 90-day point for a closed case (SA-1B-233 rules 4 and 6: today a close cancels the case's step reminders, CS-DL3's rule). Also not built: client reminders through the firm's Automatic messages row (AG16-76), a document-fed date (SA-1B-104 on accept, AG-09) and the `KeyDateType` pack table (SA-1B-233 rule 1). Each needs its own row; see Questions.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for `SA1B-KEYDATES` (its own row only). I also searched open PRs (titles and branches, 13 Dec 10:0x IST: none name SA1B, key dates, keydate or expiry) and remote branches (`git branch -r`: none). In `main`'s code, `git grep -il "keydate|sa1b_keydates|SA1B-KEYDATES"` under `prototype/` and `qa/` found nothing (only requirement text and design records). `qa/BUGS.md` has none. Result: none.

Plan: (1) the contract names; (2) `milestoneRemindersOf` by key, and the reminder sweep passing each step's key; (3) `api/src/features/case-status-expiry.ts` (service and route, PF-4's key). This is a feature of its own so that CS-DL3's controller keeps its exact route list (its DW2 line). (4) The card rows; (5) `tests/check_sa1b_keydates.ts`.

Touch list: `contracts/milestones.ts`, `api/src/case-deadlines/milestones.ts`, `api/src/case-deadlines/reminders.ts` (the key passed to the plan in five places), `api/src/features/case-milestones.ts` (the key passed to the plan in the view, the row's `reminderDays`; four helpers made shareable; `CaseHead` exported), `web/src/runtime/milestones.tsx` (the panel's reminder words come from the contract's `reminderWords`, in the row's unit), new `api/src/features/case-status-expiry.ts`, new `api/src/MODULE.cases.rows/SA1B-KEYDATES.md`, new `api/src/features/MODULE.rows/SA1B-KEYDATES.md`, new `tests/check_sa1b_keydates.ts`, the new migration folder, `prisma/schema/cases.prisma` (one field), `tests/check_csw3_firm_scope.ts` (census 72, PROVEN 60, one line naming the new file) and `tests/check_csw4_walls.ts` (the new file as a caller of `case-deadlines/milestones`).

Docs read: none (no new library API; Nest decorators, Prisma and zod as already used in `features/case-milestones.ts` and `contracts/milestones.ts`).

## Checks and results
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa1b_keydates.ts`: **22/22 PASS, 0 FAIL, exit 0** after review round 1 (K0-K10, each a pass and a fail; 18/18 at round 1's head). It runs on a scratch database with every migration applied.
  * K1: a date makes one step and four reminders at the requirement's own example days (expiry Thu 14 Jan 2027 → Tue 15 Dec, Wed 30 Dec, Thu 7 Jan, Tue 12 Jan).
  * K2: the 30-day reminder tells the lead representative and the officer on its day.
  * K3: a weekend point moves to the open day before.
  * K4: a past date is 422.
  * K5: a refusal makes none, and a corrected decision is refused.
  * K6: another firm is 404.
  * K7: the body checks, a retry with the same key returns the first step, and a closed case is 409.
  * K8: cancel and re-record keeps the history and stops the reminders; audit and events carry ids only.
* Unchanged files, still green: `check_csdl3_milestones.ts` **43/43, exit 0**. Also exit 0: `check_csdl1_deadlines.ts` 64/64, `check_ag11_deact.ts` 13, `check_pf18n_notifications.ts` 34 and `check_features_registry.ts` 27.
* On an isolated copy `rt_kd` on :4781 (AI off, local identity, Sample seed): `check_csdl3_milestones_browser.ts` and walk `tests/journeys/j_77.ts` were run: `check_csdl3_milestones_browser.ts 4781 xr_studio_rt_kd` **22/22, exit 0**; walk `j_77.ts rt_kd 4781` **76/76, exit 0** (the copy started and stopped in the same command).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base. `npm run typecheck`: exit 0 (api: 15 known errors on main, 0 new; web: 0).
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`case-deadlines/milestones.ts` is read by every browser suite). As `/next` §4 says, I ran the suites of the files I touched (above); the PR's GitHub check runs the rest.

A database change: one migration folder, `20261213150100_cases__sa1b_keydates_decision`, for the Lead's migration read (P-601, P-823).

Done when: `check_sa1b_keydates.ts` exits 0, with a pass and a fail each, for these four lines:
* a date makes one milestone and its reminders;
* a past date is 422;
* a refusal makes none;
* another firm is 404.

Also, `check_csdl3_milestones*.ts` and walk j_77 stay unchanged and green. Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: three wrong builds were run against the check, and each was caught (then restored).
* Without the decision's outcome check, K5's fail line fails (17/18): a refusal makes a step.
* Without the today check, K4's fail line fails: the past date is written, and the suite stops on the next record.
* With the plan's key ignored (CS-DL3's 7/2/0 working days for every step), K1, K2, K3, K4, K6 and K8 fail (10/18).
* While building, the route was first put on `CaseMilestonesController`. That failed CS-DL3's DW2 (41/43: its exact route list and service methods), which is why the route is a feature of its own.

Card: `api/src/MODULE.cases.rows/SA1B-KEYDATES.md` and `api/src/features/MODULE.rows/SA1B-KEYDATES.md` (entry points, table, test).

On the demo: nothing visible yet (API only; a screen on the case's Decision panel is a later row). Cost: US$0, live AI off. Size: about 330 lines including the test.

## Review round 1 (reviewer Changes on 1ed18a4a1e: 1 Important, 2 Nit), answered in e380f6205c
* I1, Important: the case's panel said "N working days before" for every reminder, but a status expiry's offsets are calendar days. Fixed: each row of the view now says what its offsets count (`reminderDays`: `working`, or `calendar` for a status expiry). The panel's words come from one contract function, `reminderWords`, in that unit; a point moved off a closed day says "moved to the open day before". Test: K9 pass (the status expiry's words, no "working") and K9 fail (a biometrics step keeps CS-DL3's "7 working days before" words).
* N1: K4 now runs at 23:30 on 15 Dec in Toronto, when UTC is already 16 Dec. Today's firm date is accepted, so a build using UTC's date fails the line (tried: K4's pass line throws 422).
* N2: new K10 closes a case with an open status expiry; its four waiting reminders are cancelled. A build that drops the key in the close sweep fails K10 (tried: 20/22).
* Reviewer questions, carried to Questions below: (a) a later correction to Refused leaves the status expiry (the step stores no decision id); (b) an approved decision on an inactive filing is accepted; (c) a passed status expiry on an open case gets an at-risk mark and sets the case's queue place (CS-DL3's behaviour for every dated step).
* After the fixes: `check_csdl3_milestones.ts` 43/43, exit 0; `npm run typecheck` exit 0 (0 new). The browser suite and j_77 were run again on isolated copy `rt_kd2` :4782: `check_csdl3_milestones_browser.ts` **22/22, exit 0**; `j_77.ts` **76/76, exit 0**.

## CI fix after round 2 (2cf7f10b21)
* `fast` failed on 5500a3f8d7 at the LR-138 UTC-day check: "UTC DAY (LR-138): 2 added line(s) cut a timestamp to a calendar day". Neither line reads today. Both are stored calendar dates: the reminder sweep's due date is now read through `isoDay` (the existing helper), and the status reminders' `daysBefore` arithmetic on a YYYY-MM-DD date carries `// utc-day: <why>`.
* Before the fix, `utc-day-check.py origin/main` named the same 2 lines. After it: `ok ... (origin/main..HEAD)`, exit 0. `check_sa1b_keydates.ts` 22/22, `check_csdl3_milestones.ts` 43/43 and `check_csdl1_deadlines.ts` 64/64 still pass, all exit 0.

## Fresh reviewer (whole head 98921e27c9; REVIEW.md §6): Changes, 1 Important, 2 Nit, answered in 52e3f657c8..05bc85f0f7
* I1, Important: one open status expiry per case blocked the second person's date on a family case (one filing and one decision per person). Fixed: the step stores its decision (`decision_id`, the migration above), and the limit is one open status expiry per filing. Tests:
  * K11 pass: two approved filings on one case keep two open steps, each naming its decision.
  * K11 fail: a second date on the same filing, even from a newer decision row, is 409.
  * K12 pass: the migration and its rollback.
  * K12 fail: the database refuses a status expiry with no decision, a decision on another step, a refused or another case's decision, a second open one per decision, and a cancel that changes the decision.
  * Mutation: with the case-wide limit back, K11's second person's date is refused with 409 and the suite stops.
* N2: the panel's intro now also says "a status expiry from a decision letter reminds 30, 15, 7 and 2 days before".
* N3: `milestoneRemindersOf`'s key is required.
* Knock-ons found by the suites and fixed:
  * A foreign key into `case_decision` changed CS-C1 DW7's TRUNCATE refusal, so there is none; the insert trigger checks the decision instead. `check_csc1_close.ts` is back to 55/0.
  * CS-W4's list check named the new file, so it is on CS-W3's PROVEN list (census 72, PROVEN 60) and is a named caller of `case-deadlines/milestones`. `check_csw4_walls.ts` 65/0.
* After the fixes, on scratch databases, all exit 0:
  * `check_sa1b_keydates.ts` **26/26 PASS, 0 FAIL**
  * `check_csdl3_milestones.ts` 43/43
  * `check_csdl1_deadlines.ts` 64/64
  * `check_csc1_close.ts` 55
  * `check_csx1_export.ts` 13
  * `check_cst1_queue.ts` 18
  * `check_fo7a_money_schema.ts` 122
  * `check_pf121_switches.ts` 37
  * `check_features_registry.ts` 27
  * `check_csw4_walls.ts` 65
* Also: `migration-slots.py check origin/main..HEAD` PASS, `utc-day-check.py` ok, `npm run typecheck` 0 new.
* On isolated copies (each started and stopped by `studio/tools/isolated.sh`), at 05bc85f0f7, all exit 0: `check_csw3_firm_scope.ts` 165/165, `check_csw2_cases_3b.ts` 27/27, `check_ag7_importcase.ts` 23/23, `check_csk1_client.ts` 65/65, `check_csdl3_milestones_browser.ts` 22/22, walk `j_77.ts` 77/77.
* Breaker (schema), at 05bc85f0f7: Changes, 1 Major and 3 Minor (`claude-runtime-sa1b-keydates.break-report.md`). Answered below.

## Fresh reviewer round 2 (2d1527721d): Block, R2-1 Important; breaker M1, m1-m3. Answered in 03bb1e4e36
* R2-1, Important: `CREATE OR REPLACE` of CS-DL3's `case_milestone_refuse_change` and `case_milestone_check_insert` reset CS-W4's SECURITY DEFINER, owner and search_path (`check_pf12_walls.ts` 110/1). Fixed: the migration no longer touches CS-DL3's functions. Its own checks are two new functions with the walls pattern of the RQ-07 and CS-W4 migrations: GRANT CREATE to `xr_wall_reader` only while it takes them, SECURITY DEFINER, `search_path = pg_catalog, public, pg_temp`, EXECUTE revoked from PUBLIC. Their trigger names sit outside `case_milestone%`, because CS-DL3's M1 pins that table's own trigger list (as CS-W2's `case_cases_firm_fill`). The rollback drops only this migration's objects.
* Breaker M1, Major: with status-expiry rows kept, the migration could not run again after a rollback. Fixed: the check now says only that a status expiry may name a decision, and the insert trigger requires one on every new status expiry, so the kept rows (decision lost) pass on re-apply.
* Breaker m3: a far year (2072 for 2027) was accepted. Fixed: 422 `DATE_TOO_FAR` beyond 10 years after today (Sample limit, not from an official source).
* Breaker m1 (a status expiry stays live after its approval is corrected to Refused) and m2 (one open per filing is the service's rule, under the case lock; not in the database): not changed here. Question 5 below.
* Tests on scratch databases, all exit 0:
  * `check_sa1b_keydates.ts` **28/28 PASS, 0 FAIL**. New lines:
    * K4 fail: 2072 is 422 `DATE_TOO_FAR`; exactly 10 years is accepted.
    * K12 pass: `prosecdef`, owner and `proconfig` of CS-DL3's two functions and the two new ones are SECURITY DEFINER, `xr_wall_reader`, pinned path.
    * K12 pass: after rollback (with status-expiry rows kept), CS-DL3's two functions are unchanged; the migration runs again, with the same walls.
  * `check_pf12_walls.ts` **111 passed, 0 failed**
  * `check_csdl3_milestones.ts` 43/43
  * `check_csc1_close.ts` 55
  * `check_csw4_walls.ts` 65
  * `migration-slots.py check` PASS, `utc-day-check.py origin/main..HEAD` ok, `npm run typecheck` 0 new.
  * On isolated copies at 03bb1e4e36 (started and stopped by `isolated.sh`), both exit 0: `check_csdl3_milestones_browser.ts` 22/22 and walk `j_77.ts` 77/77.
* Mutation: with CS-DL3's functions replaced again (the round 2 migration), `check_pf12_walls.ts` is 110/1 (the reviewer's run), and here K12's walls line and K12's database refusals fail; the suite then stops at the rollback step (run, then restored).
* Round 3 (REVIEW.md §6, under "Lead allows round 3", diff 2d1527721d..03bb1e4e36): a fresh reviewer gave **Approve, 0 Important, 2 Nit** (`fresh-review.md`). It re-ran `check_sa1b_keydates` 28/28, `check_pf12_walls` 111/0 and `check_csdl3_milestones` 43/43, and checked the trigger order: CS-DL3's `case_milestone_*` triggers fire before `sa1b_*`, so a cancel that changes `decision_id` is refused by the new update trigger. Both Nits were left as they are, so the approved code stays unchanged:
  * N1: `GRANT EXECUTE … TO current_user` runs before `OWNER TO`, so it does nothing. The result `{xr_wall_reader=X}` is safe and matches RQ-07's.
  * N2: after a rollback and the migration running again, a kept status expiry has no decision, so the one-per-filing rule does not count it. Operational note for a rollback: cancel each kept status expiry and record it again once the migration has run again.

## Stamp moved (Lead 4, comment 7666908289)
#6661, #6665 and this PR all used 20261213050000. At the Lead's order the folder was renamed to `20261213050200_cases__sa1b_keydates_decision`, after #6632 010100, #6661 050000 and #6665 050100. Only the name changed, plus the places that name it: the folder name in `rollback.sql`'s `_prisma_migrations` line and header, the test's `NEW`, a comment in `case-status-expiry.ts` and the card row. The SQL and code are as approved at 03bb1e4e36. `check_sa1b_keydates.ts` 28/28 after the rename; `migration-slots.py check` PASS.

## Stamp moved again (Answers Lead for Lead 7, comment 7671822015)
#6767 merged with `20261213140000_platform-register__human_review`, after this PR's 050200, which the stamp check refuses. The folder was first moved to `20261213140100` (6613dc6ee0); then, at the Lead's stamp for the three restamping PRs (#6661, #6741, #6779; comment 7671825175), to `20261213150100_cases__sa1b_keydates_decision`. Each is a rename only, plus the same five places that name it; the migration body is unchanged.

## Merge of main (11:46 UTC dequeue: conflict with #6742)
Merged origin/main in bb83a1127f (P-270, merge on conflict only). Only `tests/check_csw3_firm_scope.ts`'s census lines conflicted, and both rows are kept: 73 files, 60 PROVEN, 13 SETS_FIRM. After the merge, all exit 0: `check_csw3_firm_scope.ts` 166/166 (isolated copy), `check_sa1b_keydates.ts` 28/28, `check_csw4_walls.ts` 65, `check_pf12_walls.ts` 111, `check_csdl3_milestones.ts` 43/43, `npm run typecheck` no new errors.

## HUMAN-REVIEW-1's "newest migration" line (pr-suites parts (18) on 7748d1b6cc)
`check_pf21b_human_review.ts` (#6767, on main) asserted its migration is the newest folder, `all.at(-1) === NEW`. That fails as soon as any later migration lands, here this PR's 20261213150100 at the Lead's stamp. Every other migration suite says "its own stamp, later than every one before it" (RQ-07's M1, CS-C1's M1, AUD-1a DW6). I merged main (the file is only there) and changed that one line to RQ-07's form: the folder is present, its stamp is unique, and the newest before it is at least 20261213010100. My own K12 had the same "newest" test, so it now checks a unique stamp after HUMAN-REVIEW-1's, and the next migration PR does not trip it. After the change, all exit 0: `check_pf21b_human_review.ts` 22/0, `check_sa1b_keydates.ts` 28/28, `check_csdl3_milestones.ts` 43/43, `check_pf12_walls.ts` 111/0; eslint on both tests: clean.

## Second merge of main (17:27 UTC dequeue: conflict with main after #6764, AG1-LEAVER)
Merged origin/main in 36d727b8d4 (P-270). Again only the census lines in `tests/check_csw3_firm_scope.ts` conflicted, and both rows are kept: 74 files, 61 PROVEN, 13 SETS_FIRM. `check_pf21b_human_review.ts` merged cleanly. After the merge, all exit 0: `check_csw3_firm_scope.ts` 166/166 (isolated copy), `check_sa1b_keydates.ts` 28/28, `check_csdl3_milestones.ts` 43/43, `check_pf12_walls.ts` 111/0, `check_csw4_walls.ts` 65/0, `check_pf21b_human_review.ts` 22/0. migration-slots: PASS (1 new migration after main's newest, 20261213140000).

## Third merge of main (22:37 UTC: Mergify dequeued it for a conflict with main; #6918 fixes check_demo_script)
The tech lead could not re-run pr-suites parts (22), so on their answer I merged origin/main in 2eeddf411b (P-270). The merge was clean and brings #6918 and #6945. After the merge, all exit 0:
- `check_csw3_firm_scope.ts` 166/166 (isolated copy)
- `check_sa1b_keydates.ts` 28/28
- `check_csdl3_milestones.ts` 43/43
- `check_pf12_walls.ts` 111/0
- `check_csw4_walls.ts` 65/0
- `check_pf21b_human_review.ts` 22/0
- `check_demo_script.ts` 7/0

migration-slots: PASS.

## Fourth merge of main (00:11 UTC 14 Dec: dequeued for a conflict after #6665, LMIA-RELEASE)
Merged origin/main in 5223c2e9dc (P-270). Only `tests/check_pf21b_human_review.ts` conflicted. #6665 (CS-98r-2) had changed the same "newest migration" line to the same form, "its own stamp, later than every one before it", so I took main's line. The census did not change: 74 files, 61 PROVEN, 13 SETS_FIRM. The migration stamp 20261213150100 is still after main's newest, 20261213140100. After the merge, all exit 0:
- `check_csw3_firm_scope.ts` 166/166 (isolated copy)
- `check_sa1b_keydates.ts` 28/28
- `check_csdl3_milestones.ts` 43/43
- `check_pf12_walls.ts` 111/0
- `check_csw4_walls.ts` 65/0
- `check_pf21b_human_review.ts` 22/0
- `check_demo_script.ts` 7/0

migration-slots: PASS.

## Questions
1. **Watch after close (SA-1B-233 rules 4 and 6, AG17-D63):** a status date is meant to keep reminding after the case closes, plus a 90-day point. Today CS-DL3 cancels a closed case's step reminders, and this row keeps that. Recommendation: a follow-up row (runtime), "status expiry watched after close", which changes the close sweep for `status_expiry` only.
2. **Reminder offsets:** they come from the requirement (SA-1B-233 rule 4), not from canada.ca, and are labelled Sample. Recommendation: keep them Sample until the expert confirms (P-541).
3. **A correction after the status expiry (reviewer a):** if the approval is later corrected to Refused, the status expiry stays until staff cancel it. Recommendation: the follow-up row of Question 1 also stores the decision id on the step and asks staff to cancel on a correction (warn, never block).
4. **Inactive filing (reviewer b) and at-risk / queue (reviewer c):** accepted as built, as CS-DL3 treats every dated step. Recommendation: no change now; the screens row for the Decision panel offers only the active filing's latest approval.
5. **One open status expiry per filing in the database (breaker m2):** today it is the service's rule under the case row's lock; the database holds one per decision. Inserting straight into the table can add a second on a newer decision row of the same filing. Recommendation: accept for now (the app role writes only through the service); a later row could store the filing on the step and index it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowfow864WKKZaH91Bj
