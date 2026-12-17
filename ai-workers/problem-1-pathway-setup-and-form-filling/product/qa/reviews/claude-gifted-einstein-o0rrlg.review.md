# Review of PR #7449 (bulk Minor lane D), rounds 1 and 2

Rounds 1 and 2 as the reviewer wrote them. Round 1 is also at `screens/LANE-D-BULK-MINOR/review.md` as of 271e2c4815. Round 2 is kept here so the commits after the Approve touch only this branch's qa/reviews files (READY-RECORDS-TAIL).

# Review: LANE-D-BULK-MINOR (bulk Minor lane D: dates, times, counts), PR #7449, round 1

Head reviewed: `4a98239d1d51551631983e870eac3833e4197af7` against origin/main `236fd5dd13` (`git diff origin/main...4a98239d1d`, 18 files). Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md` (wins on severity, rounds, stopping), `.claude/skills/screen-review/SKILL.md`, journey score from `.claude/skills/journey-test/SKILL.md` (report: `journey-test-reviewer-2026-12-16.md` beside this file). Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration or CI files.

**1 Important, 2 Nit, 2 Pre-existing**

**Verdict: Block** (REVIEW.md wording: Changes; one open Important with a clear, small fix). Ship after fixes. Journey score **8/10** (pass, no 0).

## What I checked and how
* Every hunk of the diff read against the eight rows in `qa/BUGS.md` and the PR body (`qa/reviews/claude-gifted-einstein-o0rrlg.pr-body.md`), with its skips (QA-613, QA-813, QA-889, QA-1163, QA-759, QA-407, QA-330) and its one question (QA-873's planned end).
* `tests/check_bulk_minor_d_dates.ts` run on the head: 15/15; the same file run on a detached origin/main worktree: **0/15** (each line fails without its fix). `check_c76_readiness.ts` on the head: 92/92.
* An isolated copy (`isolated.sh rvw_laned 4446`, local sign-in, AI off; stopped and dropped after), browser zone set to Asia/Kolkata so a browser-zone date would show: Team, Team › Invited and its panel, Settings › Terms, Home (officer and Owner), console › Banner History, at 1440 and 1024 px with axe WCAG 2.2 A/AA.
* The tech lead's points: (a) **OFFICE_CLOCK across features:** every `api/src/features/*.ts` is added to the one `@Module` (`api/src/features.ts:1-23`); `platform-tasks.ts:22` already injects `OFFICE_CLOCK` from `platform-settings-personal.ts:18`. Runtime proof: `GET /api/platform/staff` and `GET /api/platform/terms/acceptances` answered 200 with `zone: "America/Toronto"` on the copy. (b) **`zoneFor(firmId, null)` from a controller:** the same call the notifications controller makes for Home (`platform/notifications/routes.ts:42-43`), in the request's own firm scope; the officer still gets 403 from `/platform/staff`. (c) **Other readers of `/api/platform/staff`:** the web readers (availability page, types page, licences page, Team) all parse the one `StaffList` and all get `zone` from the one route; no test fulfils `/api/platform/staff` with a made-up body (the only `route()` stubs are `staff/*/roles`, `staff/*/deactivate`, `invitations/batch`); `check_pf5t_terms_browser.ts:156` rewrites the acceptances answer by spreading the real body, so `zone` is kept. The console's `system/staff-contract.ts:34` is another route. (d) **QA-873's test `endedAt <= startAt`:** End sets `endedAt = now` and `endAt = max(now, startAt)` (`api/src/platform/banner/service.ts:138-139`), so a scheduled banner ends with `endedAt < startAt` and a running one with `endedAt >= startAt`; old rows read right too. Seen on the copy: a scheduled banner ended reads "Cancelled before it started: firms never saw it. Was to start 20 Dec, 17:35 UTC"; one that ran 7 s keeps its window. Only the exact-millisecond case differs (Nit 2).

## Findings

### 1. Important: Team now writes an invitation's "works until" two ways on one screen (bug class: fix covers one call site of two; symptom only)
`web/src/modules/platform/staff/person-panel.tsx:134` still writes `new Date(inv.createdAt).toLocaleString()` and `new Date(inv.expiresAt).toLocaleString()`. The PR changes the Team table (`team-page.tsx:55`, `:62`) to words in the firm's zone, so the same invitation now reads **"19 Dec 2026, 12:35"** in the Invited table and **"Sent 12/16/2026, 11:05:26 PM · works until 12/19/2026, 11:05:26 PM"** in its panel on the same page (seen on :4446, browser in Kolkata: different form, different hour). Before the PR both read the same, so the PR makes this worse. It breaks the PR's own claim ("Team writes … an invitation's Works until in words in it") and the one-date-form-per-screen rule the PR body names. The QA-1365 check does not catch it: it only searches `team-page.tsx` for `toLocaleString(`.
Fix: pass `zone` to `PersonPanel` (`team-page.tsx:68`) and write both dates with `whenWords(…, zone)`. Add a line to `check_bulk_minor_d_dates.ts` that fails on the head: no `toLocaleString(` in `staff/person-panel.tsx`.

### 2. Nit: a fourth copy of the zone-name rule, and Etc/ zones get a wrong name (bug class: duplicated formatter)
`terms/contract.ts:36` and `staff/contract.ts:19` (and Home's new `zoneName`, `home/contract.ts:36`) copy one rule that `audit/contract.ts:75` already has, but they leave out its `Etc/UTC` case. A firm set to `Etc/UTC` (allowed by `TIME_ZONE`, `api/src/platform/settings.ts:221`) would read "Times in UTC time." The same goes for `momentWords`/`whenWords`. Fix: import the audit one, or leave it to #7005 (ONE-FORMATTER) and say so in the body.

### 3. Nit: `cancelledBeforeStart` uses `<=` where the server uses `>` (bug class: boundary off-by-one)
`web/src/modules/system/banner-contract.ts:21`. The service counts a banner as started when `startAt <= now` (`banner/service.ts:35`), so a banner ended in the same millisecond it started was showing, but History calls it cancelled. Harmless in practice. `<` matches the server exactly.

### 4. Pre-existing: other dates written in the browser's locale, the same class as QA-922
`web/src/modules/platform/terms/terms-gate.tsx:109` "published" uses `toLocaleDateString()` with no locale or zone. Not in this diff; for a later row.

### 5. Pre-existing: notifications name the zone the old way
`web/src/modules/platform/notifications/contract.ts:58` `zoneLine` writes "Times in America/Toronto". This is QA-1310's other screens, which the PR body says it leaves open. Logged, not for this PR.

## Root cause or symptom, per row
QA-922 root cause (the server answers the zone; one formatter on the page) · QA-1365 symptom only until finding 1 is fixed · QA-311 root cause (the item's own `dayWords`; `part` key unchanged, so no new key churn) · QA-873 the display is fixed; the planned end needs a column, which the body asks the tech lead about, as it should · QA-1310 (Home caption) root cause for Home · QA-1251 root cause (target key `"case"` confirmed, `features/case-import-targets.ts`) · QA-841 test fixed, limited to the `localtime` row · QA-1280 test fixed, with a deterministic `tA(60_000)` built on `noteAt`.

## D1–D20 (this PR's slices only; no new screen)
D1 concept fit: each row's expected result met, except finding 1 · D2 words: plain, "Cancelled before it started: firms never saw it." is clear · D3 states: the empty Terms list has no zone line (right) · D4 errors: unchanged, the officer still gets 403 · D5 keyboard: Tab reaches the Team table · D6 a11y: axe 0 on Team (1440, 1024), Terms (1440), Banner History (1440, 1024) · D7 sizes: no sideways scroll at 1024 · D8 speed: not measured · D9 data: API `zone` correct · D10 server rules: unchanged · D11–D16: N/A (no new flow, form, AI or file) · D17 and D20: simulated only · D18 tests: each check fails on main (0/15) · D19 records: body complete, Mutation line present (LR-138).

## BIC-01–BIC-20 (EXPERIENCE §6)
N/A: no case-side screen is changed. Home's caption is the only case-adjacent change, and Home's empty state shows no caption.

## Graph (P-86)
No new element, page or route; two answers gain an additive field. I did not run `graph.mjs` (the builder reports `--check` 0).

## What I could not check
Home's caption with items (the Sample firm's Home is empty: "Nothing needs you right now."); the builder's `check_pf18h_home_browser.ts` covers it and was still running · the open-cases import Preview walked by hand (the contract and check cover it) · `pf5t_terms(+browser)` and `pf6_staff_browser` (still running on the builder's side) · a real screen reader · an intended user's unaided walk.

## Questions (left-out work, P-582)
* QA-873's planned end (`planned_end_at`, a migration): the tech lead's row, as the body asks.
* QA-1310's other five date forms and Pre-existing 4–5: later rows (#7005 holds several).

Reviewer: Changes 4a98239d1d51551631983e870eac3833e4197af7

## Round 2 (diff only: `git diff 4a98239d1d..271e2c4815`, head 271e2c4815ca23a291abfd81b0ca9c08f49f79a3)
**0 Important, 1 Nit, 0 Pre-existing** (new in this diff; the round-1 Pre-existing 4 and 5 stay as logged).

**Verdict: Approve.**

Round-1 findings:
* **1 (Important): fixed** in f2d26a46ca. `person-panel.tsx:134` writes `whenWords(…, zone)` with "(Toronto time)", and `team-page.tsx:68` passes the zone. `PersonPanel` has one caller. QA-1365's check now reads the panel. Re-walked on my own copy (`isolated.sh rvw_laned2 4447`, browser in Asia/Kolkata, stopped and dropped after): the Invited table reads "19 Dec 2026, 12:47" and the panel reads "Sent 16 Dec 2026, 12:47 · works until 19 Dec 2026, 12:47 (Toronto time)". One form, one zone. No page errors. axe 0 on Team at 1440 and 1024 px.
* **2 (Nit): fixed.** `Etc/UTC` now reads "UTC" in the terms, staff and Home copies, with a check line. Merging the copies is left to #7005, as the body says.
* **3 (Nit): fixed.** `banner-contract.ts:21` now uses `<`, with a check line for the equal case.
* `check_bulk_minor_d_dates.ts` on the head: 15/15.

New in this diff, 6244235b5c (the OFFICE_CLOCK fallback in `terms/routes.ts` and `staff-read/routes.ts`), judged on its own:
* **Correct in firm scope.** The fallback is `new OfficeClock(this.db)`. That is the same adapter the app's provider builds (`features/platform-settings-personal.ts:18`, `new OfficeClock(db)` with `inject: [Db]`), on the same `Db` client. The firm check (`firmScope` plus the firm-row read in `clock.ts`) runs the same way, so both paths give the same answer or the same refusal.
* **Can the app silently use the fallback?** It can only matter where OFFICE_CLOCK is missing. The app's one module always provides it (the copy answered `zone: "America/Toronto"` from both routes; the officer still gets 403). If the app did fall back, the zone it read would be identical, because it is the same code on the same database. `Db` is already injected by other platform controllers (for example `branding/routes.ts`, `billing/routes.ts`), so this follows existing practice.
* `check_pf5t_terms.ts`, which exited 1 on 4a98239d1d, ran here at the head: 42 passed, 0 failed.

**Nit 6 (test-shaped production code).** `terms/routes.ts:15-19` and `staff-read/routes.ts:17-21`: the `@Optional()` fallback exists only because five suites build their own module without OFFICE_CLOCK. Providing `{ provide: OFFICE_CLOCK, useFactory: (db) => new OfficeClock(db), inject: [Db] }` in those suites' modules would keep the controllers' needs explicit. It is harmless as written (same adapter), so it does not block.

Journey re-score: the invitation-panel journey now holds, so plain words and correct data rise to 1 each: **9/10** (pass, no 0; speed and error recovery stay at ½, not re-measured).

Reviewer: Approve 271e2c4815ca23a291abfd81b0ca9c08f49f79a3

---

## Journey report

# Journey test (reviewer): LANE-D-BULK-MINOR, PR #7449 at 4a98239d1d51551631983e870eac3833e4197af7

Copy: `isolated.sh rvw_laned 4446` (PLATFORM_IDENTITY=local, PLATFORM_SYSTEM_IDENTITY=local, AI off), started and stopped by the reviewer, never :4400. Browser: Playwright Chromium (the project's `launch-options.cjs`), browser zone **Asia/Kolkata** and locale en-US, so any date written in the browser's zone or locale would show. The walk script lived in the reviewer's scratchpad, not in the repo. Screenshots are git-ignored and stayed in the scratchpad.

## Journeys
1. **Owner, main path:** "When did my team last sign in?" Team at 1440 and 1024 px. Expected: words in the firm's zone, the zone named once. **Held:** "16 Dec 2026, 12:35", "Never", "Times in Toronto time."; axe 0; no sideways scroll; Tab reaches the table.
2. **Owner, alternate:** "When does my invitation run out?" Team › Invited, then open the invitation. **Failed:** the table reads "19 Dec 2026, 12:35" but the panel reads "Sent 12/16/2026, 11:05:26 PM · works until 12/19/2026, 11:05:26 PM" (`person-panel.tsx:134`). One person, one page, two forms and two clock times. This is review finding 1.
3. **Owner:** "Who accepted the terms, and when?" Settings › Terms. **Held:** "16 Dec 2026, 12:34" per row and "Times in Toronto time." under the list; axe 0.
4. **Case officer, wrong role:** `GET /api/platform/staff` answers 403, as before the change. **Held.**
5. **Officer and Owner, Home:** "What needs me today?" **Held for the empty state:** "Nothing needs you right now." with no caption. I could not see the caption with items (the Sample firm has none).
6. **Platform Owner, cancel a scheduled banner:** publish one 4 days ahead, End it, open History (1440 and 1024). **Held:** "Cancelled before it started: firms never saw it. Was to start 20 Dec, 17:35 UTC" (and the browser's local time); Ended reads "Cancelled by Platform Owner (Sample), 16 Dec, 17:35 UTC"; axe 0; no sideways scroll.
7. **Platform Owner, a banner that ran:** publish one starting in 5 s, End it 7 s later. **Held:** its window "16 Dec, 17:35 UTC → 16 Dec, 17:35 UTC", not called cancelled.
8. **Data underneath:** both answers carry `zone: "America/Toronto"` (keys `staff, seats, zone`; acceptances 6 rows); the invitation was made once (201). **Held.**

## Break it (short)
* The ms boundary of the banner rule: `<=` against the server's `>` (review Nit 3). Cannot be reached by hand.
* A firm in `Etc/UTC` would read "UTC time" (review Nit 2). Seen in code only.
* No page errors or console errors on any page walked.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J3, J6, J7 done unaided |
| Next step obvious | 1 | no new step; History says firms never saw it |
| Plain words | ½ | J2: the panel's "12/19/2026, 11:05:26 PM" beside "19 Dec 2026, 12:35" |
| Feedback and state | 1 | empty Terms list has no zone line; cancelled rows marked |
| Correct data | ½ | J2: the same expiry shows two clock times on one page |
| Error recovery | ½ | the 403 is held at the API; reload and two-tab not re-walked (unchanged code) |
| Accessibility and screen sizes | 1 | axe 0 on Team (1440, 1024), Terms, History (1440, 1024); no sideways scroll; keyboard reaches the table |
| Speed | ½ | not timed against STANDARDS §9 budgets; no visible waits |
| Visual quality | 1 | captions in muted small text, matching the Tasks card |
| Trust and sources | 1 | the zone is named; Sample labels kept |

**8/10: pass, no criterion at 0.** To raise it: fix J2 (finding 1), which lifts plain words and correct data to 1 each.

## Not tested
The open-cases import Preview by hand (covered by the contract and `check_bulk_minor_d_dates.ts` QA-1251) · Home's caption with items · a real screen reader · an intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2 (head 271e2c4815ca23a291abfd81b0ca9c08f49f79a3, copy `rvw_laned2` on :4447, stopped after)
J2 re-walked: the Invited table reads "19 Dec 2026, 12:47"; the panel reads "Sent 16 Dec 2026, 12:47 · works until 19 Dec 2026, 12:47 (Toronto time)". **Held.** J1, J3, J6 and J8 re-run: held, no page errors, axe 0 on Team (1440, 1024). Plain words and correct data rise to 1 each: **9/10, pass, no 0.**
