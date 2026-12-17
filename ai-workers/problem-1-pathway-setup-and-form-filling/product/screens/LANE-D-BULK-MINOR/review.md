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
