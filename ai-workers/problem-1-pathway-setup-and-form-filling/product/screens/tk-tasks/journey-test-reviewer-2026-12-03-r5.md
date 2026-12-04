# Journey test: PF-29f part p4 (Tasks page, menu badge, Home "My Tasks"), reviewer role, 3 Dec 2026 (round 5, whole head)

Head 94afa879a5aa4d9d06988ad693e2fe581c1ff112, isolated copy http://localhost:4811 (database xr_studio_p4chk, PLATFORM_IDENTITY=local,
live AI off; never :4400). Sample firm, Sample people only. Written before reading any earlier p4 review or break report.
Concept: `screens/tk-tasks/concept.md` r2.1 (BR-1 to BR-8, BR-10 to BR-12 are p4's). Probe scripts and screenshots (not
committed): `/tmp/claude-0/-home-user-xpatready/788de762-115f-5dd5-a0a2-6bc0c7e356b4/scratchpad/p4/`.

## Journeys (persona · goal · expected)
1. Case officer (user-O) · "what do I have to do today?" · Home shows "My Tasks" after "Needs you" with the count; "see all" opens the same set.
2. Case manager (user-T) · "who picks up the loose ends?" · menu badge counts unassigned work in words; Unassigned tasks lists them; Take it.
3. Case manager · bulk: tick 3, Assign to a colleague · all 3 move, or none with a reason.
4. Two people press Take it at once · the first wins, the second reads "<name> already has this task".
5. Read-only person · opens Unassigned tasks · reads "You can view these tasks", no buttons; no Unassigned cases tab even by address.
6. Case manager · opens one task, reassigns / unassigns / cancels with a reason · side panel, field errors on the field.
7. Keyboard only · tab from the page start through tabs, filters and rows; Enter opens a task; Escape returns to the row.
8. Screen sizes · 1440, 1024, 720 (200 % zoom on 1440), 375 px.
9. Long and non-English title (200 characters, "Ünïcode 任务 — xxx…").
10. Long list · 101 tasks, Show more.

## What held (walked in Playwright, Chromium, headless; API and database read underneath)
* J1: Home "My Tasks · 1 due today or overdue · see all", row "Overdue · 2 Dec, 09:00 · High" in words and red; see all →
  `/tasks?due=today`, "1 task matches these filters" (home total 1 = mine?window=OVERDUE,TODAY total 1).
* J2: badge "6" with tooltip and screen-reader words "6 unassigned tasks"; API badge `{tasks:6,cases:0}` = unassigned total 6;
  the Case Officer has no badge (`{tasks:null,cases:null}`). Menu: Home, Tasks, Profile (UXL-08).
* J3, J4: tk6 TK6-4 and TK6-3 (bulk 3 moved; refusal "Nothing changed", none moved; race names the winner). My own API race:
  two Take it at once → 200 and 409 "Case officer (Sample) already has this task".
* J5: Read-only: tabs "My Tasks (0) / Unassigned tasks (6)", "You can view these tasks", 0 Take it, no badge;
  `/tasks?tab=cases` lands on My Tasks. Server: Read-only Take it 403, Case Officer assign 403, people route 403 / 401.
* J6: panel shows On, Due, Priority, Assigned to, "Created by Representative (Sample), 3 Dec 2026"; assign to a suspended or
  deactivated person → 422 on the field; "No one (Unassigned)" → 200, assignee null; 201 ids in bulk → "Choose up to 200 tasks at a time."
* J7: tab order: header, menu, the tab (roving), Assigned to me / by me, Due checkbox, Priority, On, Status, the table region,
  then each row's title and Done; Enter opens the panel, Escape returns focus to the row title.
* J8: no sideways scroll and axe-core (WCAG 2.2 A/AA) 0 serious at 1440, 1024, 720, 375 px on Unassigned tasks, with the panel
  open at 1440 and 1024, and on Home. Below 1024 On, Due, Priority fold under the title; Take it 44 px at 375.
* J9: long title wraps inside the Task column at 1440 and 375; no overflow.
* Speed: Unassigned tab settled in 504-546 ms at each width. No console or page error in any walk.

## Findings
* **Important (J10):** tk6 re-run on this head: **18/19, TK6-13 FAIL** (`focusRow: -1`): after **Show more** (mouse click) the
  101st row is drawn but focus is on the page, not on it. `web/src/modules/platform/tasks/tasks-page.tsx:204` focuses
  `querySelectorAll(...)[n]` in one `requestAnimationFrame` after `fetchNextPage()` resolves; React may not have committed the new
  rows yet, and the focused button unmounts (no next page), so focus falls to `<body>`. The PR records this as keyboard-only
  2 of 6; it also fails with the mouse, so the Done-when suite is flaky. Fix: keep the index in a ref and focus it in an effect
  once `tasks.length > n` (as `focusAfter` already does), then run tk6 twice.
* Minor: the Restricted explanation and badge words are `title` tooltips only (said in the PR; badge words also sr-only).

## Score (QUALITY.md "Journey score"; each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J6 done on screen; data checked by API and tk6 database reads |
| Next step obvious | 1 | one filled button per view (Take it), Done on each row, see all from Home |
| Plain words | 1 | concept §5 words; refusals in words ("… already has this task", "Choose up to 200 tasks at a time.") |
| Feedback and state | 1 | notices after each action, loading, empty, error with Try again (TK6-10), busy buttons |
| Correct data | 1 | badge = unassigned total; Home = filtered My Tasks; bulk all or nothing; unassign stores null |
| Error recovery | 1 | 409 with Reload in place; field errors on the field; race names the winner |
| Accessibility and screen sizes | ½ | axe 0 serious at 4 widths, keyboard path works, but focus lost after Show more (finding above) |
| Speed | 1 | ~0.5 s per tab, no request per row |
| Visual quality | 1 | team tokens, aligned table, red only with "Overdue" (screenshots cm-unassigned-1440/1024/375) |
| Trust and sources | 1 | times named "Toronto time", other zones named, Restricted instead of a leak, maker named; no AI |
| **Total** | **9.5 / 10** | pass (8+, no 0) |

Fix that raises the ½: the Show more focus fix above.

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a visible (headed) browser pane: walked
headless with screenshots; Unassigned cases with real stage/type (the CS-T1 answer has none).
