# Review: claude/runtime-minor-batch-r3 (MINOR-BATCH-R3, runtime lane), round 1

Head reviewed: `c126bd2ce82db070988673a94b370d5ab15d2b56`; base `3bc0a01d700cd33f09d508e7d3ad3960106b4193` (merge base with origin/main).
Diff read in full (`git diff 3bc0a01d70...c126bd2ce8`, 17 files). Rules: root `REVIEW.md`, `rules/review-judgement-rules.md`.

**4 Important, 2 Nit, 2 Pre-existing**

Risk: not a risky PR under REVIEW.md §5. It touches the auto-logout setting's schema (`platform-settings/service.ts`), but only its refusal words. No money, no permission, no migration.

## What I ran
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_r3.ts` on the head: 16/16, exit 0.
* The same check with going-cold.ts, auto-logout-contract.ts, readiness-inputs.ts and lead-owner.tsx put back as on main (plus a `whyOf` stub that returns ""): 9/16. Every QA-894, QA-891 and QA-367 FIX line fails. Only the fail-side lines and the QA-620 lines pass, because `placed-words.ts` is new and stayed in place.
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo9a_phone_edit.ts` (scratch database on :54329): 40 passed, 0 failed. With `people/edit.ts` as on main: 39/1, and only "QA-540 FIX" fails. So each FIX line fails on main, as the PR says.
* Timing probe of `markOf` from going-cold.ts (Toronto zone, Monday to Friday, setting 7). I also checked that `openDaysSince(last, coldFrom(last, 7))` is exactly 7 for 200 random instants, and it was. I checked DST, a late-evening last activity, a firm open on Saturdays only, and a run of closed days. The results are in the findings below.
* The auto-logout schema run through `z.object({ value })` with `plainIssue`: idle 120 with absolute 60 gives `value.idleMinutes` = "The idle minutes must be fewer than the absolute minutes (60)." So the 422 is still on `value.idleMinutes`. `superRefine` runs only when the fields pass, as `.refine` did: idle 4 gives only "At least 5 minutes.", and a bad mode gives only `value.mode`.
* Open PRs: #6898 (QA-302 and QA-76 as Superseded), #6906 (`submission.tsx`), #6938 (`forms.tsx`), #6883 (`forms.tsx`, `checklist.tsx`, `submission.tsx`), #6885 (`studio.ts`), #6921 (`engine/validate.ts`), #6833 (`checklist.tsx`) and #6780 (`retainers/service.ts`) are open and change the files the PR names. I could not run a sweep of every open PR's file list from here (the loop was refused). The claim "none of this PR's files is in an open PR" is therefore the builder's and was not re-checked by me.
* I did not check the C6.12-breadth, C6.13 (QA-420), c75, pf115 and pf116 runs; those need isolated copies. I read the code those claims rest on instead.

## Findings

### 1. Important: QA-894, the going-cold scan now walks every idle day for every cold record (bug class: per-row walk, performance regression)
`api/src/front-office/automation/recipes/going-cold.ts:51-55, 63`, called per record by `recipes/service.ts:175` (`scanGoingCold`).
* `markOf` now calls `openDaysSince` for every cold record. That walks one day at a time from the last activity to now, up to 3,660 days. Each day calls `zonedInstant`, and `isOpenDay` calls `zonedInstant` again through `businessClose`, so each day costs several `Intl` `formatToParts` calls.
* Measured on this machine, per `markOf`: 40 idle days 3.1 ms, 1 year 15.6 ms, 3 years 40.7 ms, 10 years 130.8 ms. On main the cost is a walk of the setting (7 days).
* `scanGoingCold` calls `markOf` for every open lead and active prospect of each firm every 5 minutes (`poll.ts:71-76`). It runs synchronously on the API's one Node thread, inside a `$transaction` with `timeout: 60_000`, and it only reads `m.cold` and `m.since`. The count it now pays for is thrown away.
* Effect: 500 leads left open for a year block the server for about 8 seconds every 5 minutes. About 1,500 leads idle 3 years pass the 60 s timeout, and then the firm's whole scan fails (`fo_going_cold_scan_failed`), so no going-cold follow-up starts for any record. The calendar module states the house rule against this (`working-days.ts` `BusinessDayTally`: "never a walk per row (break M1)").
* Also: past the 3,660-day cap the count stops quietly. A lead idle 13.7 years reads 2,615 open days, as if 10 years had passed.
* Fix: work out the count only where it is shown, the one-record read at `service.ts:210` (for example `markOf(..., { count: true })`, or call `openDaysSince` there). Keep the scan on `coldFrom` alone. Above the cap, say "more than N open days" rather than a number that is too low. Add a line to `check_minor_batch_r3.ts` that times or bounds the scan path (for example, `markOf` without the count calls no walk).
* Root cause or symptom: the words are fixed at their root, but the fix adds this cost on the scan path.

