Title: CS-98c part 2 (R1.80): reminders on the LMIA recruitment dates, and part 1's review nits (API)
Base: main · Head: claude/runtime-cs98c-part2 · Draft · was stacked on #7083 (CS-98c part 1), which merged on 16 Dec at 04:25 IST (head 81c2245926); this PR's diff against main is now its own change only

**CS-98c part 2 (R1.80, GJ7 Employer and LMIA), runtime lane.** No migration, no new package, no screen. Live AI off, US$0.

## Explainer
What changed: an LMIA file now reminds its officer and lead representative before its two recruitment dates. While a channel's run is still counting, reminders come before "earliest recruitment complete". Once the minimum is met and the run has ended, they come before "latest submission", the day after which the advertising expires. The reminders use CS-DL1's pattern: 7 and 2 working days before and on the day, at 09:00 in the firm's zone, counted back over the firm's open days (all Sample). A date worked out from a Sample advertising row is shown marked "Sample" and arms nothing (P-412 F13 (b)). A channel write cancels the old reminders and registers the new ones. A planned end date that passes with no write arms the latest-submission reminders through a re-plan job.
Why: the tech lead's ruling on #7083 ("Then part 2 on this same lane: golden journey GJ7 needs it"); brief `design/briefs/CS-98c.md` DW9.
What could break: once merged, the reminders arm in the real app. Main binds PF-18n's notification port to `CASE_DEADLINE_NOTIFICATIONS` (`features/platform-notifications.ts`), and `features/platform-jobs.ts` provides the job runner; without both, nothing arms. They arm for cited advertising rows, and all six advertising rows in `samples/lmia-rules.json` on main are cited, so an LMIA file on a release pinned with them gets real reminders. Its officer and lead representative are told at 7 and 2 working days before each date and on the day, at 09:00 (Sample offsets). A file from before this PR, or a reopened file, gets its reminders at its next channel write (Question 2). Two notification kinds are added to the port, each with its bell wording. (Corrected after the third fresh review: an earlier version of this text said PF-18n's adapter was not on main.)

