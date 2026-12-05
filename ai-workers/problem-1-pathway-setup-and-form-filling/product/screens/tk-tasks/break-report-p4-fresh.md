# Break report: R1.75 part p4 (PF-29f, the Tasks screens), fresh run at b7fe96fdd

Breaker, 3 Dec 2026. Scope: concept r2.1 BR-1 to BR-8 and BR-10 to BR-12 (BR-9 and BR-13 belong to p5). Copy: http://localhost:4801 (db xr_studio_tk6), `PLATFORM_IDENTITY=local`. I did not read the earlier p4 break or review reports.
People: user-R (Owner and Case Manager) for the main walks. I added my own people by SQL: `p4f-ro` (Read-only), `p4f-bf` (Billing / Finance), `p4f-cm` (Case Manager) and `p4f-co` (Case Officer). For cross-firm checks I used user-S (sample-solo). Test data I left in the copy: 3 Restricted tasks (`b4f00000-…-0001/2/3`, on case ids that do not exist), about 15 "P4F …" firm tasks, and 105 "P4F many" tasks assigned to p4f-cm. Screenshots are in the session scratchpad (`…/scratchpad/shots/`). They are not committed.
The PR body declares these deviations, so they are **not counted as findings**: no Stage or Type column on Unassigned cases, no Assign… on cases, Edit… moved to p5, no ⋯ menu.

## Major

**M1. Lists stop at 100 rows and the rest cannot be reached (BR-1, BR-4).** `useQueue` always asks for `limit=100` (`tasks-page.tsx:41`). The page ignores the answer's `next` cursor, and the footer only says "Showing 100." (`:227`).
* Steps: p4f-cm had 105 assigned tasks plus 1 more, due 10 to 24 Dec. Open /tasks.
* Expected: every one of my tasks can be reached (a "Show more" or paging).
* Actual: 100 rows. The tab says "My Tasks (106)" and the footer says "Showing 100. Times in Toronto time." There is no control to load more, so the 6 latest-due tasks never show unless a filter happens to include them. The same applies to Unassigned tasks: a manager can only Take it or bulk-select the first 100.

**M2. The bulk bar's controls have no accessible name (axe: serious).** At `tasks-page.tsx:93, 95, 97`, `<Field label>` wraps a `<span>` that holds the control and its button, so the label is not tied to the control.
* Steps: as p4f-cm, open the Unassigned tab and tick one row, then run axe-core at 1440 and at 375.
* Expected: 0 serious (concept §6, BIC-20).
* Actual: `select-name` ×2 (`select[data-task-bulk-to]`, the Priority select) and `label` ×1 (the Due date input), at both widths. A screen-reader user hears two unnamed combo boxes and an unnamed date field. The side panel with the cancel reason open passed axe with 0 serious.

## Minor

* **m1. Bulk can still undo a Take it that someone else just won (BR-5, BR-6).** The defence is a re-read in the browser (`check()`, `tasks-page.tsx:84-86, 185-190`). `/bulk` takes no versions, so a Take it that lands between the re-read and the POST is overwritten.
  * Steps: as user-R, tick A and B on Unassigned (filtered to Urgent). Hold the bulk POST (Playwright route). As p4f-cm, Take it on A. Let the POST through with Mark done.
  * Actual: "Marked done (2 tasks)." A is now COMPLETED, still assigned to P4F case manager, `completedBy` user-R. Neither person is told. Assign to would also move A away from its new owner.
  * Why Minor: the window is one round trip, and the change can be undone and is audited.
* **m2. The side panel says nothing when a task is overdue (BR-2: "Overdue" in words).** The panel's Due row prints `dueWords` only (`task-panel.tsx:64`). It shows "2 Dec, 06:01", while the row and Home both say "Overdue · 2 Dec, 06:01".
* **m3. Wrong words when a task with no owner is assigned.** Assigning an Unassigned task from the panel says "Task reassigned." (`task-panel.tsx:82`, the same text either way). It should say "Task assigned." or name the person.
* **m4. Focus after a refusal goes to the panel, not the field.**
  * Assign… to a person suspended after the picker loaded: the field shows "This person is not active: choose someone else.", but focus lands on the dialog `DIV`.
  * A cancel reason that is only blanks and a zero-width space: the same thing happens.
  * Code: `task-panel.tsx:38-42` sets the error but never focuses the field.
  * The suspended person also stays in the picker, because `peopleQuery` keeps its list for 60 s (`:11`) and is not refreshed after the refusal.
* **m5. The "Restricted" explanation is mouse-only.** "You cannot open the record this task is on" exists only as a `title` attribute on a non-focusable span (`task-panel.tsx:19`). Keyboard and touch users cannot reach it (BIC-14).
* **m6. The pickers cannot tell two people with the same name apart.** The Assign/Reassign picker and the bulk "Assign to" list show `name` only. With two Read-only people both named "Sample reader" (made by `check_tk6_tasks_browser.ts` runs), the panel offers "Sample reader" twice. `/tasks/people` returns no email or role to tell them apart.
* **m7. The reason given for "Assigned to" instead of "By" no longer holds.** The PR body says the concept's "By" column became "Assigned to" because "the task answer carries `createdBy` as an actor id, not a name". This change adds `createdByPerson` to every task answer, so the name is now available. Meanwhile, on "Assigned to me", "Assigned to" is the same person (me) on every row (screenshot `mine-1440.png`). The person who gave me the task is visible only in the panel.
* **m8. The bulk due date is a bare native date input** (`tasks-page.tsx:97`). In this locale it shows "mm/dd/yyyy", while the rest of the page writes dates as "3 Dec 2026". It does not accept a typed "22 Nov" (UXL-13).

