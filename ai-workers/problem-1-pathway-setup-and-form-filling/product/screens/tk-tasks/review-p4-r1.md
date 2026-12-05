# Review: R1.75 part p4 (PF-29f, the Tasks screens), round 1

Head `26adfafcb3f521d9aa03e4383569b72c48f57906` on `claude/elegant-ramanujan-6vxx42`; diff `git diff origin/main...26adfafcb`
(15 files). Concept `concept.md` r2.1 (approved), shape `shape-r175.md` row p4. Reviewer did not build it. Risky by REVIEW.md §5
(a new permission-gated route, `GET /api/platform/tasks/people`, `@PermissionKeys(agent/task:assign)`): every Important is
fixed or resolved with a one-line reason before Approve (LR-133, risky pull requests). Journey score (reviewer's, the one for
this check): **7.5 / 10, below the pass line**: `journey-test-reviewer-2026-12-03.md`.

**5 Important, 3 Nit, 0 Pre-existing**

## What was run
* Isolated copy :4801 (`xr_studio_tk6`, `PLATFORM_IDENTITY=local`), never :4400. Headed-equivalent Playwright walks as the
  Owner/Case Manager (user-R), the Case Manager (user-T), the Case Officer (user-O) and a Read-only reader, at 1440, 1024,
  720 (200 % zoom), 400 and 375 px; axe WCAG 2.2 A/AA on each tab: 0 violations; no page or console errors.
* Held: BR-1 (by me / to me), BR-3 (Restricted: no link, no name), BR-5 (lost race reads "Representative (Sample) already
  has this task", row leaves), BR-8 (Read-only: "You can view these tasks", no Take it, no badge, no cases tab), BR-11 (Home
  "11 due today or overdue" = My Tasks (11) after "see all", `/tasks?due=today`), BR-12 (badge only for `:assign` holders,
  words as tooltip and screen-reader name), 409 stale → "This task changed. Reload to see it.", tabs with arrow keys and one
  tab stop, focus back to the title on Escape, no sideways page scroll at any width.
* `graph.mjs` (P-86 graph): no untested route or page for this screen. Did not rerun `check_tk6_tasks_browser.ts` (the
  builder reports 16/16); read it in full.

## Findings
1. **Important: bulk acts on tasks the person cannot see** (bug class: stale selection). `tasks-page.tsx:125` (`set` changes
   filters without clearing `picked`), `:170` (`ids={[...picked]}`), `:135-140` (a taken row stays picked). Repro: tick a
   Low task, set Priority = Urgent, tick one visible row: the bar says "2 selected" over 1 row, Mark done answers "Marked done
   (2 tasks)." and the hidden task is `COMPLETED` in `plat_task` (id `dcf909cc…`). Breaks BR-6's "on ticked rows" and
   STANDARDS' no-surprise data change. **Fix:** keep `picked` ∩ the ids now listed (clear on every filter change and after
   Take it/Done/refresh); add a TK6-4 fail line (tick, filter, the bar is gone or counts only shown rows).
2. **Important: S7 phone layout not built; Done and Take it are off-screen at 375 px** (bug class: concept element missing).
   `tasks-page.tsx:174` draws the full six-column table at every width; at 375 px the first Done sits at x = 575 inside the
   table's own scroll (`mine-375.png`), so the row's action needs a sideways scroll. Concept §4 S7 (cards, Done 44 px), UXL-09,
   BIC-20. **Fix:** below `sm`, a card per task (title, On, due, the action) or hide On/Priority/Assigned via `Table`'s
   `headClass` with matching `td` classes so the action column is in view; assert the action's box is inside 375 px in TK6-10.
3. **Important: a too-long cancel reason is refused with "Please check the highlighted details." and nothing is
   highlighted** (bug class: server field error lost). `task-panel.tsx:73` allows `maxLength={2000}`; the server allows 500
   (`service.ts:74`); `:33` puts the refusal in a top Notice, never on the field. BIC-13 (errors on the field), concept §4c.
   **Fix:** `maxLength={500}` and `setWhyError(e.field("reason"))` when the 422 names it (the same for the assign picker).
4. **Important: BR-10's "created by" is missing from the one-task panel** (bug class: concept element missing).
   `task-panel.tsx:56` shows "Created 3 Dec 2026" only; BR-10 lists "created by and when". Deviation (a) is accepted for the
   table column ("Assigned to" serves "Assigned by me" better), but not for the panel: the server already reads names in one
   query per page (`service.ts:136-142`, `views()`), so `createdBy` (`staff:<uuid>`) can be named in the same read with no
   per-row request. **Fix:** add the creator's `PersonView` to `TaskView` (or resolve it in `views()`), show "Created by
   <name>, 3 Dec 2026", one TK6-7 assertion. Or resolve: the tech lead accepts it as an X-row with a one-line reason.