## What and why
Row **CS-98c** part 2 (BACKLOG; brief DW9). Requirements: AG-17-23@616923e8, AG-17-24@e402b00f; CS-DL1's AG-7-94 r5, r6 (counting back over working days), AG-13-14 (skip-if-stale), AG-13-15 (one per person and item); P-412 F13 (b) (no reminder from a Sample rule).
* `api/src/case-delivery/corporate/recruitment-reminders.ts` (new):
  * `recruitmentRemindersOf` is pure. It plans reminders for cited requirements only and none once the file is submitted.
  * `RecruitmentReminders`: `planOf`, `sync(caseId, before)` (cancels the old plan's jobs that the new plan no longer gives, then queues what is still to come), and `run`, the handler. The handler reads only the job's own firm. It tells nobody unless today's plan still gives that very key and its day has not passed. It notifies each current OFFICER and LEAD_REPRESENTATIVE once.
* `recruitment.ts`: every write reads the plan before the change (committed state, after the lock and the scope check) and re-plans after the commit. A re-plan failure is logged, and the stale check covers it. The token `RECRUITMENT_REMINDERS` is optional.
* `features/case-corporate.ts`: binds `RECRUITMENT_REMINDERS` to null unless `CASE_DEADLINE_NOTIFICATIONS` is bound, and registers the handler once per job runner.
* `ports/notifications.ts` (add-only, as the port asks): `corporate-recruitment-due` and `corporate-submission-latest`, group MY_DEADLINES, item `case`. `web/…/notifications/contract.ts`: their two bell lines.
* Part 1's review nits:
  * An empty channel patch and a candidate patch with only `differentPerson` are now 400 NOTHING_TO_CHANGE, with no audit line (round-2 nit).
  * The submitted date read through the summary into the clock is now tested (fresh nit 1).
  * The proof rule now has a pass test and a fail test (fresh nit 3).

## Done when (brief DW9, word for word); stop after 3 tries on any failing step
"with a cited fixture advertising row, the latest submission date's reminder is registered once with its key; with a Sample row, the date shows "Sample" and no job is registered (P-412 F13 (b)); moving a channel's start date re-registers it (the old job cancelled); a reminder counted in working days onto a closed day lands on the last open day before it." These are tested in `tests/check_cs98c_reminders.ts`, on a fixed clock (2027-01-20) with fake jobs and notifications:
* Registered once, with its key: `DW9 pass` (3 keyed jobs for earliest-complete) and its fail twin (a write that changes no channel queues and cancels nothing). For the latest submission date: `DW9 pass` (2027-03-22 after the run ends).
* Sample: `DW9 Sample` (the date shows `sample: true`, and no job is registered).
* Moved start date: `DW9 pass` (the 3 old jobs cancelled, the 3 new ones registered); moved back: `review p2 I3` (registered again, new keys).
* Closed day: `DW9 pass` (on the day of a closed Monday → Friday 2027-02-26 at 09:00 Toronto) and its fail twin (an open Monday keeps the date; a submitted file plans nothing).
* The handler: pass (the officer and the lead representative, once each, kind `corporate-submission-latest`, item the case); fail (a cancelled job's stale key tells nobody); fail (another firm's job tells nobody).

Mutation: api/src/case-delivery/corporate/recruitment-reminders.ts the Sample skip removed -> check_cs98c_reminders.ts fails (DW9 Sample FAIL, 13/14, exit 1)
Mutation: api/src/case-delivery/corporate/recruitment-reminders.ts sync's cancel removed -> check_cs98c_reminders.ts fails (3 DW9 FAILs, 11/14, exit 1)
Mutation: api/src/case-delivery/corporate/recruitment-reminders.ts the handler's stale check removed -> check_cs98c_reminders.ts fails (the stale job tells people; the check stops, 7/8, exit 1)
Mutation: api/src/case-delivery/corporate/recruitment-reminders.ts "earliest complete" planned only while RUNNING (round 1's code) -> check_cs98c_reminders.ts fails (review p2 I1 FAIL, 18/19, exit 1)
Mutation: api/src/case-delivery/corporate/recruitment-reminders.ts the re-plan job does nothing -> check_cs98c_reminders.ts fails (review p2 I2 FAIL, 18/19, exit 1)
Mutation: api/src/case-delivery/corporate/recruitment-reminders.ts the generation fixed at 0 -> check_cs98c_reminders.ts fails (review p2 I3 FAIL, 18/19, exit 1)

## Checks and results
* `tests/check_cs98c_reminders.ts` on the isolated copy (`rt_cs98c`, :4699): **19 passed, 0 failed, exit 0** after review round 1 (14/14 on 19ed364486).
* `tests/check_cs98c_recruitment.ts` on the same copy: **38/38**, unchanged.
* `tsc -p api/tsconfig.json --noEmit`: no error. `eslint` on the changed files: clean.
* Card: `api/src/MODULE.cases.rows/CS-98c.md` (part 2's entry points, no table, the test).
* Card unchanged: `ports/notifications.ts` and the web bell's word map each gain only the add-only lines their own headers ask consumers to add; no entry point, invariant, table or test of those modules changes.
* Size: about 400 changed lines on top of part 1, about 160 of them code.

## Deviations (said, not silent)
* **The report is still a download, not a stored case document** (part 1's Question 3, still open). A `case_document` row hangs on a person (`subject_id`) and a document type, and has no case. An LMIA file's employer has neither for this yet. I did not pick them silently.
* **The consistency check** (AG-17-32, the ad against the job) was done in part 1 (DW8). Its new file `consistency.ts` from the brief's touch list is not needed.
* **Recipients and offsets** are CS-DL1's (OFFICER and LEAD_REPRESENTATIVE; 7, 2, 0 working days at 09:00, Sample). The brief says lead times come "from CS-98r's table, or are Sample", and CS-98r's table has none.

* **Files opened before this PR, close and reopen** (review r1's questions). A file's reminders are planned at its next channel write, so a file with no write since this merges has none until then. Closing a file cancels nothing, but its jobs tell nobody, because the handler needs the file OPEN. A reopen re-arms at the next channel write; CS-DL1's reopen consumer does not cover these keys. A sweep, like CS-DL1's, would close both gaps. It is not here (it needs a bypass use), and Question 2 asks about it.

## Questions for the tech lead
1. Part 1's Question 3 (on #7083) still decides the report's storage. *Recommendation:* a follow-up row stores it through FilesPort under a corporate document type that CS-98s3a's checklist names, and keeps the download.
2. A sweep for recruitment reminders (files from before this PR, and a reopen), like CS-DL1's every 10 minutes on its own bypass use: a follow-up row, or add it to this PR? *Recommendation:* a follow-up row, soon. Main's advertising rows are cited, so files opened before this merge get no recruitment reminders until their next channel write.

## Review round 1 (reviewer on 19ed364486: Changes; answered on the next head)
Report: `qa/reviews/cs98c-part2-review-r1.md`.
* I1 (the "on the day" earliest-complete reminder was stale on its own day): fixed. "Earliest complete" is now planned while its date is today or later, whatever the run's state, unless expired or too short. Test: `review p2 I1` (the clock set to the day; the officer and lead representative told; the earlier offsets tell nobody late).
* I2 (latest-submission reminders were never armed for a planned end with no write): fixed. A cited channel with a planned end gets a re-plan job at 00:05, firm time, the day after the end. It re-plans and arms what the ended run gives. Test: `review p2 I2` (no write; the clock moved past the end; 3 latest reminders queued).
* I3 (a cancelled key can never be queued again, so a date moved back lost its reminders): fixed. Every key carries the file's channel-write count `g<n>` (its `lmia_file.channel_*` audit lines), so each channel write plans fresh keys. The handler rebuilds the count, so an old generation tells nobody. Test: `review p2 I3`.
* N1: "before" is now read in the write's own transaction, after the lock. A failure thrown outside SQL is logged and leaves the write alone. A failed SQL read there aborts the transaction, so the write answers 500 (round 2's Nit 1; the code comment overstates this).
* N2: `{ad: {}}` is now 400 NOTHING_TO_CHANGE (the check is on the columns written). Test: `review p2 N2`.
* N3: the job runner's mark is removed if `register()` fails, as in CS-DL1.
* The reviewer's questions are under Deviations and Question 2.

## Review round 2 (reviewer on 05458b78dd: Approve)
Report: `qa/reviews/cs98c-part2-review-r2.md`. All three round-1 Importants are fixed at the root, and no new Important. Three Nits are left open; changing code now would need another review round:
1. A failed SQL read of the "before" plan aborts the write's transaction (above). Fix later: build it from the facts already read under the lock.
2. A re-plan job that runs more than a day late counts as stale, so the latest-submission reminders wait for the next channel write. Fix later: let re-plan items skip the day check while their end is unchanged.
3. The generation count has no index to use. Fix later: add the firm to its filter, so the `(firm_id, at)` index applies.
The reviewer's questions: a failed sync after a commit leaves the file's jobs stale until the next channel write (logged); the I2 test has no Sample-channel twin (the code filters Sample channels out). Both go into Question 2's follow-up row, if the tech lead agrees.

## Fresh review on 528fe3b3cf (Approve), then part 1's fix merged in
Report: `qa/reviews/cs98c-part2-review-fresh.md` (Approve 528fe3b3cf; 0 Important, 2 Nits: a channel write after 09:00 on a reminder day re-sends that day's reminder, though the port marks the existing one unread and adds no row; and the card's key format leaves out `:g<n>` and the re-plan job). Since then, part 1 (#7083) took a fix for its second fresh review (a waiver names the applicants), and that branch is merged in here. This PR's own code is unchanged. On the merged head: `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **41/41**, `npm run typecheck` PASS (no new errors).

## Main merged (tech lead's ruling), with part 1's latest; one fix found by the suites
* Part 1's head de03b2f28c, which holds origin/main 05413e435c, is merged in with no conflict. The second fresh review approved 47edbc2285 (0 findings; its report is on the PR as a comment).
* Found while running the suites on the merged head: `check_cs98b_lmia_setup.ts` could not start. Its test app mounts the corporate feature without the job runner, and the reminders factory required `PlatformJobs`. Fixed in `features/case-corporate.ts`: the job runner is injected as optional, like the notification port, and without either nothing arms. The app itself provides both.
* On the isolated copy, merged head: `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **47/47**, `check_cs98b_lmia_setup.ts` **47/47**, `check_csdl1_deadlines.ts` **64/64**, `check_pf18np_port.ts` **11 passed, 0 failed**; `check-port-contracts.mjs` reports no FAIL; `npm run typecheck` PASS (no new errors); eslint clean.

## Third fresh review (reviewer on 4b0bc83a9f: Changes); answered on the next head (body only)
Report: posted on the PR as a comment. Its one Important was about this body, not the code. The body said PF-18n's adapter is not on main, so nothing arms. That was false: main binds the notification port to `CASE_DEADLINE_NOTIFICATIONS` and provides `PlatformJobs`. Fixed in "What could break" and in Question 2's reason. The job-runner fix, the merges (no hand resolution) and the suites (19/19, 47/47, 47/47, 64/64) were found sound. The reviewer also logged a pre-existing item: `features/case-deadlines.ts:2-3` makes the same out-of-date claim. That file is not part of this diff; it is left for a later row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJLKR3hD5fXSNsZSRr

## Part 1's fix and main merged in (the tech lead's ruling)
* Part 1's head 2c03d4953a is merged in. It fixes the fresh review's I1: a too-short run carries no dates. This PR plans "complete.<req>" only while the requirement is neither EXPIRED nor TOO_SHORT, and "latest.<req>" only while it is MINIMUM_MET or WINDOW_CLOSING, so no reminder rule changes. origin/main is merged in too: it adds qa records and one qa test, with no conflict.
* The fresh review of e064b9a646 approved it (0 Important, 3 Nits), and its line is in that hand-over comment.
* Checks on the merged head, isolated copy: `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **49/49**, `check_csdl1_deadlines.ts` **64/64**, `check_cs98b_lmia_setup.ts` **47/47**; `tools/check-port-contracts.mjs` 0 problems; `npm run typecheck` PASS (15 known, no new); `migration-slots.py check` PASS.

## Part 1's second fix merged in (bfccca3403)
* Part 1's head bfccca3403 is merged in. It answers the fresh review of 2c03d4953a: a run gives dates only if its record can reach the minimum, so an ad still posted but recorded to end short has no earliest-complete date. Here, that means it plans no "complete.<req>" reminder, which is right: that date never comes. No reminder code changes.
* Checks on the merged head, isolated copy: `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **51/51**, `check_csdl1_deadlines.ts` **64/64**, `check_cs98b_lmia_setup.ts` **47/47** (run on its own; one run while another copy was busy read 10/17 and was not counted); `tools/check-port-contracts.mjs` 0 problems; `npm run typecheck` PASS (15 known, no new).

## Round 3 (tech lead, Lead 4): part 1's head eee155f99d merged in; this PR's file on the firm-wall census
* Part 1's head eee155f99d is merged in, with no conflict. It brings main, part 1's CS-W3 census entry and the migration re-dated to `20261215110000_shared__cs98c_recruitment` (SQL unchanged). This PR adds no migration of its own (`migration-slots.py check`: PASS, one migration, part 1's).
* The CS-W3 census on this head named this PR's `case-delivery/corporate/recruitment-reminders.ts`: it queries case tables and was on no list. It is now on SETS_FIRM, beside CS-DL1's reminders sweep, because it has a queue entry (the job handler) and sets its job's firm (`withFirm`). The job reads the file by id and that firm, and the staff by `firmScope`. The team read (`caseTeamMember`) now names the firm as well. The plan and sync run inside the recruitment request after `reach()` proved the firm. `check_cs98c_reminders` DW9 fail already shows that a job whose firm is not the file's tells nobody. The census counts move to 84 files and 14 SETS_FIRM.
* Checks on fresh isolated copies:
  * `check_csw3_firm_scope.ts` **166/166**; its planted-file fail case still fails the census.
  * `check_csw4_walls.ts` **65 passed, 0 failed**.
  * `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **53/53**, `check_csdl1_deadlines.ts` **64/64**, `check_cs98b_lmia_setup.ts` **47/47**.
  * `prisma migrate status`: up to date.
  * `tools/check-port-contracts.mjs`: 0 problems. `npm run typecheck`: PASS (15 known, no new). eslint on the changed files: clean.

## Round 4 (tech lead, Lead 4): part 1's guarded migration merged in
* CI's parts (22) was red for the same reason as #7083's parts (6). PF-8b F7's `check_pf8b_f7_data_walls.ts` failed on part 1's migration (the key and CHECK on the walled `corp_recruitment_channel` were not in a guarded DO block). This PR has no fix of its own: part 1's fixed head c54a2b7b80 is merged in, with no conflict.
* Checks on the merged head: `check_pf8b_f7_data_walls.ts` **17/17**. On a fresh isolated copy: `check_cs98c_reminders.ts` **19/19**, `check_csdl1_deadlines.ts` **64/64**, `check_cs98c_recruitment.ts` **53/53**, `check_cs98b_lmia_setup.ts` **47/47**, and `prisma migrate status` up to date. migration-slots PASS (one migration, part 1's).
* Line 2 of this body now points at `git diff <#7083's head>...HEAD`, instead of the old commit (the last fresh review's Nit 2).

## Round 5 (tech lead, Lead 4): part 1's re-dated migration merged in
* Part 1's head 81c2245926 is merged in, with no conflict. It re-dates the migration to `20261216010000_shared__cs98c_recruitment`, after main's newest (`20261215230000`), with the SQL unchanged. This PR has no migration or code change of its own (migration-slots PASS). On a fresh isolated copy: `prisma migrate status` is up to date, `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **53/53**.
* origin/main is merged in again (round 5): #7032's card dispute and refund notifications landed on the same lines of `ports/notifications.ts`'s kind-to-group map. Resolved by hand, keeping all four entries: this PR's two `MY_DEADLINES` kinds and #7032's two `PAYMENTS` kinds. The web words (`contract.ts`) merged on their own. On a fresh isolated copy: `check_pf18a_notifications.ts` **72/0**, `check_pf18n_notifications.ts` **34/0**, `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **53/53**, `check_csdl1_deadlines.ts` **64/64**, and `prisma migrate status` up to date. typecheck PASS (15 known), eslint clean, port contracts 0 problems, migration-slots PASS.

## After #7083 merged (16 Dec, 04:25 IST)
* pr-rules failed after #7083 merged. The cause was history, not code: this branch had merged main separately from #7083, so the PR had two merge bases with main. The check picked #7083's head, which lacks main's `20261215230000_client-money__connect_disputes_refunds`. Measured from there, the PR seemed to add that migration ("REFUSED … already on main and changed here"; "FAIL migration slots: 0 new migration(s)").
* origin/main (29954e1ea4, with #7083) is merged in, with no conflict. The PR now has one merge base, adds no migration (migration-slots PASS, 0 new), and its diff against main is part 2's own 13 files. No re-date was needed: part 1's migration is on main.
* On a fresh isolated copy: `prisma migrate status` up to date, `check_cs98c_reminders.ts` **19/19**, `check_cs98c_recruitment.ts` **53/53**, `check_csdl1_deadlines.ts` **64/64**, `check_pf18a_notifications.ts` **72/0**. typecheck PASS (15 known).