## What held
* **Permissions per role, through the API:**
  * Read-only and Billing are refused Take it, Done, Assign, bulk and the case Take it (403, with the server's own words).
  * The Case Officer gets 200 on Take it and is refused Assign and bulk (403).
  * `GET /tasks/people` gives 403 without `:assign`. It returns only the caller's firm (user-S sees only its own person), and leaves out deactivated or suspended staff.
  * The badge is `{tasks:null,cases:null}` for Read-only, Billing and the Case Officer, so no badge is drawn.
* **Permissions per role, on screen:**
  * Read-only and Billing see the Unassigned tab with "You can view these tasks" and no Take it, checkboxes or Done. In the panel they get only Close.
  * The Case Officer gets Take it, Done and Cancel task…, with no checkboxes.
  * The tabs follow the keys: a tampered `?tab=cases` falls back to My Tasks for Read-only and Billing.
* **Restricted (BR-3):**
  * A task on a case nobody can see shows "Restricted" in the row, the panel and Home, with no link, name, number or type (0 `<a>` in the panel). Its assignee can still read the details and mark it Done.
  * An unassigned Restricted task is absent from Unassigned, from the tab count and from the badge (the badge equals the visible list, 11 = 11).
  * For an Owner, Take it on that task is a 404, and so is bulk.
  * Cross-firm: user-S gets 404 on GET, take and complete, and the bulk answer says "could not be found".
* **Races and stale versions:**
  * Two browsers clicking Take it: the winner reads "You have this task now."; the loser reads "Representative (Sample) already has this task" and the row leaves the list.
  * A panel opened before another session's edit gets a 409 "This task changed. Reload to see it." The Reload button re-reads the task (now showing Urgent), and Done then succeeds.
  * Done on a row that someone else had already closed says "This task is already closed."
  * Signing in as another person drops every `pf` cache (`session.ts:36`).
* **Home (BR-11):** the count equals My Tasks with "Due today or overdue" (3 = 3, the same rows, overdue first). "see all" opens `/tasks?due=today` with "3 tasks match these filters."
* **Address tampering:** `priority=<script>`, `status=ARCHIVED` and `on=evil` are never sent to the API. Titles such as `<img src=x onerror=…>` show as text.
* **Long and non-English text:** a 190-character title in Latin, Japanese and Arabic, a 170-character single word, and a 4,900-character description all wrap, with no sideways scroll.
* **Widths and keyboard:**
  * No sideways page scroll at 375, 820, 1024, 1440 or 640 at 200 % zoom. Rows fold below 1024 and Take it and Done stay in view. The panel fits at 200 %.
  * Keyboard: the tabs move with the arrow keys, Enter on a title opens the panel, and Escape returns focus to that title.
  * After Done, Take it or Assign, focus moves to the row now in that place. Focus stays inside the panel.
* **Speed:** 106 tasks render their first rows in 543 ms.

Verdict: Changes b7fe96fdd

## Re-check at bd1d2c3d0 (round 4 is 8c834c7bc; the merge of origin/main does not touch tasks/)
Own copy: `isolated.sh tk6b 4803` (stopped afterwards; its database is removed). People: user-R, plus by SQL `p4f-cm` (Case Manager) and `p4f-bf` (Billing). Data: 230 unassigned firm tasks.

**Fixed:**
* **M1 (lists stop at 100): fixed.**
  * Unassigned now reads "Unassigned tasks (230)", 100 rows, "Showing 100 of 230.".
  * Show more → 200 rows, then 230 (230 unique titles), and the button goes away.
  * A Take it race on row 216 (third page) still names the winner. Both lists drop to 229 rows, and focus moves to the row now in its place.
* **M2 (unnamed bulk controls): fixed.** axe-core finds 0 serious with the bulk bar open. The labels are "Assign to", "Priority" and "Due date". The Set buttons are named "Set the priority" and "Set the due date".
* **m2 (no Overdue in the panel): fixed.** The panel's Due row reads "Overdue · 30 Nov, 23:59".
* **m3 (wrong words on first assign): fixed.** It now says "Task assigned." when the task had no owner.
* **m4 (focus after a refusal): fixed.**
  * An assignee suspended after the list loaded: the field error shows and focus goes to the "Assign to" select. The suspended person is no longer offered.
  * A blank cancel reason, and one that is only a zero-width space: focus goes to the reason input.
* **m7 (no By column): fixed.** "Assigned to me" shows a **By** column (the maker: "P4F case manager (Sample)" on a task p4f-cm made for me). "Assigned by me" shows "Assigned to".

**Declared, not fixed (questions or deviations in the PR body; not counted against this PR):**
* m1: bulk takes no versions, a server gap, with a PF-29c follow-up recommended.
* m5: the Restricted explanation is a `title` tooltip only.
* m6: two people with the same name look the same in the pickers.
* m8: the bulk due date is the native date input.

**New: one Minor.**
* **r1. After Show more, focus sometimes falls to `<body>`.**
  * Code: `more()` (`tasks-page.tsx:204`) records the row count, waits for `fetchNextPage()`, then focuses row n in a `requestAnimationFrame`.
  * Steps: on Unassigned, Tab to Show more and press Enter, then Enter again on the next Show more. 3 runs of 2 presses each.
  * Expected: focus on the first added row ("P4F un 018", then "P4F un 090").
  * Actual: on 2 of the 6 presses (one whole run), `document.activeElement` was BODY. On the other 4 it was the right row.
  * Clicking with a mouse worked 6 of 6 times, so keyboard users lose their place intermittently.
* **Not a finding:** "Select all shown" after loading all 230 rows, then Set priority, is refused in words: "Choose up to 200 tasks at a time.", nothing changed (BR-6).

Verdict: Approve bd1d2c3d0cf6d229153e96e53926e50073b858db
