# Review: PF-29f part p4 (Tasks page /tasks, menu badge, Home "My Tasks", GET /api/platform/tasks/people), whole head

PR #4799, head 94afa879a5aa4d9d06988ad693e2fe581c1ff112 against origin/main. Fresh reviewer context (REVIEW.md §6): no earlier
round, whole head read; earlier p4 reviews and break reports not read. Risky PR (a permission-gated route, §5).
App: isolated copy http://localhost:4811 (xr_studio_p4chk). Journey report: `journey-test-reviewer-2026-12-03-r5.md` (9.5/10).

**1 Important, 3 Nit, 2 Pre-existing**

**Verdict: Ship after fixes** (one open Important with a clear fix; approach and authorisation are sound).

## Important
1. **Focus lost after Show more; the Done-when suite flakes** · `web/src/modules/platform/tasks/tasks-page.tsx:204` · bug class:
   focus race / flaky test. Re-run of `tests/check_tk6_tasks_browser.ts 4811 xr_studio_p4chk` on this head: **18/19, TK6-13 FAIL**
   (`{"after":101,"still":0,"focusRow":-1}`), with a **mouse click** (test line 306), not only the keyboard case the PR lists as a
   known Minor. Root cause: `more()` awaits `fetchNextPage()` then focuses `querySelectorAll(...)[n]` in one
   `requestAnimationFrame`; the new rows may not be committed by then, and the focused Show more button unmounts, so focus falls to
   `<body>` (WCAG 2.4.3). Fix (root cause): store `n` in a ref and focus row `n` in an effect when `tasks.length > n`, as the
   `focusAfter` effect at :196-202 does; then run tk6 twice green. The PR's reason ("left for p5 rather than reopen two
   approvals") is not accepted: the PR's own Done-when check does not pass reliably on this head.

## Nit (max 3)
1. `tasks-page.tsx:85, 87` · in-app link as full reload: the after-filing case item uses `<a href>` (page reload, session
   re-read) where `OnCell` uses `<Link>`. Use `Link`.
2. `tasks-page.tsx:143` · zone drift: "Opened" on Unassigned cases formats in the browser's zone, not the office zone the page
   names (BR-2, "Times in Toronto time"). Pass the page's zone.
3. `tasks-page.tsx:109-110` · key not checked on the client: the bulk bar's "Assign to" is drawn for any `:bulk` holder; a role
   with `:bulk` but not `:assign` would get an empty picker (people route 403, silent). No seeded role does this; gate it on
   `KEYS.assign` (BR-8). The server refuses either way.

## Pre-existing (not this PR's; for a later row)
1. `api/src/case-queue.ts:42` (CS-T1) · list cap without cursor: Unassigned cases reads at most 200, so "Showing 200 of N" leaves
   the rest out of reach on screen.
2. `product/tools/graph.mjs` · tool blind spot: G3 lists every `/platform/tasks/*` and `/platform/cases/*` route as "no test
   reaches, no page uses it", though `staffApi(...)` in the page and tk1/tk3/tk6 call them. The graph's G3 is noise for this module.

## Checks (screen-review skill)
* **Concept fit (BR, p4 scope):** BR-1 to/by switch, By / Assigned to column (TK6-1, TK6-12) · BR-2 windows by the server, my
  zone named once, other zones named (TK6-P4) · BR-3 Restricted: no name or link, assignee keeps Done (TK6-9) · BR-4 tab for
  `view.all` or `:assign` (TK6-P1, Read-only walk) · BR-5 race names the winner (TK6-3; my API race 200/409) · BR-6 bulk all or
  nothing, stale ticks caught, 201 ids refused in words (TK6-4, TK6-11) · BR-7 cases tab for `case:edit`/`:assign`, Take it
  (TK6-5) · BR-8 actions per key, server enforces (Read-only take 403, Case Officer assign 403, people 403/401) · BR-10 side
  panel with maker (TK6-7) · BR-11 Home = My Tasks "Due today or overdue" (1 = 1 on my walk; TK6-2) · BR-12 badge for assign
  holders only, words in tooltip and sr-only (TK6-8; API `{tasks:6}` = unassigned total 6). Said deviations (no ⋯ menu, Edit… in
  p5, no stage/type or Assign… on cases, three selects for Filter) are named in the PR and its tech-lead questions; accepted as
  upstream-API gaps, not findings.
* **Server authorisation (risky part):** `routes.ts:24` `@PermissionKeys(KEY.assign)`; `handover.ts:38` firm-scoped, ACTIVE
  only, role holds `view.own`; the null-leaver branch (`${leaverId}::uuid is null`) returns 200 for Owner/Case Manager, no
  suspended or deactivated person, 403 Case Officer and Read-only, 401 signed out. Only id and name leave the server.
  `createdByPerson` is read in the same one query as assignees (`service.ts:159`, `:224`; `queries.ts:148`): no per-row request.
  No migration, no shared contract change.
