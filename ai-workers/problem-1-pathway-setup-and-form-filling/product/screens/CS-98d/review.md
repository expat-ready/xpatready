# CS-98d part 1 review, round 1: submitting an LMIA file and recording its decision (API only)

Commit `a072cfc129b0bf7eb83c3a550f572f6cc427ddf9`, branch `claude/runtime-cs98d-decision`. Read under root `REVIEW.md` as a **risky PR**: it touches permissions (agent/case:submit and agent/case:record-decision). I checked it against the brief (`night/briefs/2026-12-19-2.md`, PR 1), the CS-98d backlog row, AG-17-35/-36/-39/-85/-86/-89, BR-9 (approved positions never more than requested) and AG-17 §6.A and §6.B.

**2 Important, 2 Nit, 0 Pre-existing**

## Runs (isolated copy on port 4431, database `xr_studio_rt_cs98d`; never :4400; US$0)
* `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: **31/31 passed**.
* Regression suites from the brief's "Done when": `check_cs98b_lmia_setup.ts` 49/49, `check_cs98c_recruitment.ts` 55/55, `check_csc1_close.ts` 55 passed, 0 failed.
* Race and break-it probes (scratch scripts, not committed): see I1. Journey test: `journey-test-reviewer-2026-12-19.md`, which scores **7/8 applicable (8.8 of 10 scaled)**.

## Important
**I1. A decision or a submission at the same moment as a Withdraw: both succeed.** Bug class: **stale read before the lock (A622)**.
`api/src/case-delivery/corporate/decision.ts:130` reads the case row, including `status`, *before* the row lock at `:132`. `submit` (`:174`) and `decide` (`:212`) then check that stale `c.status`. The comment at `:125-126` ("The lock comes before every read of the file's state") is not true for `status`. While `case-close.ts`'s withdraw holds the lock, the decision request reads OPEN, waits, takes the lock after the withdraw commits, and still sees OPEN. The `ALREADY_DECIDED` check looks only at `kind = DECISION`, so a WITHDRAWAL row does not stop it.
Reproduced on the copy. I fired a Withdraw and a Refused decision at once on a freshly submitted file: **12 of 12 runs gave 200 and 201**. Each file ended `CLOSED`/`WITHDRAWN` with both a WITHDRAWAL row and a REFUSED DECISION row. I fired a Withdraw and a Submit at once on a fresh file: **6 of 6 runs both succeeded**, so a withdrawn, closed file got a submitted filing and filing record. This breaks AG-17-89 and AG-7-50 (withdraw only *before* the decision). The new check's "two decisions at the same moment" test passes only because the second request re-reads `case_decision` after the lock.
Fix: check the status read after the lock (`f.case.status` from `factsOf`, which runs after `:132`), or take the `for update` before the scoped `findFirst`. Then add a pass and a fail to the check: a Withdraw raced against a Refused decision, and against a Submit. Exactly one may succeed.

**I2. The case page's general Decision panel offers a decision on an LMIA file that its route always refuses.** Bug class: **view flag out of step with its route**.
Before this PR an LMIA file had no filing, so `GET /runtime/cases/:id/decisions` offered nothing. Now Submit writes a filing (`decision.ts:187-190`). The general view at `api/src/case-close.ts:138` lists it in `can.decide`, yet the same file's `POST …/decisions` is refused by the new `beforeDecide` hook (`case-close.ts:164`, 409 USE_LMIA_DECISION). The view's own contract (`case-close.ts:102`: "the same checks as decide/withdraw/close/reopen below, made here once so the screen holds no copy") is broken. `web/src/runtime/cases.tsx:648` mounts `CaseDecisionPanel` for every case, and `case-decision.tsx:158` shows a Decide control whenever `can.decide` includes the filing.
Reproduced: on a submitted LMIA file the view answered `{"decide":["<filingId>"],"withdraw":false,"close":true,…}`.
Fix: let the hook registry answer the view too. For example, add a `decidesElsewhere(tx, caseId)` hook that empties `can.decide`, or have the view run the same `beforeDecide` predicate. Add one assertion to the new check: the general view of a submitted LMIA file has `can.decide: []`.

## Nit
**N1.** `decision.ts:164`: `can.withdraw` adds `!withdrawn` (any WITHDRAWAL row ever). On a reopened, withdrawn file the read says false, but case-close's withdraw route counts only DECISION rows and would accept. Bug class: view flag out of step with its route. Fix: drop `!withdrawn`. `open && !d` is the route's rule.
**N2.** `decision.ts:229`: the refusal names the count of positions still waiting as "requested". After a withdraw and reopen it reads "this file requested 0" on a 4-position file. Fix: say "N positions are still waiting for a decision" when that count differs from `positionsRequested`.

## The builder's design choices
1. **One filing on the principal, in a one-filing FAMILY group, with its filing record, at Submit (no migration).** Accepted. It reuses the case side's records, as the row asks. `case-prepare.ts:180` writes nothing for a combination with no filing rule, so there is no clash with `submission_group_one_family` today (no real corporate combination exists on the copy to say more).
2. **`signOffOf` returns null, so every Submit asks the one confirmation.** Accepted. It meets AG-17-35 and AG17-D46 (one confirmation, never a CRITICAL), and the signed-off path is left to CS-98s3b, which waits on this PR. The signed-off path has no test yet (Q3).
3. **The decision does not close the file.** Accepted. It is right by AG-17 §6.A (Decision → After decision → Closed); `case.closed` is written once by withdraw (WITHDRAWAL) or close (DECISION), and this is tested.
4. **On close: REQUESTED* → NOT_APPROVED (worker unlinked), APPROVED/WORKER_ASSIGNED → LAPSED, CASE_LINKED/WORKING untouched.** Accepted for this PR. It matches AG-17-85 and AG-17-86 and keeps AG17-D63's dated reminders. Whether CASE_LINKED and WORKING count as "still-open" is Q2.
5. **Approving a REQUESTED_WITH_WORKER position gives WORKER_ASSIGNED.** Accepted. §6.B says exactly this (RequestedWithWorker → WorkerAssigned), and the requirements come before the row's shorter wording. The PR body should say so (never deviate silently).
6. **`caseCloseHooks` in `case-close.ts` (outside the brief's touch list).** Accepted. AG-17-86's lapse has to run inside the existing close and withdraw transactions, and the hook keeps `case-close.ts` free of corporate code. The PR body must name this deviation.

## Permissions (risky-PR reading)
No new key. Submit uses `agent/case:submit` and the decision uses `agent/case:record-decision`; both refuse a Case Officer with 403, as Withdraw does through case-close. The read uses `agent/case:show`. The firm comes from the session (`ctx.firmId` and `caseScopeWhere`), and firm B gets 404 on submit and on the read. No number is typed into the code: the outcomes are the Sample list and the response carries `sample: true`. The review judgement rules (12: every file in the diff belongs to the row; 80: no account, key or purchase): no breach.

## Questions for the tech lead (left-out work, P-582)
* **Q1. Reopening an LMIA file.** The existing reopen route reopens a withdrawn or closed LMIA file, but its positions stay Not approved or Lapsed (terminal in §6.B). Such a file can be submitted again and never approved. AG-17 §6.A has no reopen except AG-17-88's "a closed file is reopened first". Should reopen be refused for LMIA files, or restore positions? This needs a row.
* **Q2.** Should AG-17-86 "every still-open position" include CASE_LINKED and WORKING? The PR leaves them for CS-98e's lapse rules (AG-17-50, -51).
* **Q3.** AG-17-88's decision correction (AG-7-58) is now refused on both routes (ALREADY_DECIDED, USE_LMIA_DECISION). Which row builds it? The signed-off Submit path also needs its test in CS-98s3b.

**Not checked:** CI on the PR (the PR is not open; held until Sun 20 Dec 20:00 IST); the breaker's pass. No screen is in scope.

Verdict: Changes a072cfc129b0bf7eb83c3a550f572f6cc427ddf9

---

# Round 2 (diff only: `git diff a072cfc..f7885bd`)

Commit `f7885bd63b3ed01f9f095c3304886de8c6862b81`. Under root `REVIEW.md` §6.2 I read only the diff since round 1: `case-close.ts`, `corporate/decision.ts` and `tests/check_cs98d_lmia_decision.ts`. The records in the diff (break report, journey report, this file) are skipped (§2). This is still a **risky PR** (permissions).

**0 Important, 1 Nit, 0 Pre-existing**

## Runs (isolated copy on port 4431, database `xr_studio_rt_cs98d`; never :4400; US$0)
* `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: **40/40 passed**.
* `tests/check_csc1_close.ts` (its own scratch database): **55 passed, 0 failed**. The swap from `beforeDecide` to `ownDecision` does not break the general close, decision or reopen routes.
* Journey: the diff changes no screen. The round-1 journey report (`journey-test-reviewer-2026-12-19.md`, **8.8 of 10**) stands. The only effect a user can see is that the case page's general Decision panel no longer offers Decide on an LMIA file, and the I2 assertions prove that through the panel's own read.