### 2. Important: QA-367, with the reasons the app really stores, the Ready to file line does not say what disagrees (bug class: wrong shape assumed, test proves nothing)
`api/src/readiness-inputs.ts:23-26, 189`; the shape of the reasons comes from `engine/runtime/form-review.ts:170-182`. `review-runs.ts:300` stores `f.reasons` from `findingsFromRounds`.
* Each stored reason is a round label, never a bare reason. There are three shapes:
  * `Round 1: MAJOR · <reason>`
  * `Round 1: raised nothing on this fact.`
  * `Round 1: its finding on this fact failed the rules (…).`
* `whyOf` takes `reasons[0]`, so the line a person reads becomes one of these:
  * High: `…flags what the form says, “Annulled Marriage”: Round 1: MAJOR · Previously married is answered No….` It has two colons, the raw severity code and a middle dot.
  * Low, raised only by the checker round: `…“Annulled Marriage”: Round 1: raised nothing on this fact.` This tells the person nothing about what disagrees, which is QA-367's whole point. It also reads as though the finding were empty.
  * Every reason can run to 600 characters (`plain(f.reason, 600)`).
* The proofs miss this:
  * The unit lines in `tests/check_minor_batch_r3.ts:226-228` use a made-up bare sentence that `review-runs.ts` never writes.
  * The server line `tests/check_c75_review_runs_api.ts:150` accepts any text after the quote (`/”: \S.{3,}\.$/`), so "Round 1: raised nothing on this fact." passes it.
  * The QA-367 record in `qa/BUGS-CLOSED.md` therefore claims more than was shown.
