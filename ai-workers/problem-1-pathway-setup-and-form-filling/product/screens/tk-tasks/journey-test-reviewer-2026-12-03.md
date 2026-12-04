# Journey test (reviewer): R1.75 p4, the Tasks screens, 3 Dec 2026

Commit `26adfafcb3f521d9aa03e4383569b72c48f57906`, isolated copy :4801 (`xr_studio_tk6`), never :4400. Playwright with the
house launch options (`acceptance/lib/launch-options.cjs`), sign-in through the local stand-in, then only clicks, typing and
reading. Screenshots in the reviewer's scratch folder (git-ignored). Review: `review-p4-r1.md`.

## Journeys (persona · goal · result)
1. **Case officer, main path:** "what is due today?" → Home shows "My Tasks · 11 due today or overdue · see all", overdue
   in red and in words, times in Toronto time → see all → My Tasks (11) with Due today or overdue ticked → Done on a row →
   "Task done.", row leaves. **Held.**
2. **Case manager, alternate:** Unassigned tasks (13) → open a title → side panel with On, Due, Priority, Assigned to,
   Created → Assign to a colleague. **Held**, but the panel never says who created the task (review finding 4).
3. **Case manager, bulk:** tick 3 → Assign → "Assigned (3 tasks)." (builder's TK6-4). Tick a Low task, filter to Urgent,
   tick one shown row → bar "2 selected" over 1 row → Mark done → "Marked done (2 tasks)."; the hidden task is
   `COMPLETED` in the database. **Failed** (finding 1).
4. **Two managers, race:** both on Unassigned, both press Take it → the first reads "You have this task now.", the second
   "Representative (Sample) already has this task" and the row leaves. **Held.**
5. **Read-only, wrong role:** Unassigned tab shows "You can view these tasks", no Take it, no badge, no Unassigned cases tab;
   `/tasks?tab=cases` falls back to My Tasks (read in `tasks-page.tsx:124`, not walked). **Held.**
6. **Error and recovery:** panel open, the task changed elsewhere → Done → "Nothing changed · This task changed. Reload to see
   it.", list refreshed, reopened panel shows the new priority. **Held.** Cancel with no reason → stopped on the field.
   **Held.** Cancel with 600 characters → "Please check the highlighted details." with nothing highlighted. **Failed**
   (finding 3).
7. **Empty:** Owner's My Tasks → "Nothing due. Tasks you are given or add show here."; a person with nothing due has no
   Home section. **Held.**
8. **Screen sizes:** 1440, 1024, 720 (200 %), 400, 375: no sideways page scroll, axe 0 on each tab. At 375 the row's Done is
   at x = 575, reachable only by scrolling the table sideways. **Failed** (finding 2, S7 phone cards).
9. **Keyboard only:** skip through the menu (Tasks entry with its count), one stop for the tab row (arrows move), the
   switch, Due today, Priority, Status, then per row: title, record link, Done; Restricted rows have no link stop; Escape
   closes the panel and focus returns to the title. **Held.**
10. **Boundary:** Home → Tasks ("see all") holds; the record pages' Tasks panel and Add a task are p5 (not walked).

## Data underneath
Take it: one assignee, the first. Done: `COMPLETED` once. Bulk: hidden ticked task changed (journey 3). Stale Done: nothing
written, version kept. Server enforced roles: Read-only had no change buttons and the people route needs `:assign`.

## Break it (15 min)
Long titles (240 × "W"), Arabic with emoji and an `<img onerror>` title render as text, wrap, no layout break. Unknown
`?tab=` falls back to My Tasks (code, not walked). Two tabs on the same task: covered by journeys 4 and 6. Found: journey 3 (Major), journey 6's
long reason (Major), journey 8 (Major).

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 2, 4 done end to end |
| Next step obvious | 1 | Home's "see all" lands on the same set; Take it and Done on the row |
| Plain words | 1 | concept §5 copy exact; Overdue in words |
| Feedback and state | ½ | the bulk bar counts rows not shown (journey 3) |
| Correct data | ½ | a hidden task marked done (journey 3) |
| Error recovery | ½ | over-long reason not said on the field (journey 6) |
| Accessibility and screen sizes | ½ | axe 0 and keyboard fine; 375 action off-screen (journey 8) |
| Speed | 1 | Home settles in under 2 s with its menu calls; one request per list, none per row (LCP not measured) |
| Visual quality | ½ | two filled buttons in the panel footer; phone table |
| Trust and sources | 1 | no AI; Restricted hides the record; times name their zone |
| **Total** | **7.5 / 10** | **Below the pass line (8).** No criterion at 0. |

## Fixes that raise the score, most valuable first
1. Keep the selection to the rows shown (correct data, feedback: +1).
2. Phone cards or hidden columns so Done/Take it are in view at 375 (accessibility, visual: +1).
3. The cancel reason's limit and error on the field (error recovery: +½).

## Could not test
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); LCP and CLS numbers
(`JOURNEY_STRICT=1` not run).