## Round-1 findings
* **I1 (stale status before the lock): fixed, root cause.** `decision.ts:130` now takes `for update` on the case row (id and firm) before the scoped `findFirst` and before `factsOf`. `submit` (`:177`) and `decide` (`:215`) check `f.case.status`, which is read after the lock. So the comment "the lock comes before every read" is now true.
  * The new tests hold case-close's withdraw open for 1.5 s through its `beforeCommit` seam (`case-close.ts:86`). That withdraw takes its own `for update` at `:65`, before the seam.
  * The tests are real regression tests. On a072cfc the decision and the submit would have read OPEN during the hold and then written (201), so "review r1 I1 / break M1 fail" and "break M1 fail: a submit …" fail without the fix. On f7885bd both give 409 CASE_CLOSED, with no decision row, filing or filing record.
  * Taking the lock before the CS-K3 (case visibility) scope check is safe: an officer outside the scope gets 404 and the transaction rolls back. case-close's own lock at `:65` does the same.
* **I2 (general panel offers a decision its route refuses): fixed, root cause.** A single predicate, `caseCloseHooks.ownDecision`, now drives both the general decide route (`case-close.ts:167`, 409 USE_LMIA_DECISION) and the view's `can.decide` (`:141`). The registration is at `decision.ts:105`, so the flag and the route can no longer drift apart. Proved by "review r1 I2 pass" (a decided LMIA file) and "review r1 I2 fail" (an open file, reopened, with a submitted filing): the run showed `can.decide: []` in both.
* **N1: fixed.** `can.withdraw = open && !d` (`decision.ts:166`) matches case-close's rule. The new test shows `withdraw: true, withdrawals: 1` on a reopened, withdrawn file.
* **N2: fixed.** The message now separates positions waiting from positions requested ("only 0 of this file's 4 requested positions are waiting"). Tested.
* Breaker items fixed in the diff, all checked: S4 (DECIDED_IN_FUTURE against the firm's day, `:219-220`, tested), C1 (ids lower-cased, tested with an upper-case id: 201), C3 (an explicit APPROVED branch, and anything else is 409 OUTCOME_NOT_HANDLED). The check's `today` moved one UTC day back. That is correct: a date can never be after the firm's day in any time zone, so the new refusal cannot turn the existing tests flaky.

## Nit
**N3.** `tests/check_cs98d_lmia_decision.ts:223`: the check labelled "review r1 I2 fail" asserts a passing state (an empty `can.decide` on an open file with a submitted filing). The 409 on `sub2` is ALREADY_SUBMITTED, a set-up fact rather than a refusal under test. Bug class: test label mismatch. Fix: rename it "review r1 I2 pass (open, submitted)". The real fail case, the general POST refused with USE_LMIA_DECISION, is already covered by round 1's check.

## Permissions (risky-PR reading)
The diff adds no key and changes no permission check. The new lock is scoped to the session's firm (`firm_id = ctx.firmId`). `ownerOf` reads only `corp_job` by case id, after the firm-scoped case read. Every Important from round 1 is fixed (§5).

## Questions for the tech lead (left open by the builder, P-582; not findings of this PR)
S1 (the case's general withdraw and close check the firm, not CS-K3 visibility; pre-existing on the general routes), S2/S3 and Q1 (reopening an LMIA file leaves its positions Not approved or Lapsed), Q2 (CASE_LINKED and WORKING on close) and Q3 (decision correction, AG-17-88) each still need a row from the Lead. In the run, the reopened R2 file shows `can.decide: true` on the LMIA read with 0 positions waiting, and it can only end in a refusal. That is the Q1 symptom, not something the diff added.

Verdict: Approve f7885bd63b3ed01f9f095c3304886de8c6862b81

## Part 2, round 1 (87e4414c)

Commit `87e4414c8a3a7d2dfc49b39c7745d6257a951faa`, branch `claude/runtime-cs98d-after`. I read only `git diff 64319841..87e4414c8a`, which is PR 2 on top of PR 1's head. Files: `corporate/after.ts`, `after-checks.ts`, `summary.ts`, `routes.ts`, `features/case-corporate.ts`, the part 2 block of `tests/check_cs98d_lmia_decision.ts`, `MODULE.cases.rows/CS-98d.md` and `screens/CS-98d/questions-pr2.md`. I treat this PR as risky: it adds new permission-gated routes, and the brief names money. So every Important below must be fixed, or closed with a one-line reason, before Approve (REVIEW.md §5).

**4 Important, 3 Nit, 0 Pre-existing**

### Runs (isolated copy on port 4431, database `xr_studio_rt_cs98d`; never :4400; US$0)
* `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: one clean run gave **63/63 passed**. I ran an unchanged scratch copy, with only the failure detail widened.
  * The first run gave 61/63. Later runs failed from the first check with 401 `SIGNED_IN_ELSEWHERE`.
  * The cause was another `run-suites.sh --only check_cs98b… check_cs98d…` process running on the same copy at the same time. It signs in the same Sample users, so each run's sessions knocked out the other's.
  * This is the environment, not the code. Do not run two suites on one copy at once.
* The census `bash tests/fixtures/csw3/csw3-spike.sh census` now lists **88** case-side files. `api/src/case-delivery/corporate/after.ts` is new on that list (see I1).
* Journey: not run. The diff has no `web/` file and no screen (the brief says API only).

### Findings
**I1 (Important; bug class: firm-wall census not updated).** `after.ts` queries case tables, and its job entry `ValidityReminders.run` (`after.ts:121-139`) runs outside a request, under `withFirm`.
* The CS-W3 census in `tests/check_csw3_firm_scope.ts` (the check that every case-side file names its firm) is not updated:
  * `after.ts` is not on PROVEN or SETS_FIRM (`:1298`).
  * The count is still `now.length === 87` (`:1312`).
* `check_csw3_firm_scope` therefore fails on this head. It runs nightly and in every merge-queue batch (`product/tools/risk-suites.tsv`), so this PR's own suites will not show the failure.
* Fix: add a `"case-delivery/corporate/after"` entry to SETS_FIRM, written the way `recruitment-reminders` is. It should say the job runs in its job's firm, reads the file by id and that firm, and that `check_cs98d` proves another firm's job tells nobody. Raise the count to 88 and add the clause "88 with CS-98d part 2's after".
* A test for that last claim does not exist yet: add a job whose `firmId` is firm B, expecting 0 told.

**I2 (Important; bug class: stale waiver covers a new fact).** `after-checks.ts:26-27`: NO_CHANNEL_ACTIVE (the "no channel posted after submission" MAJOR) has a fingerprint of `{requirements, sample}` only.
* The good part: an acknowledgement holds day after day while the same lapse lasts. Nothing in the detail moves with today.
* The problem: the same acknowledgement also covers every later lapse. Suppose staff acknowledge lapse 1 with a reason, then post the channel again, then let it lapse again a month later. The new lapse comes back as already passed, and AG-17-38's MAJOR is never shown open again.
* `advertising-clock.ts:160` takes the opposite rule ("a waiver never covers another applicant").
* Fix: put each missing requirement's latest channel end date (null when none was ever posted) into the detail. It does not change while one lapse lasts, and it changes on a new lapse.
* Test: acknowledge, read again (still passed), post again and end it, read again (open).

**I3 (Important; bug class: claim the tests do not prove).** Three behaviours the PR states have no test that would fail without them:
* (a) `after-checks.ts:61`: "a Sample row arms no reminder". No fixture has a Sample validity row. G has no validity row at all.
* (b) `after.ts:224-227`: "a retry … answers the same new file and the link is written once". `:369` only replays after the link exists. Nothing covers a crash between `openFile` and the link transaction (`:246` → `:248`): new file opened, no link, then a retry. Run the link transaction through a seam that throws once, as `CorporateAfter.beforeCommit` allows, then retry and expect one file and one link.
* (c) The NO_CHANNEL_ACTIVE acknowledgement holds on a later read (the brief's "a pass must hold"). Nothing acknowledges it. `:311` only re-posts the channel.

Fix: one pass-and-fail pair for each.

**I4 (Important; bug class: left-out work not named, REVIEW.md §1, P-582).** AG-17-41 says "Copy from a previous LMIA" copies "job details, positions, answers, employer documents".
* `after.ts:240-245` copies job details and the number of positions only, and its header (`:6`) narrows the requirement to that without saying so.
* `questions-pr2.md` does not name answers or employer documents.
* Fix: add a Question for the tech lead 4 naming the two left-out parts, or copy them.

**N1 (Nit; bug class: idempotency key too wide).** `after.ts:245`: the default key is `reapply:<earlier id>`.
* Take a second Re-apply from the same refused file, for example after the first new file was itself withdrawn, or one sent with different `job` fields. It silently answers the first new file (`created: false`).
* The reason: `createCase`'s fingerprint holds the combination, client, client actor and name, not the job.
* Meanwhile `GET …/after` still shows `reapply.can: true` on the earlier file.
* Fix: return 409 when the default key replays a file that is now closed, or include the job in the key. At the least, show `reappliedAs` in `can`/`why`.

**N2 (Nit; bug class: check in the wrong branch).** `after.ts:235-236`: STREAM_NOT_RELEASED ("cannot be copied") is checked even when `copyFromPrevious` is false and the body's `job` names its own combination. Move it inside the copy branch.

**N3 (Nit; bug class: two clocks).** `after.ts:167`: `view` reads the validity state with `new Date()`, while `ValidityReminders` uses RECRUITMENT_CLOCK, which is the demo clock under `CLOCK_FIXTURE=on`. On a local copy started with the fixture, the clock shown and the reminders disagree. PR 1's `decision.ts` does the same, so this only keeps an existing pattern.

### Choices the caller asked me to judge
* **Reusing NOTIFICATION_KIND.CASE_MILESTONE_DEADLINE:** acceptable. A new kind needs a `web/` label, which the brief forbids. Note it in the row's card or PR as an X-row, so the validity reminder gets its own kind and label later.
* **Re-apply in two transactions:** the order is right.
  * `createCase` takes the firm's advisory lock and replays an existing key, so two clicks make one file.
  * The link transaction locks the new case row, checks whether the link exists, and the database's `@@unique([fromCaseId, toCaseId, kind])` backs that up.
  * After a crash, a retry with the default key replays and writes the missing link.
  * The remaining gaps are I3(b), which is a test, and N1.
  * A caller-supplied key that changes between attempts would still make a second file. That is the caller's choice.
* **Keys:** fine. agent/case:submit for officer contact (US-22 groups it with the submission), agent/case:create for Re-apply (it opens a file), agent/case:show for the read. Tested: 403 for the Case Officer, 404 for firm B on contact and Re-apply.
* **ValidityReminders.run stale checks:** sound. Each run checks:
  * the payload, and the job's firm against the case's firm;
  * that today's `planOf` still gives this exact key: open file, latest DECISION approved, same decision id, same end date, same run time in the firm's zone;
  * that the day has not passed.
  * Closed, corrected and re-dated files tell nobody (tested for closed). A job that runs after reopen still fires if the key still stands, which is correct.
* **Dates:**
  * `addMonths` uses UTC calendar arithmetic, clamps the day to the month's end (31 Jan + 1 → 28/29 Feb) and handles year roll-over.
  * Reminder days are `addDays(endsOn, -n)` on calendar dates, then `zonedInstant(day, REMINDER_TIME, zone)`.
  * `today` is the firm's day from `deadlineDay`.
  * `@db.Date` values are read as UTC days. Nothing found.
* **Effect on PR 1:**
  * `decide` is unchanged. The route arms reminders only after the decision commits, and a failure is logged without undoing the decision.
  * The new SUBMITTED item `advertising_kept` and the officer item's DONE-after-decision do not feed `computedStep` once the file is submitted (`step.ts` uses recorded events from submission on).
  * The Set-up warnings item excludes AFTER_CODES.
  * PR 1's 40 checks still pass in the 63/63 run.

### The builder's questions (questions-pr2.md)
* Q1 (fee table) and Q3 (root-cause column) are right. CS-98r's rule file has no fee table, and no column holds the root cause. Each needs a migration, so stopping was the brief's rule.
* Q2 (a separate `ClientMoneyFeeOfferPort`) follows the port file's own rule on new needs. It touches the money lane's shared file, so asking is right.
* Add the copy gap from I4.
* Also worth asking: AG-17-37 asks for "a dated task for the file owner". It is met only by the summary's "Answer the officer" item, owned by STAFF, with no person named and no notification. Is that enough, or does it need a case task for the owner?

Verdict: Changes 87e4414c8a3a7d2dfc49b39c7745d6257a951faa

## Part 2, round 2 (dbeb16df)

Commit `dbeb16df153d5126b7d0630b274d0ebee75943ec`, branch `claude/runtime-cs98d-after`. Under root `REVIEW.md` §round 2 I read only `git diff 87e4414c8a..dbeb16df15`. Files: `corporate/after.ts`, `after-checks.ts`, `routes.ts`, `tests/check_cs98d_lmia_decision.ts`, `tests/check_csw3_firm_scope.ts` and `questions-pr2.md`. I skipped the records in the diff (break report, this file). This is still a **risky PR**, because it adds permission-gated routes.

**1 Important, 0 Nit, 0 Pre-existing**

### Runs (isolated copy on port 4431, database `xr_studio_rt_cs98d`; never :4400; US$0)
* `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: **72/72 passed** in one clean run. Nothing else was using port 4431. The other `check_cs98d` processes belonged to the suite run on its own ports.
* Census `tests/fixtures/csw3/csw3-spike.sh census`: **88** files. This matches `now.length === 88` and SETS_FIRM 15 in `check_csw3_firm_scope.ts`.
* Journey: not run. The diff has no `web/` file and no screen.

### Round-1 findings
* **I1 (firm-wall census): fixed.**
  * `check_csw3_firm_scope.ts:1298` puts `case-delivery/corporate/after` on SETS_FIRM. The count is 88 and SETS_FIRM is 15, with the history clause added.
  * `check_cs98d…:378-379` runs the same reminder job with firm B's id and expects 0 told. This test can catch a real failure, for two reasons. `ValidityReminders.run` (`after.ts:121-146`) does not skip a key it has already sent, and the fixed clock is still at `first.runAt`. So without the `firmId` filter on the case read, the run would tell the team a second time.
* **I2 (stale waiver): fixed.**
  * `after-checks.ts:27-31`: the fingerprint now holds `{requirement, lastEnd}` for each missing requirement.
  * `check_cs98d…:313-324` runs the sequence: acknowledge, read again (same fingerprint, passed), post again (no warning), end again (open, new fingerprint).
* **I3 (claims without tests): fixed.**
  * (a) `check_cs98d…:344-346` gives the pure `validityOf` a Sample row: the end date is set, there are no reminders, and the words say so.
  * (b) `check_cs98d…:399-409` makes the second `run` transaction throw. That is the link transaction, because `beforeCommit` runs in each `run`, at `after.ts:153`. The request gets 500, the new file is opened and has no link. The retry answers the same file and writes one link.
  * (c) Covered by the I2 test above.
* **I4 (left-out copy parts): answered.** `questions-pr2.md`, Question for the tech lead 4, names the questionnaire answers and the employer documents. The `after.ts:79-82` header now points to it.
* **N1 (key too wide): changed, but the change brings in I1 below.**
* **N2 (check in the wrong branch): fixed** at `after.ts:241-242`.
* **N3 (two clocks): kept as a Note** in `questions-pr2.md`. Accepted, since it is the same pattern as part 1.
* **The breaker's findings:**
  * S1: fixed at `routes.ts:91`, test at `:419-422`.
  * S2: fixed at `after.ts:221-223`, test at `:417-418`. I checked that `case-close.ts:221` writes `EVENT.CASE_REOPENED` to `module_event` with the stored id as `subjectId`.
  * S3: fixed at `after.ts:112-115`, test at `:415-416`.
  * C2: fixed. `retiredAt: null`; I checked the field exists at `pathways.prisma:85`.
  * C4: fixed (`after.ts:57`).
  * C3 and C5: Notes. C1 and C6: left as they are, which is the breaker's call.
* **Question for the tech lead 5 (officer task) and Question 6 (fee step):** worded right, and both are for the tech lead.

### Findings (only in this diff)
**I1 (Important; bug class: idempotency lost on retry, which brings back a duplicate; root cause).** `after.ts:98` and `:109`: the default key is now `reapply:<id>:<links + 1>`, and the link count is read before opening.
* Suppose a keyless Re-apply finishes (file and link are both committed) and its answer is lost. The retry, with the same body and no key, then reads `done = 1`, builds the key `reapply:<id>:2` and opens a **second live file** from one refusal.
* The header at `after.ts:79-80` claims the opposite: "a retry after a lost answer … answers the same new file". That holds only for a crash before the link.
* The new test `check_cs98d…:410-414` ("a later Re-apply from J opens a second new file") is exactly this retry. It makes a keyless repeat open another file, and nothing marks it as later rather than repeated.
* Round 1's default `reapply:<id>` was safe here. N1 was a Nit, and its fix now makes a duplicate client file on an ordinary network retry.
* Fix: make the default key change only when the earlier re-application can no longer be the answer. For example, `reapply:<id>:<count of REAPPLICATION_OF files to this file that are closed> + 1`: a lost-answer retry, while the new file is open, replays it, and once that file is withdrawn or closed a new Re-apply opens another. Alternatively, have the route require a caller `idempotencyKey`, and keep `reapply:<id>` as the no-key default. Correct the header comment either way.
* Test:
  * a keyless Re-apply, then the same request again: same file, one link, no new case;
  * close the new file, then a keyless Re-apply: a second file and two links (the current `:410-414` test, moved after a close).

### Verdict
Every round-1 Important (I1 to I3 fixed, I4 answered) and the breaker's S1 to S3 are closed. Under REVIEW.md §5 (risky PR), the new I1 above is open and comes from this diff. After round 2 an open Important is a Block, and the tech lead decides (no round 3 without the `Lead allows round 3:` line).

To fix: I1 (the default Re-apply key must replay a finished re-application on retry; correct the header comment; the two tests above).

Verdict: Block dbeb16df153d5126b7d0630b274d0ebee75943ec
