# Review round 1: SA1B-KEYDATES (runtime, API only)

Branch `claude/runtime-sa1b-keydates`, head `1ed18a4a1e26dd5cfa9e39f28c811b79f220cdfb`, diff against `origin/main` base `1ddfa8c570`. This is a full round-1 review under root `REVIEW.md`. It is not a risky PR (§5): it changes no money, permissions, schema, migration or CI.

**Summary: 1 Important, 2 Nit, 0 Pre-existing**

## What I checked and ran
* I read the whole diff: `contracts/milestones.ts`, `case-deadlines/milestones.ts`, `case-deadlines/reminders.ts`, `features/case-milestones.ts`, the new `features/case-status-expiry.ts`, the new `tests/check_sa1b_keydates.ts` and the two MODULE row files.
* I read every other reader of `case_milestone` and `milestoneRemindersOf` on the branch:
  * `case-stages.ts:140` (`openMilestoneDeadlines`)
  * `case-deadlines/at-risk.ts:99`
  * `features/case-at-risk.ts`
  * `case-queue.ts:38`
  * `platform/notifications/store.ts:95`
  * `case-export/exporter.ts:50`
  * `web/src/runtime/milestones.tsx`
  * `web/src/modules/platform/home/contract.ts`
* I checked the source: SA-01B v2.8, SA-1B-233 rule 4 and rule 5's example (`…/SA-01B-content-pack-configurator_v2.8_2026-11-19.md`, lines ~4232-4236). It says "Staff reminders for a `STATUS` date: 30, 15, 7 and 2 days before", and its example gives Tue 15 Dec 2026, Wed 30 Dec 2026, Thu 7 Jan 2027 and Tue 12 Jan 2027, with a closed day moving to the open day before. The code and K1 match it. The offsets are labelled Sample with that source (AGENTS rule 4 / P-170, immigration values from official sources or labelled Sample).
* Runs (scratch databases on 127.0.0.1:54329, US$0, no model call):
  * `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa1b_keydates.ts`: **18/18 passed, exit 0**.
  * `… studio/tests/check_csdl3_milestones.ts`: **43/43 passed, exit 0**.
  * `… studio/tests/check_csdl3_milestones_browser.ts` with no arguments: exit 1, `database "xr_studio_csdl3b" does not exist`. The check needs a running copy and its database (port and database arguments), which I did not start; walk j_77 is the same. Both files are unchanged in the diff (`git diff --stat` shows no change to `*csdl3*` or `j_77`). I did not re-run the builder's 22/22 and 76/76 on `rt_kd`:4781.
* **Journey score: not applicable.** This row is API only, with no new screen, so the journey-test skill has no journey to walk. The one screen effect is finding I1 below.

## Points checked and found right
* **Reminder plan per key, in every caller.** The key is passed in all six callers:
  * arming: `reminders.ts:91`
  * the steps read: `:100-101`
  * cancel on close: `:116`
  * cancel on step cancel: `:127/134`
  * job staleness: `:220`
  * the view: `case-milestones.ts:67`

  Other keys keep plan.ts's `[7, 2, 0]` working-day offsets, so their waiting jobs keep the same keys (no orphaned jobs). Status reminders use calendar days (`daysBefore`), then `countBack(…, 0, cal)`, which walks back to the last open day and never goes later (`working-days.ts:130-134`). The job key includes the step id and the offset, so status and stage jobs cannot collide.
