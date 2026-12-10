# Review: R1.120 nightly reds (branch claude/screens-r1120-clock), fresh reviewer, whole head

Head reviewed: `196bde568393c6b81e010ebef3c004a5cfcffd2f` against origin/main `6076ff2fb`. Diff: `tests/journeys/j_120.ts` (one
wait), `tests/check_pl18_home_today_browser.ts` (the check sets the Sample firm's time zone), the PR body file. No
product code changed, no migration. This is not a risky PR under REVIEW.md §5 (it touches no money, permissions, schema
or CI).

**Summary: 0 Important, 2 Nit, 0 Pre-existing.** Verdict: Ship (Approve).

## Root causes (fix PR: root cause or symptom)
* **(a) J-120, root cause, fixed.** `SystemFrame` (web/src/modules/system/frame.tsx:114) renders `<p data-loading>Checking who
  is signed in…</p>` inside `main` until `/api/system/me` answers. The old line read `main`'s text once it existed
  (`innerText` waits only for the element, not for its content). The new line waits for
  `[data-not-yours="/system/templates"]`, which only templates-page.tsx:26 renders, and only when `may` is false. The fix is
  in the test, where the fault was. The page needed no change.
* **(b) PL-18 D2, root cause, fixed.** On main, `soon` (check:113) is the next 5-minute mark plus 5 minutes. At 04:53 UTC
  that is 05:00 UTC, which is 00:00 in Toronto on the office's next day. `todays()` (today-bookings.ts:21-24, BR-2) rightly
  drops it. The writer reproduced this with main at a faked 04:50 UTC: `pl18-main-0450.log` shows `bookings:0`, the nightly's
  exact line. The fault was that the check took its day from the clock. The fix gives the check its own office day. It
  does not just add retries or skip the line.

## Answers to the brief's questions
* **J-120 still fails loudly if the page stays stuck.** `.catch` returns `not settled: <main text>`, which fails
  `/permission this page needs/`. If Support had the key, the list would render instead of `data-not-yours`, so the line
  would time out and FAIL as before. The writer's mutation (`ps.route("**/api/system/me", () => undefined)`) shows
  `FAIL … "not settled: Console › Templates Checking who is signed in…"`, 18/19, exit 1 (j120-mut.log).
* **The zone change is safe for D1–D5.** D1 runs before the change, on Toronto (check:63-93). Its `fitsToday` covers the
  late hour, as on main. The change goes through `writeSetting` (settings.ts:156). It is validated by `TIME_ZONE.schema`
  (isZone), recorded in the audit log, and has no cache: `readSetting` reads the row each time (settings.ts:86), so the
  feed, `deadlineDay` (case-stages.ts:78), the milestone, the needs-you reminder and `readerZone` (tasks/service.ts:214) all
  follow it. The check also asserts `ZONE === MID` from the feed answer, so a cache added later would fail loudly. D3's
  `date` uses `today`, which is recomputed in MID. The web side takes its zone from the feed (todayOf), and my run shows
  `date=2026-12-10` in Halifax. D4's colleague has no office, so they read the firm's zone, and the empty lines hold. D5 is
  unaffected. The tasks are seeded on Toronto's date. MID's date is never before Toronto's (I simulated every 15 minutes of
  2026: 0 cases), so the overdue task is always listed and `n.tasks >= 1` always holds. See Nit 1 for the today task.
* **The cancelled-booking fail half is meaningful and stronger.** `gone` starts at `soon+5 min`, about 12:10 to 13:10 in
  MID. Its setup line now also asserts `dayIn(ZONE, gone.startsAt) === today` (check:119). It can no longer pass vacuously
  by landing on tomorrow, which is exactly what happened on main.
* **The midday-zone choice cannot fail at any hour.** All 23 names are in `Intl.supportedValuesOf("timeZone")` and pass
  `ZONE_NAME`. If one were refused, `writeSetting` would throw `SettingRefused`, and the check would crash loudly. Across a
  year of 15-minute steps, with DST on both hemispheres, the nearest zone is at most **60 min** from noon (UTC 00:00,
  Noumea or Auckland). The assert allows 120 (check:109). Gaps such as −9, −1 and +13 in some seasons cost at most an hour.
  This leaves 10 or more hours of today.
