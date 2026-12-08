Title: screens: PL-18 — Home today: Bookings today between Needs you and My Tasks, honest empty lines, the demo Owner's day seeded

**PL-18 HOME-TODAY (third track, BACKLOG.md; concept `product/screens/pl-18-home-today/concept.md` r2, fresh challenge `challenge.md`: 0 Blocker, 5 Major folded in; approved by Lead 60 on 8 Dec, P-223 (4)).** Staff Home and the demo seed. No migration; no shared contract changed; one line in `api/src/demo.ts` (Lead 60, Q1).

## Explainer
What changed: the staff Home now shows a person's day in three lists, in the row's order (Lead 60, Q3).
* **Needs you** (PF-18h, unchanged): deadline reminders on my cases.
* **Bookings today** (new, `home/today-section.tsx`, rules in `home/today-bookings.ts`): my bookings as host on today's office date, from the Calendar's own feed (`view=mine`, no new endpoint): time, person, type, way to meet; cancelled and expired left out; "Ended" and "Attendance to record" in words; each row opens the Calendar's Day view, Mine, with the booking; "Open the calendar" only for a person with the Bookings menu; "No bookings today." when there are none.
* **My Tasks** (PF-29f p4): now always drawn; with nothing due it says "Nothing due today or overdue." (Lead 60, Q2: was not drawn).
* **Demo seed** (`api/src/demo-bookings.ts`, data `samples/demo-bookings.json`, all Sample): on the reset and the configured load, after IR-2c's leads, the Sample firm's Owner (the Sample consultation type's only host) gets two bookings later today and two tasks (one overdue, one due today), through FO-3sa's staff booking ("Book anyway" for short notice and out of hours only) and PF-29b's task service. A booking that would fall on tomorrow is not written; once per person per office day; tasks once per firm. The people booked are IR-2c's leads already at or past Consult, so IR-2c's board never moves. No reminder is written: Needs you fills from its own reminder jobs (M2), and shows its honest empty line until one runs.
* **"Release 1 screens"**: already gone from the page (BK-384); the browser check proves no such text on Home.

Why: the round-2 UX audit's fix 7: Home should say what today asks of me.
What could break: a check that expected My Tasks to be absent when nothing is due (TK6-2's fail half, updated to the empty line); IR-2c's board if a booking moved a prospect (checked: 16/16).

## Plan
1. Concept, fresh challenge, Lead's answers (done). 2. Section and helpers; My Tasks empty line; Home order (done). 3. Seed through the product's services (done). 4. Node test, browser check, touched suites (done). 5. Review.

## Done when; stop after 3 tries on any failing test
* `tests/check_pl18_home_today_browser.ts` on the finished-story firm (Demo › Load the finished story): Home shows Needs you, Bookings today and My Tasks in that order, each with data; no "Release 1 screens" text; counts equal the API's; a cancelled booking is not listed; a row opens the Day view, Mine; a colleague sees the empty lines; axe clean at 1440 and 375. **17/17, exit 0.**
* `tests/check_pl18_home_today.ts` (rules, pass + fail each): **17/17, exit 0.**
* ci green; a fresh reviewer's `Reviewer: Approve <head>`.

Mutation: in `today-bookings.ts` the CANCELLED/EXPIRED filter removed → `check_pl18_home_today.ts` fails ("BR-3 fail: cancelled and expired bookings do not show", 16 passed, 1 failed, exit 1); restored.

## Checks and results
* Each on its own fresh isolated copy (`isolated.sh <name> <port> start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, stopped after), live AI off, US$0:
  * `check_pl18_home_today_browser.ts`: 17/17 (exit 0). In the check, Needs you's item is a real reminder: CaseDeadlines' own milestone job on a FakeClock through PF-18n's adapter, as PF-18h's check does.
  * `check_ir2c_demo_front_office.ts`: 16/16 (exit 0) (it failed 4 before the seed booked only people at or past Consult: booking an earlier prospect moves it to Consult).
  * `check_pf18h_home_browser.ts`: 25/25 (exit 0). `check_tk6_tasks_browser.ts`: 19/19 (exit 0, after TK6-2's fail half learned the empty line). `journeys/j_75.ts`: 12/12 (exit 0). `journeys/j_74.ts`: 25/25 (exit 0).
* `check_pl18_home_today.ts`: 17/17 (exit 0).
* `run-suites.sh --changed origin/main..HEAD` chose every suite (`samples/demo-bookings.json` is read by start.sh's chain): stopped, as the skill says for ALL; the suites of the touched files were run by their usage lines instead (above).
* `product/tools/typecheck.mjs` (api and web, 11 GB heap): no new type errors (exit 0). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the base's (exit 0).
* Walk at 1440 px as the Owner: Home → a booking row → the Calendar's Day view, Mine, with it open; and at 375 px; screenshots in `product/screens/pl-18-home-today/screenshots/` (git-ignored, on this copy).

## Review
* Round 1 (86505f969): fresh reviewer **Changes** (I1 a host without the list key lost the row link; I2 "Attendance to record" untested; N1-N3), journey score 8.5/10; breaker **Approve** (F1-F6 Minor). `screens/pl-18-home-today/review.md`, `break-report.md`.
* Fixed: I1 every row links, only "Open the calendar" needs the key (browser line D3b); I2 `noteOf` with BR-6 pass and fail; N2/F3 each seed item caught and logged; N3 "Open My Tasks"; F1 the window to the day after tomorrow (test); F2 a minute's tick.
* Round 2 (diff 86505f969..af64da1f3): **Approve af64da1f3b095f036dbf7801c38a1edf2dd0095b**, 0 Important, journey score 9/10; checks re-run there: 20/20 and 18/18. Gate lines staged in `qa/reviews/claude-screens-pl18-home-today.pr-comments.md` (P-911). Commits after af64da1f3 are records only (review files, this body, the comments file).

Duplicate check: searched `product/BACKLOG.md` (PL-18 the only row; FD-8's remove part named in it, BK-384 already moved the box), `product/history/BACKLOG-done-*.md`, `qa/BUGS.md`, open PRs (none touch `modules/platform/home/` or `tasks/home-section.tsx`; #5864, #5873, #5863, #5855 files left alone, Lead 60) and main's code ("Bookings today", "todayBookings": none); none.
Flaky-reason: check_pl18_home_today_browser.ts pauses 3 s between reads of the finished story job's status (a job of minutes, read until done or failed, 15 min cap), as check_c102_copy_values.ts does; it never waits for a result (fast's flaky guard, LR-151, on 1325b0eac7).
Docs read: none (no new library API; React Query, React Router and Playwright calls as already used in these files).
Card: `web/src/MODULE.rows/PL-18.md`, `api/src/MODULE.demo.rows/PL-18.md`.
Migration: none.
Cost: US$0 (no model call).
Questions for the tech lead (follow-up rows, recommendation first): (1) breaker F4: the seed writes for a firm on payment hold: skip a held firm (one line in `hostContext`). (2) F5: seeded tasks are once per firm (the "due today" one is overdue from day 2) and bookings pile up day by day: let PL-2's golden reset own refreshing them. (3) F6: "Times in America/Toronto." vs My Tasks' "Times in Toronto time." on one page: one wording. (4) The 8-row cap shows the earliest 8 even when they have all ended: show upcoming first. (5) N1: share IR-2c's `ownerContext` once #5873 merges. (6) The Approve line names af64da1f3, the last code commit; the head after it holds records only. Note: on the demo itself Needs you shows its empty line until a reminder job runs (no reminder is faked); the browser check proves the list with a real one.

Touched files (under `prototype/studio/`): `web/src/modules/platform/home/home-page.tsx`, `today-section.tsx` (new), `today-bookings.ts` (new), `web/src/modules/platform/tasks/home-section.tsx`, `tasks/contract.ts`, `api/src/demo-bookings.ts` (new), `api/src/demo.ts` (one line), `samples/demo-bookings.json` (new), `tests/check_pl18_home_today.ts` (new), `tests/check_pl18_home_today_browser.ts` (new), `tests/check_tk6_tasks_browser.ts`, two module rows; and `product/screens/pl-18-home-today/` (concept, challenge).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovUT2eZGu6RSoqdjmL