* **Words and menu (PRODUCT §3-§4, BR-14):** "Tasks", "My Tasks", "Unassigned tasks", "Unassigned cases"; Tasks second after
  Home (UXL-08). Team tokens and components; demo chrome separate.
* **Keyboard, 1024 px, 200 % zoom:** tab order sound, roving tabs with arrows, Enter opens, Escape returns to the row; no
  sideways scroll and axe 0 serious at 1440, 1024, 720 (200 % of 1440), 375, panel open included. Focus after Show more: Important 1.
* **Tests remove-the-rule:** TK6-P1/P2 fail with the tab and Take it gates loosened (PR's mutation note; read the pure checks);
  TK6-12 fails if the people route lost `:assign`.
* **Retrofit mapping:** new screen; nothing on main retrofitted (one menu line, one Home line, optional `count` on `AccountSection`).
* **Graph (P-86):** `graph.mjs --check` exit 0; page `/tasks` visited by tk6; route gaps only the tool's blind spot (Pre-existing 2).
* **Scaffolding (P-33):** none; every step works through the product's own screens.

## D1-D20 (one line each)
D1 9 BRs mapped and tested · D2 9 bulk all or nothing, races refused by the server · D3 9 reuses `receivers`, Panel, Table ·
D4 N/A · D5 8 409 Reload, stale ticks caught; Show more focus flake · D6 N/A · D7 N/A (no AI) · D8 9 crumbs, tab counts ·
D9 9 one primary, Done per row · D10 9 concept words, teaching empties · D11 9 notices, busy, error + Try again ·
D12 9 aligned table, red only with words · D13 7 axe 0 serious, 4 widths; focus lost after Show more · D14 9 team components ·
D15 9 ~0.5 s per tab, one read for makers · D16 7 a pass and fail per rule; TK6-13 flaky · D17 simulated only · D18 9 zones and
maker named, Restricted · D19 7 p4 of R1.75 (record panel, Deactivate in p5) · D20 simulated only.

## BIC (EXPERIENCE §6, concept §4c)
BIC-01-09, 12, 15-17 N/A (concept §4c) · BIC-10 Met (windows from the server, no stepper) · BIC-11 Met (one filled button:
Take it; screenshot cm-panel-1024) · BIC-13 Met (cancel reason and assignee errors on the field, TK6-7; 422 walk) · BIC-14 Partly
(Restricted and badge words are `title` tooltips, not keyboard-reachable; said in the PR) · BIC-18 Met (loading, empty, error,
lost race, refused, view-only) · BIC-19 Met (one heading per panel, counts say what they count) · BIC-20 Partly (keyboard and
zoom pass; focus after Show more, Important 1).

## Questions (left-out work, P-582)
1. Stage and type on Unassigned cases and Assign… on cases wait on CS-T1 (PR questions 1-2): X-rows needed.
2. Bulk without per-task versions (PR question 3): PF-29c follow-up `items: [{id, version}]`.
3. Edit… moves to p5 (PR question 4); the Restricted tooltip needs a shared keyboard tooltip component.

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20); every [M] line of STANDARDS and EXPERIENCE one by one (the
ones this screen touches are above); the team's code (`code/` absent).

Reviewer: Changes 94afa879a5aa4d9d06988ad693e2fe581c1ff112

## Round 2 (diff only: `git diff 94afa879a..5f1bb05e0`, REVIEW.md §6)

**0 Important, 0 Nit, 0 Pre-existing** (nothing new in the diff).

* **Important 1 (focus after Show more): fixed at the root cause.** `tasks-page.tsx:203-214` no longer focuses one frame after
  the fetch. It keeps the start index in a ref and focuses row n in an effect after the rows are drawn (deps `tasks.length`,
  `isFetchingNextPage`, `hasNextPage`); if the list came back shorter it falls back to the last row, then the heading. A failed
  fetch leaves the ref set and moves no focus. Evidence on :4811 (restarted on 5f1bb05e0): tk6 **19/19** (my run, TK6-13 PASS,
  after the builder's two 19/19 runs); **keyboard** probe (focus Show more, press Enter, 101 unassigned tasks, 1440 and 1024 px)
  focus on row 101 in **6 of 6** runs, no page error.
* **Nit 1:** fixed. The after-filing item's two links are `Link` (`tasks-page.tsx:85, 87`).
* **Nit 3:** fixed. `BulkBar` gets `canAssign = keys.includes(KEYS.assign)`; Assign to is drawn and the people query runs only
  with it (`:92-94`, `:109-110`, `:244`).
* **Nit 2:** not changed. The PR body answers it: the case queue answer has no zone, so it goes to the CS-T1 follow-up
  (question 2). Accepted (a Nit, it does not block).
* PR body: the "focus after Show more" deviation line is removed and the round is recorded. Matches the code.

Verdict: **Ship** (no open Important; this risky PR's only Important is fixed).

Reviewer: Approve 5f1bb05e0e6970f1723154f0b0c949498068328a