* **The evidence is consistent with the code.** I read the logs. They match the PR body: 19/19 twice for J-120; the
  mutation FAIL; PL-18 19/19 at 23:50 UTC (Auckland), 19/19 on the real clock (Halifax), and 20/20 at the faked 04:50 UTC
  (Bangkok). My own runs on isolated copies (4791, 4792, each stopped in the same command, live AI off, US$0) were J-120
  with `JOURNEY_STRICT=1`, 19/19 exit 0, and PL-18 on the real clock at 16:17 UTC, 19/19 exit 0
  (`MID America/Halifax, local 12:23`).

## Findings
1. **Nit: claim wider than the evidence.** Files: `qa/reviews/claude-screens-r1120-clock.pr-body.md:9` ("What could break:
   nothing… The Home logic doesn't depend on the zone") and `check_pl18_home_today_browser.ts:110`. When MID is east of
   Toronto and it is Toronto's morning (about UTC 05:00 to 17:00), the seeded "due today" task falls after MID's end of
   today. It is due at the end of Toronto's day, a date-only due (tasks/queries.ts:167 `dueAt < endOfToday`). In those
   hours Home's My Tasks lists 1, not 2. pl18-fix-real.log and my run both show `tasks:1`, and my 1440 screenshot shows only
   "Send the retainer…". No assertion is weakened: D2 needs `>= 1` and checks the total against the API's. But the body
   should say it. Fix: one sentence in the PR body and the check comment ("in Toronto's morning the today task, due at
   Toronto's end of day, is tomorrow's in the new zone; D2 needs one task").
2. **Nit: comment overclaims.** File: `check_pl18_home_today_browser.ts:98`, "(by the Owner, as a person would)". The write is
   a direct service call from the check's process. The audit line names the Owner, but no HTTP route and no
   `agent/settings:edit` check is used. Many checks use the same pattern, so it is fine as setup. Fix: say "the product's
   settings write, recorded as the Owner".

## Questions (left-out work, P-582)
* The PR body still has two placeholders. Line 32: run-suites is "(to come)" (suites.log lists 40 suites, results not yet
  in). Line 29: review findings are "(to come)". Both must be filled before the merge, because they belong to the "Done
  when".

## Screen-review items (test-only change)
* Concept fit (PL-18 r2: BR-2, M3, D1–D5; PF-120 C1 wall): kept. No element, state or words changed. The menu and words
  (PRODUCT.md §3–§4) are untouched.
* Code: no migration, no concurrency or authorisation change. Each changed line has a failing mutation in the evidence.
* Graph: `graph.mjs --check` exit 0, as the builder reports. No new page, route or capability.
* D1–D20 and the BIC-01–BIC-20 scorecard: N/A for this PR. No screen changed. The PL-18 and PF-120 scores in their own
  folders stand. D17 and D20 stay with the founder.
* Journey score (reviewer role): **9/10, pass.** See `journey-test-reviewer-2026-12-10.md` in this folder.
* I could not check the nightly run itself (it runs on main after the merge), a real screen reader, or a person's unaided
  walk.

**Verdict: Approve** (no open Important)

Reviewer: Approve 196bde568393c6b81e010ebef3c004a5cfcffd2f

## Round 2: diff only, `196bde5683..1c404b08c9` (commits 5ab687080f, 1c404b08c9)
**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Both round 1 Nits are answered, and the diff adds nothing new that is wrong.
* **Nit 1: answered.** Comment at `check_pl18_home_today_browser.ts:98-100` and the Explainer at `pr-body.md:10`. Both now
  say that in Toronto's morning My Tasks lists 1 of the 2 seeded tasks, and that D2 still needs `tasks >= 1` and the API's
  count. This matches round 1's evidence (`tasks:1` on the real clock).
* **Nit 2: answered.** Line 98 now reads "the product's settings write, recorded as the Owner".
* **Question: answered.** The review section and the suite section of the PR body are filled.
  * The two suite failures it names are `check_pf4_identity.ts` (database name mismatch in the runner) and
    `check_runtime_r1c.cjs` (a 1 s budget at 1032–1047 ms on a loaded 4-core container).
  * Neither reads a file this PR changes, and the code diff is comment-only. They are put to the tech lead with a
    recommendation: rely on the PR's GitHub check.
  * Within this diff that is an accepted, stated deviation, not a finding.
* The committed review files are byte-identical to the ones I wrote in round 1.

Reviewer: Approve 1c404b08c999d20d93d67fa3f7c7e5d15708d202

## Fresh reviewer: whole head `41d6c656464e4b703789fd5f0c0b3895119ece76` against origin/main `6076ff2fb` (REVIEW.md §6)
**Summary: 0 Important, 1 Nit, 0 Pre-existing.** I have had no earlier round on this PR. I read the diff, the product
code behind it and the writer's logs, and ran both tests myself. This is not a risky PR (§5): it changes tests only, with
no product code, schema or CI change.
* **(a) J-120: root cause fixed.** `SystemFrame` (web/src/modules/system/frame.tsx:116) shows "Checking who is signed in…"
  until `me` answers. Only templates-page.tsx:26 renders `data-not-yours="/system/templates"`, and only when `may` is false.
  The wait at j_120.ts:182 fails loudly. A stuck page shows "not settled: …". If Support had the key, the list would render
  and the line would time out and FAIL. The menu read just before is sound too: the Console nav (frame.tsx:86) renders only
  once `me` has answered.
* **(b) PL-18: root cause fixed.** The check now sets its own office day and does not depend on the clock.
  * The change goes through `writeSetting` (settings.ts:156), which is schema-checked and audited.
  * The feed's `officeTimeZone` comes from `hostZone`, which reads the setting on each call. The check asserts
    `ZONE === MID` (check:109), so a later cache would show up as a failure.
  * Demo reset puts the zone back to Toronto (platform/identity/demo-reset.ts:42-47), so a rerun on the same database starts clean.
* **No PL-18 line is weakened.**
  * D1 still runs on Toronto before the change.
  * D2's cancelled half is stronger: check:121 now also requires the row to fall on the office's today.
  * D3 uses the recomputed `today`.
  * D4 and D5 are unchanged.
* **My own simulation (2026, every 15 min).** The chosen zone is at most 60 min from noon, and its date is never before
  Toronto's. All 23 zones are listed by `Intl`.
* **The evidence matches the logs.**
  * J-120: j120-fix-1 and j120-fix-2 are 19/19. j120-mut is 18/19 with "not settled: Console › Templates Checking who is signed in…".
  * PL-18 on main at a faked 04:50 UTC fails with `bookings:0`, the nightly's line.
  * PL-18 with the fix: 0450b 20/20 (Bangkok), 2350 19/19 (Auckland), real clock 19/19 (Halifax).
  * The 0450 timeout is stated in the body.
  * r1c.log shows 1032 ms, 141/142. The PF-4 `xr_studio_pf4` "does not exist" error is in suites.log.
* **My runs (live AI off, US$0, each copy started and stopped in the same command).**
  * J-120 on :4795 with `JOURNEY_STRICT=1`: 19/19, exit 0.
  * PL-18 on :4796 at 17:00 UTC: 19/19, exit 0. MID was America/Toronto, 12:05 local; needs 1, bookings 2, tasks 2.

### Findings
1. **Nit: record does not match its log (bug class: miscounted evidence).** At
   `qa/reviews/claude-screens-r1120-clock.pr-body.md:38` the body says "37 units … every unit PASS except two". suites.log
   has 39 result rows: 37 PASS and 2 FAIL. Fix: "39 units: 37 PASS, 2 FAIL".

Earlier Nits 1 and 2 stay fixed. No other finding.

* Screen review: no screen, words or menu changed. D1–D20 and BIC-01–BIC-20 (the 20-check case-screen scorecard): N/A
  here; the PL-18 and PF-120 folders keep their scores. `graph.mjs --check`: I relied on the writer's exit 0. No route or
  page changed.
* Journey score (reviewer role): **9/10, pass.** See `journey-test-fresh-reviewer-2026-12-10.md`.
* I could not check: the nightly itself (it runs after the merge), a real screen reader, or a person's unaided walk (D17/D20).

**Verdict: Approve** (no open Important)

Fresh reviewer: Approve 41d6c656464e4b703789fd5f0c0b3895119ece76