5. **Important: the "On" filter is missing** (bug class: concept element missing). Concept S1's Filter menu is "status,
   priority, On"; `tasks-page.tsx:166-167` draws priority and status only. Deviation (d) covers the menu's form (two selects:
   accepted) but not the dropped facet, and the server already takes it (`queries.ts:36`, `hostType`). **Fix:** a third select
   "On" (Any · Leads · Prospects · Clients · Cases · Firm, from `HOST_TYPES`) bound to `hostType`; one TK6 line.
6. **Nit: two filled buttons in the panel footer** (UXL-01, BIC-11). An unassigned task opened by an `:edit` holder shows
   Take it and Done both filled (`task-panel.tsx:44,46`; `panel-1440.png`). Fix: Done `variant="outline"` when Take it shows.
7. **Nit: the active tab's count follows the filters, the others do not** (`tasks-page.tsx:142`): "My Tasks (11)" with Due
   today on, "(15)" without. Fix: count from the unfiltered query for every tab, or say "11 shown".
8. **Nit: no ⋯ row menu** (Reassign…, Cancel… are only in the side panel, `tasks-page.tsx:44-47`); a reasonable reading,
   but undeclared: add it to the PR's deviations.

## Deviations (a)-(e)
(a) accepted for the table; the panel is finding 4. (b) accepted: CS-T1's queue item carries no stage or type, and `team.ts`
uses the simulated person; named below for an X-row. (c) accepted (Edit with Add a task's form in p5). (d) form accepted,
missing "On" is finding 5. (e) accepted: a `role=status` Notice says what happened; the toast is p5's hand-over.

## D1-D20 (one line each)
D1 Requirement fit 3/5 (findings 4, 5; S7) · D2 Data integrity 2/5 (finding 1) · D3 Reuse 5 (Table, Panel, Notice, Loading
skeleton reused) · D4 Rule integrity N/A · D5 Stability 4 (reload keeps tab and filters in the address; 409 handled) · D6
Freshness N/A · D7 AI trust N/A · D8 Orientation 5 (crumb, menu entry, heading) · D9 Flow 4 (Home "see all" lands on the same
set) · D10 Language 4 (concept copy exact; finding 3's message) · D11 Feedback 3 (finding 1's bar) · D12 Visual 4 (Nit 6) ·
D13 Accessibility 3 (axe 0, keyboard fine; finding 2) · D14 Team look 5 · D15 Speed 4 (one request per list, no per-row
requests; LCP not measured) · D16 Testability 4 (pass and fail per rule; findings 1-5 untested) · D17 simulated only ·
D18 Provenance 5 (zone named, Restricted) · D19 Closure 4 (record panel is p5) · D20 simulated only.

## Scorecard (EXPERIENCE §6; concept §4c: BIC-01-09, 12, 15-17 N/A)
| BIC | Result | Evidence |
|---|---|---|
| 10 calculated windows | Met | Overdue in words and red; `home-O.png` |
| 11 one primary | Partly | Nit 6, `panel-1440.png` |
| 13 errors on the field | Partly | empty reason on the field; finding 3 |
| 14 tooltips | Partly | Restricted and badge have them; priority and type label do not (concept §4c) |
| 18 every state | Partly | skeleton, empty, error + Try again, lost race, conflict drawn; phone (S7) not |
| 19 headings and counts | Met | one heading per section; counts say what they count |
| 20 keyboard, 1024, zoom, axe | Partly | keyboard, 1024, 200 % and axe pass; 375 action off-screen (finding 2) |

## Questions (left-out work, P-582, for the Lead's X-rows)
* Unassigned cases: Stage and Type columns and Assign… (deviation b) wait on CS-T1's queue fields and a staff-bearer team route.
* Concept §6's BR-2 fixed-clock browser line (Sunday 22:00 Toronto, 23:30 Vancouver) is only a pure `dueWords` check here;
  the script does not run with `JOURNEY_STRICT=1`, nor walk the main path keyboard-only or at 200 %.
* BIC-14: tooltips on priority and type labels (concept §4c) are not drawn.

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); LCP/CLS numbers.

Reviewer: Changes 26adfafcb3f521d9aa03e4383569b72c48f57906
Verdict: Changes 26adfafcb