* **Firm walls.** `caseOf` locks `runtime_case … and firm_key = ctx.firmKey for update` (404 otherwise). The decision is read with `caseId: c.id, firmId: c.firmId, kind: "DECISION"`, so another firm's decision on your own case is 404 (K6). Jobs carry `c.firmId` (K6 pass).
* **Superseded decision.** `later` counts the same filing's DECISION rows with `recordedAt >` or (equal and `id >`). This matches how the case reads its latest decision (`case-close.ts:104`, `orderBy [{recordedAt: desc}, {id: desc}]`).
* **Locking.** The write runs in one transaction under the case row's `FOR UPDATE`. `CaseClose.decide` takes the same row lock (`case-close.ts:55`) before writing a decision. So a correction to Refused cannot commit between the outcome check and the insert, and two status-expiry posts serialise into one row and one 409 `STATUS_EXPIRY_EXISTS`. There is no stale read here (A622, acting on a value another request may have changed).
* **Today / 422.** `today` comes from `deadlineDay(tx, clock, c.firmKey)`, the firm-zone helper the stage deadlines use. "Before today" is 422 and today itself is accepted. See Nit N1 for the test.
* **Other readers.** `openMilestoneDeadlines` shows the status expiry beside the stage deadline with the right words (`wordsOf`). The generic record route still refuses the key (K0 fail). Audit and event lines carry ids and codes only (K8 fail, DW7). Notifications use the generic "A government step is due". See the Questions for the at-risk mark and the queue order.
* **Test lines.** The builder's mutation of ignoring the key (10/18 fail) matches my reading:
  * K1 proves the arm path and the view.
  * K2 proves the job staleness path: the job would be dropped as stale if the handler planned without the key.
  * K8 proves the step-cancel path.
  * K5 proves refusal and the superseded check. K6 proves both 404s. K4 proves the past-date 422.

## Findings

### I1 (Important): the case's government steps panel would label status-expiry reminders "30 working days before"
* **Where:** `prototype/studio/web/src/runtime/milestones.tsx:52` (`offsetWords`), used at `:149`. The cause is in this diff: `api/src/features/case-milestones.ts:67` now returns offsets 30/15/7/2 for `status_expiry` rows, and `contracts/milestones.ts:107` (`reminders: { offset; day }[]`) carries no unit.
* **Bug class:** wrong data shown (a unit lost across the contract).
* **What happens:** the PR says the step "is listed, cancelled and reminded like every other government step". `GET …/milestones` returns the new row, and the existing panel draws every row with `offsetWords`. That always says `${o} working days before`. Staff on the case screen would read, for the requirement's own example, "Tue 15 Dec 2026 (30 working days before), Wed 30 Dec 2026 (15 working days before), …". These are calendar days, so the wording is wrong. The row is "API only", but the screen that shows these rows is already on main, so a date recorded through the new route reaches staff with false words.
* **Fix:**
  1. Carry the unit in the view, for example `reminders: { offset, day, unit: "days" | "working days" }`, or a row-level `calendarDays: true` set in `view()` from `milestoneRemindersOf`'s key.
  2. Make `offsetWords` read it ("30 days before").
  3. Add a pass and a fail line to `check_sa1b_keydates.ts` on the view's unit (status row: calendar; biometrics row: working).
  4. Add an assertion where the panel's words are tested (the CS-DL3 browser check, or a pure-function line on `offsetWords`).

  If the lane wants to keep the web out of this PR, the alternative is to stop the panel from listing `status_expiry` until a screens row shows it correctly. Either way, the wrong words must not ship.

### N1 (Nit): K4's "in the firm's zone" is not proved
* **Where:** `tests/check_sa1b_keydates.ts:428-430`.
* **Bug class:** test claims more than it proves.
* **What happens:** at the K4 call the clock is 2026-12-15T14:30Z, which is 15 Dec in both UTC and Toronto. A build that used the UTC date would also pass. The code is right by reading (`deadlineDay`).
* **Fix:** add one call at an instant where the two dates differ. For example, at 2026-12-16T03:00Z (still 15 Dec in Toronto), `expiresOn: "2026-12-15"` must be accepted. Or drop "in the firm's zone" from the line's name.

### N2 (Nit): the close path's key is not exercised
* **Where:** `api/src/case-deadlines/reminders.ts:116`.
* **Bug class:** untested caller.
* **What happens:** no SA1B line closes a case with an open status expiry and checks that its four waiting jobs are cancelled. A mutation that drops `m.key` there passes every line. The runtime harm is small: the jobs left waiting go stale in the handler, because the case is closed and a reopen changes the round. But the PR counts five changed callers and the tests prove four of them.
* **Fix:** add a line where you record, sweep, close the case through the close service, sweep, and expect `mjobs(id).length === 0`.