* Fix: take the reason of a round that raised the finding (the first reason of the form `Round n: SEV · text`), strip the `Round n: SEV · ` prefix, and shorten it to a sentence of reasonable length. Better still, have `findingsFromRounds` keep the raw reason beside the labelled ones. Make the c75 line assert the real reason text (for example, the made-up run's own reason words) and that the line never says "raised nothing".

### 3. Important: QA-540, Fix number re-flags a pair that staff kept separate, and that flag cannot then be cleared (bug class: ignores a recorded decision, stuck state)
`api/src/front-office/people/edit.ts:85-88`.
* `possibleMatch` and the `updateMany` ignore `fo_dup_review`. The steps:
  1. Staff decide A and B are different people (Keep separate, `duplicates/merge/review.ts:420-431`), which clears each lead's flag naming the other.
  2. Later someone fixes B's number to A's number (a shared family phone is the common case).
  3. B's open lead is flagged a possible match of A again.
* The flag cannot be cleared: Keep separate now answers 409 "This pair was already decided." (`review.ts:293` `mustBeOpen`). No other code clears `possible_match_person_id` (it is written only by `keepSeparate` and by merges). The lead keeps a "Possible match" pill (`leads-page.tsx:142`) that nobody can dismiss, and it contradicts a recorded staff decision.
* Fix: skip a match whose pair with this person is KEPT_SEPARATE. For example, read `fo_dup_review` for `(least(id, match), greatest(id, match))` with status `KEPT_SEPARATE` and treat it as no match, or exclude those ids in the edit's query. Add a fail-side line to `check_fo9a_phone_edit.ts`: pair kept separate, then Fix number gives no flag.
* The rest of the change holds:
  * Firm walls: `firmScope` is applied to both queries.
  * Merged persons: `mergedIntoId: null`, with the share-lock re-read in `possibleMatch`.
  * The audit detail has ids only (PF-23, audit with ids only).
  * Only OPEN leads with no flag yet are flagged. That is right: a closed lead is never worked, and an earlier flag must not be overwritten.

### 4. Important: QA-420 closed while its check is still quarantined and short of the row's own bar (bug class: record claims more than shown; left-out work not named, P-582)
* `qa/BUGS-CLOSED.md` (QA-420 row) says "Closed by evidence" after 3 runs.
* The open row's Fix asked for "5 green runs in a row; take it off QUARANTINE in that PR".
* `product/tools/run-suites.sh:145` still lists `check_c613_filing_changes_browser.cjs` in `QUARANTINE`, with the 12 Nov comment at lines 117-122. The PR body never mentions the quarantine.
* Moving the row to CLOSED loses the only open record that the suite still has to come back into the PR and queue checks.
* `run-suites.sh` is the tech lead's file, so the builder cannot lift the quarantine here. Fix: keep QA-420 open (or add a Questions line for the tech lead naming `run-suites.sh:145`), and give 5 runs in a row as the row asks. Lifting the quarantine is the tech lead's step.

### 5. Nit: stale pointer in the new check's header (bug class: stale doc)
`tests/check_minor_batch_r3.ts:8` names `tests/qa/check_r133_phone_doors_http.ts` E3 as QA-540's server side. The PR's own Question 3 says that check fails at staff sign-in (403) before E3. Point to `check_fo9a_phone_edit.ts` (QA-540 lines) instead.

### 6. Nit: the edit's possible-match read takes no match lock (bug class: unserialised read; not worse than main)
`people/edit.ts:85`. An arrival takes `pg_advisory_xact_lock('fo_sales_match:<firm>:<phone>')` before its `possibleMatch` (`arrival.ts:118`), so that two first enquiries see each other (Devin, #1813). The edit does not. An arrival and a Fix number with the same number at the same moment can each miss the other, and neither is flagged. Take the same lock on the new number before line 85.

## Pre-existing (not caused by this diff; for a later row)
* **P1.** In `arrival.ts:119, 123` "Add as new" (`addedAsNew`) writes the new person's pairs KEPT_SEPARATE, but `arrive()` still sets `possibleMatchPersonId` from `possibleMatch` (only `leads.ts:162` skips its own pre-check). By reading only, not run: such a lead seems to be born with a flag that Keep separate refuses to clear (409 DECIDED), the same stuck state as finding 3. Bug class: ignores a recorded decision.
* **P2.** `tests/check_fo9a_phone_edit.ts:13` (header) and the PR body give `tsx studio/tests/check_fo9a_phone_edit.ts`. Run that way from `prototype/` it fails here with esbuild's "Parameter decorators only work when experimental decorators are enabled" (edit.ts:46). It passes with `--tsconfig studio/api/tsconfig.json`. Bug class: wrong run line.

## Items checked and found sound
* **QA-891:** the server words (`idleAboveWords`) and the form's words (`auto-logout-contract.ts:99`) match. Equal values are refused too. The 422 is still on `value.idleMinutes` (above). The pf115 and pf116 lines were updated to the new words, and pf116 keeps a pattern `\(\d+\)` rather than an exact number, which is fine.
* **QA-620:**
  * `placed-words.ts` matches `placedWords` (`arrival.ts:62-68`) exactly for all five shapes:
    * by the default owner rule, or by round robin;
    * the booking host;
    * the host inactive;
    * left in Unassigned leads (three reasons, none containing a ".", so `[^.]+` takes the whole reason).
  * It is case-insensitive on the id. A summary with no placement adds nothing.
  * Names come from the same `nameOf` the owner history already used: the timeline's actor names, the lead's owner and the assignees list. An unknown id reads "A colleague" (`prospect-actions.tsx:20`). So no name reaches a reader who could not already see it on the same panel, and a staff id is never shown.
  * Root cause: the audit summary still carries the id. That is acceptable, since ids-only audit is the house rule.
* **QA-414:** the guard is now `!fsTable || fsReleased === 0`, exactly the row's Expected ("HELD while not released"). The pass condition is unchanged.
* **QA-384:** C6.19 BR-2's example now matches the pack's M4 step (`acceptance/C6.19.test.ts:198`, longer than 120 characters).
* **QA-894 edge cases** (finding 1 aside):
  * zones and DST: the same `zonedInstant` as `coldFrom`, and at `since` the two agree on 7;
  * closed days: 27 with one closed day;
  * a firm open on no weekday: calendar days, the same as `coldFrom`, so 40 for 40 days;
  * a last activity at 23:30 local: 27, because that minute has not come yet on the last day;
  * `Math.max(n, …)` keeps the count at or above the setting.
* **Records:** the proofs of QA-891, QA-414, QA-384, QA-620 and QA-894 match what the code and the checks I ran show. QA-367 does not (finding 2), and neither does QA-420 (finding 4).

## Questions (left-out work, for the Lead's rows)
1. QA-540 covers only the `{ phone }` body. The same route's `{ email, phone }` body (`editEmail`, `edit.ts:125-131`) changes the phone, and the email, without the possible-match check. No screen sends that body today (`lead-page.tsx:73` sends `{ phone }`, `person-email.tsx:45` sends `{ email }`), but an API caller can. Should it get its own row?
2. The PR's own Questions 1 to 3 (QA-1146's r1c walk, `setup_vv_m3.ts` S2w and S7a, qa's r133 check refused at sign-in) need rows. QA-798 point (1) is deferred to the next batch.

## Journey score
Not given. This is a runtime minor-batch code review with no screen item (no `screens/NN`). The caller limited it to this review file and did not ask for a browser walk. The screen effects (Follow-ups count, Auto-logout words, Ready to file line, Owner history) were judged from the code and the checks above. A journey score for them belongs to qa's confirmation of the provisional closes.

## Verdict
Changes: fix Important 1 to 4 (each has a clear fix above), each with a line that fails first; then round 2, diff only.

Reviewer: Changes c126bd2ce82db070988673a94b370d5ab15d2b56

# Round 2

Head reviewed: `e5cd3c5d7226066001b2dc399d28996565a47787`. Base unchanged (`3bc0a01d700cd33f09d508e7d3ad3960106b4193`).
I read the round-2 diff in full (`git diff c126bd2ce8..HEAD`: going-cold.ts, recipes service.ts and routes.ts, merge/review.ts, people/edit.ts, readiness-inputs.ts, the automation contract.ts and follow-ups.tsx, three checks, BUGS.md, BUGS-CLOSED.md and the PR body). I also read the whole diff again where these changes touch it. Rules: root `REVIEW.md`, `rules/review-judgement-rules.md`.

**0 Important, 3 Nit (new); round-1 Important 1 to 4 answered**

## What I ran
* `check_minor_batch_r3.ts` on the head: 20/20, exit 0. The capped count call took 13.78 ms. A five-year idle lead reads 523 open days with `openDaysMore: true`.
* `check_fo9a_phone_edit.ts` (scratch database on :54329): 42 passed, 0 failed.
* Mutations, each restored with `git checkout`:
  * `keptBetween` guard removed from `flagPhoneMatch`: 41/1. Only the I3 line fails.
  * `flagPhoneMatch` call removed from `editEmail`: 41/1. Only the email-and-phone line fails.
  * `readiness-inputs.ts` put back as at round 1: 17/20. The three new QA-367 lines fail, showing ": Round 1: MAJOR · …" and ": Round 1: raised nothing on this fact."
* Equivalence probe of the new `openDaysSince` against round 1's version:
  * Setup: 12,000 random (last, now) pairs up to 400 days apart; zones Toronto (with a closed day), Kolkata and London; a Saturday-only firm and a Saturday-and-Monday firm; DST included.
  * Result: 0 differences, so the per-day `zonedInstant` was removed without changing the count.
  * Cap boundary (Kolkata, Mon to Fri): 730 calendar days gives {520, more: false}; 731 gives {521, more: true}, while the real count is 521; 732 gives {521, more: true}, while the real count is 522. See Nit R2-2.
* `grep markOf(`: the 5-minute scan (`recipes/service.ts:175`) calls it without `count`. Only the one-record read (`service.ts:210`) passes `true`.
* Not run (they need isolated copies, which I was told not to use): the c75 server check (the body gives 45/0), the five QA-420 runs and the pf115 and pf116 runs. I read the c75 line instead (below).

## Round-1 findings
* **1. Important, QA-894 scan cost: Answered.**
  * `going-cold.ts:57-62`: `markOf` counts only when `count` is true. The scan passes no flag, so it costs what it did on main: `coldFrom` only, `openDays` = the setting.
  * `going-cold.ts:39-52`: the walk is capped at 731 calendar days. It compares local dates as text, with no instant per day, and says `more` past the cap.
  * `follow-ups.tsx:69` shows "more than N". `contract.ts:38` and `ColdView` carry `openDaysMore?`.
  * Proofs: `check_minor_batch_r3.ts:36-37` (the scan's mark stays the setting, and fails if the scan counts) and `:34-35` (a time bound).
  * Small wording and boundary points remain: Nits R2-1 and R2-2.
* **2. Important, QA-367 reason shape: Answered.**
  * `readiness-inputs.ts:28-33` (`ROUND_REASON`) matches the real `said` shape, `engine/runtime/form-review.ts:170-172`: `ROUND_WORDS` is "Round 1" or "Round 2 (blind checker)", severities are upper case.
  * It takes the first round that raised the finding and strips "Round n: SEV · ". "raised nothing" and "failed the rules" lines add nothing. A bare sentence is kept as it is.
  * Unit lines now use the stored shape (`check_minor_batch_r3.ts:51-58`). The c75 line (`check_c75_review_runs_api.ts:92`) now refuses "Round n", "· " and "raised nothing" after the quote.
  * Left from round 1's suggested fix, not blocking: the reason is not shortened, so it can still run to 600 characters (`form-review.ts:162`) on the Ready to file line. This is a polish point for a later row, not a defect.
* **3. Important, QA-540 re-flags a kept-separate pair: Answered.**
  * `people/edit.ts:48-53` (`flagPhoneMatch`) checks `keptBetween` (now exported from `duplicates/merge/review.ts:68`), which follows merge chains on both sides. A pair staff kept apart gets no flag.
  * Fail-side line `check_fo9a_phone_edit.ts:108-113`. The mutation proves it.
  * See Nit R2-3 for a narrower miss that remains.
* **4. Important, QA-420 closed too early: Answered.**
  * QA-420 is no longer in `BUGS-CLOSED.md` (grep: 0 rows). It is back in `BUGS.md` as Open, noting the five 14/0 runs and that the quarantine is the tech lead's step (`tools/run-suites.sh:145`).
  * The body asks this as Question 4.
* **5. Nit, stale header pointer: Answered.** `check_minor_batch_r3.ts:8` now points to `check_fo9a_phone_edit.ts`.
* **6. Nit, no match lock on the edit: Not changed, but named.** The body's "Pre-existing" list names it as left-out work. That is acceptable for a Nit no worse than main.
* **Question 1, `{ email, phone }` body: Answered.**
  * `edit.ts:142-144` runs the same `flagPhoneMatch` when the number changes, and adds the match to that audit line's detail (ids only).
  * Line `check_fo9a_phone_edit.ts:115-118`. The mutation proves it.
* **P1 and P2 (pre-existing):** both are named in the body's "Pre-existing" list. P2's header line (`check_fo9a_phone_edit.ts:13`) is unchanged. They are left for later rows, as round 1 said.

## New findings (round 2)

### R2-1. Nit: the records say "more than 731 open days", but the screen shows a smaller count (bug class: record claims words the app does not show)
* `qa/BUGS-CLOSED.md` (QA-894 row) and the PR body's QA-894 line say the count is shown as "more than 731 open days".
* 731 is the cap in calendar days (`going-cold.ts:38`). The screen shows the open days counted inside it (`going-cold.ts:51`, `follow-ups.tsx:69`). For a Monday-to-Friday firm idle five years, it reads "more than 523 open days" (my run).
* The screen is right; the record is wrong.
* Fix: say "stops after 731 calendar days and reads 'more than N open days', N being the open days counted (about 520 for a five-day week)".

### R2-2. Nit: at exactly the cap, the count is exact but reads "more than" (bug class: off-by-one at a boundary)
* `going-cold.ts:46-51`. When `now` falls on the 731st local date after the last activity (minute reached), the loop counts that day. It then leaves through the cap and returns `more: true`.
* Probe: 731 days gives {521, more: true} while the real count is 521. So for that one day the lead reads "more than 521 open days".
* Harmless in practice: it lasts one day per record, and a "more than" is shown only after two years idle.
* Fix: after the loop, return `more: nextDate(d) < today || (nextDate(d) === today && reached)`. Alternatively, walk one extra day before saying `more`.

### R2-3. Nit: when the newest match is kept separate, an older live person with the same number is not tried (bug class: first match only; a missed flag, never a wrong one)
* `people/edit.ts:49-50`. `possibleMatch` (`sales/arrival.ts:53`) returns only the newest live person with the number. If that pair is KEPT_SEPARATE, `flagPhoneMatch` gives up.
* Steps:
  1. Persons A (older) and C (newer) both have +1 416 555 0100.
  2. B was kept separate from C, but not from A.
  3. Fix number gives B that number.
  4. No flag, although A is a possible match nobody has decided on.
* Main's arrival path has the same first-match shape (and P1), and the change never adds a wrong flag. So this is a Nit.
* Fix: exclude the kept-separate ids in the match query, or try the next match, as `possibleMatch` already does for a tombstone.

## Items checked and found sound (round 2)
* **`openDaysSince` rewrite:** the result is the same as round 1's within the cap (probe above), including DST, closed days and a firm open on no weekday. `reached` compares "HH:MM" text, which is fine for zero-padded h23.
* **`openDaysMore` on the wire:** present only when true (`service.ts:211`), optional in the web contract. Older readers ignore it.
* **`keptBetween`:**
  * It is now called inside the edit's transaction after the person's row lock. It only reads, and it is firm-scoped.
  * The same root (`rx === ry`) gives null. That case cannot arise, because `possibleMatch` excludes the person itself and `mergedIntoId: null`.
* **`editEmail` audit:** the match is added only when a lead was flagged. The detail stays ids only (PF-23). The email audit line is unchanged.
* **`whyOf` regex:** `[^:·]{1,40}` cannot take a reason's own colon as the label. A reason containing "· " is captured whole by `(.+)`.

## Verdict
Every round-1 Important (1 to 4) is answered in code, each with a line that fails first; I proved that by mutation for 2 and 3 and for the email-and-phone body. The three new points are Nits and can go in a later row or a follow-up commit.

Verdict: Approve e5cd3c5d7226066001b2dc399d28996565a47787