## Questions (work left out, for the Lead to row or answer; P-582: left-out work is named)
1. **A decision corrected after the status expiry is recorded.** If the approval is later corrected to Refused (CS-C1a, a new decision row), the `status_expiry` step and its reminders stay. SA-1B-104 rule 4 says a refusal "writes nothing", and the route enforces that only at record time. Recommendation: a follow-up row in which a correction to Refused cancels the status expiry built on that decision, with a reason and history kept, or else a warning. The step does not store `decisionId` today (the audit detail has only `milestoneId`/`milestoneKey`), so that row needs a way to link the step to the decision.
2. **A decision on an inactive filing.** The route accepts the latest approved decision of any filing on the case, active or not (`case-status-expiry.ts:233`). `CaseClose.decide` only writes on active filings. Is a replaced filing's approval a valid source for the status date? Recommendation: keep it (the letter is real), and state it in the card.
3. **At-risk mark and queue order now include the status expiry.** On an open case, a passed status expiry now gets an at-risk mark (`at-risk.ts:99`, "government deadline passes"). A case whose only dated step is a far status expiry now sorts by it in the case queue (`case-queue.ts:38`). Both look intended (a lapsed status is a real risk), but no test line or PR sentence says so. Recommendation: one sentence in the card, and a line in a later row's test.
4. The builder's own Q1 (watch after close and the 90-day point) and Q2 (offsets Sample until the expert confirms) stand as written.

**Verdict: Block** (the screen-review skill has only Approve or Block; under root REVIEW.md §4, which wins, this is **Changes**: one open Important with a clear fix, and the approach is sound). The list to fix is I1. N1 and N2 are optional.

Reviewer: Changes 1ed18a4a1e26dd5cfa9e39f28c811b79f220cdfb

## Round 2 (diff only, `git diff 1ed18a4a1e..6964cef25c`, P-277: round 2 reads only the diff)
**Summary: 0 Important, 0 Nit, 0 Pre-existing.** I raise nothing new. Each earlier finding is checked below.

* **I1 (Important): fixed at the root cause.** The contract gains `reminderDays: "working" | "calendar"` (`contracts/milestones.ts:110`) and one function, `reminderWords` (`contracts/milestones.ts:116-119`). The API sets the unit in its one view builder (`api/src/features/case-milestones.ts:69`, `calendar` only for `STATUS_EXPIRY_KEY`). The panel's local `offsetWords` is gone and it now calls the contract's function with the row's unit (`web/src/runtime/milestones.tsx:147`), so no rule is copied into the web (STANDARDS §7). That view builder is the only place in api/web that builds a `MilestoneView`, so a status-expiry row can no longer reach the panel with the working-day words. The calendar branch compares midnight-UTC dates, so a DST change cannot shift it, and it says "moved to the open day before" when a point left a closed day. The working branch's words are the same as before. K9 pass proves the status-expiry words (calendar unit, no "working", the two moved points). K9 fail proves a biometrics step keeps "7 working days before | 2 working days before | on the day".
* **N1 (Nit): fixed.** K4 now walks the clock to 2026-12-16T04:30Z, which is 23:30 on 15 Dec in Toronto. The 422 detail shows "today (2026-12-15)", and an expiry of 15 Dec is accepted, so a build that used UTC's date would fail the pass line.
* **N2 (Nit): fixed.** K10 records a status expiry and sweeps (4 waiting), then calls `onCaseClosed`, which cancels 4 and leaves 0 waiting, all `cancelled`. It calls the close handler directly rather than the full close service I suggested. That still covers the key in the close sweep, which was the gap, so I accept it.
* **Answers to my round-1 questions:** they are carried to the PR body's Questions 3 and 4 with recommendations, which is the right place (Lead decides). No action in this PR.

**Run here (US$0, local Postgres 127.0.0.1:54329):** `check_sa1b_keydates.ts` **22/22, exit 0**; `check_csdl3_milestones.ts` **43/43, exit 0**; `npm run typecheck`: "no new type errors (15 known, 0 fixed)", exit 0. I did not rerun the browser suite or j_77 in round 2. The builder reports 22/22 and 76/76 on `rt_kd2` :4782. The web change is one call swapped for another with the same output for working-day steps.

**Journey score:** none in round 2. The diff is the words in one panel line plus tests, and no journey changed. Round 1's journey note stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve 6964cef25c3a4513031fbcf6f7245ec107b00d0e
