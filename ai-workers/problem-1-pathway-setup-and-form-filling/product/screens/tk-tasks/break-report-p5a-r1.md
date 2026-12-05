# Break report: R1.75 part p5a (PF-29f, the Tasks panel on records, Add a task, Edit…), round 1 at f7d3cbf3b

Breaker, 3 Dec 2026. Change under test: `git diff 94afa879a f7d3cbf3b`. Scope: concept r2.1 BR-9 and BR-8's Edit… (BR-13 is out of scope). Copy: `isolated.sh tk7b 4807`, `PLATFORM_IDENTITY=local`, AI off. It is now stopped and its database dropped.
**Environment note (not a finding):** the shared checkout was being edited during my run (the builder's uncommitted fixes for review r1). My first copy loaded a half-written `queries.ts` and answered 500 to every hidden record. I re-ran every check below on a clean `git worktree` at f7d3cbf3b (removed afterwards), and the 500 did not appear there.
People: user-R (Owner and Case Manager, moved by SQL into a Vancouver office), user-T (Case Manager, Toronto, the firm zone), user-O (Case Officer), user-S (sample-solo). I added two people by SQL: `BR reader` (Read-only) and `BR billing` (Billing / Finance).
Records: leads L1 (owner R), LT (owner T) and L2 (owner T), which was engaged into individual prospect PR. Corporate prospect CPR (Acme, primary contact Cleo). A person merged into L1's person. A real case and its client, opened through `openCase`. "Everyone sees all" was switched off and on by SQL.
Screenshots are in the session scratchpad (`…/scratchpad/br/shots/`). They are not committed.

## Major

**M1. After a merge, a lead's tasks disappear from its own panel (BR-9: "merged people").** `on()` reads `hostId: q.id` only (`api/src/platform/tasks/queries.ts:181`). A merge moves the lead to the surviving person (`duplicates/merge/service.ts:156`) but leaves `plat_task.host_id` on the merged person.
* Steps:
  1. Lead L-00009 on person "Merged" has the task "BR task on to-be-merged person".
  2. Merge that person into Ana: `fo_lead.person_id` → Ana, `merged_into_id` set, as the merge does.
  3. Open the lead page. It asks `on?type=fo_person&id=<Ana>&contextType=LEAD&contextId=<L-00009>`.
* Expected: the lead's task is listed.
* Actual: `200 {label:"Ana Sample · Lead L-00009", items:[]}`, and the panel says "No open task on this record." The same task is still in R's My Tasks, linked to that same lead page. Asked with the old person's id, the task comes back, so the host check passes and only the list misses it. The prospect page has the same gap: a merged subject's lead-time tasks are dropped.

**M2. Edit… after a conflict can never save until the page is reloaded (BR-8 Edit…, "stale versions").** The dialog shows the 409 as text (`add-task-dialog.tsx:65`) but does not re-read the task. Neither the record panel nor /tasks refreshes its list after the refusal. Edit… then reopens the same old copy (`tasks-panel.tsx:99-101`, `tasks-page.tsx` `onEdit`).
* Steps:
  1. As R on the case page, open "BR stale edit", then Edit….
  2. user-T PATCHes the task (title and Urgent) → 200.
  3. R changes the title and clicks Save changes.
* Result:
  * R reads "This task changed. Reload to see it." There is no Reload button in the dialog.
  * Cancel → focus returns to the row, which still shows the old title.
  * Edit… again opens the old title and Low priority. Saving gives the same 409, every time.
  * Only a browser reload recovers. Walked on the record panel and on /tasks: the same on both.
* p4's side panel has a Reload for this case (`onReload`); the Edit dialog does not use it.

**M3. Focus is lost to `<body>` after Done on a record (WCAG 2.4.3; concept §6 keyboard).** Done sets `focusAfter = t.id` (`tasks-panel.tsx:59`). After the refresh the task sits inside the folded "Done and cancelled" `<details>` (`:84`). `querySelector` finds its title, so the fallback to the heading is never used (`:55`). `.focus()` on an element inside a closed `<details>` does nothing.
* Steps: on lead L1, press Done on "BR double click".
* Expected: focus on the task or on the "Tasks" heading.
* Actual: `document.activeElement` is BODY, so a keyboard user starts again from the top of the page. The same happens after Cancel task… in the side panel when the folded list is closed. It works when the list was opened first.

## Minor
* **m1. Tasks the reader cannot see push their own tasks off the panel, and reveal that hidden tasks exist.** The 200 cap is applied before `views()` filters what the reader may see (`queries.ts:185-187`).
  * Setup: 205 lead-time tasks on Ben from T's lead, which O cannot see. O owns prospect PR, and "everyone sees all" is off.
  * Result: O's PR panel answers `items:[]`, `more:true`. It says "No open task on this record" and "Showing the first 200 tasks." O's own two tasks are missing, including one assigned to O.
  * With everyone-sees-all on, R also gets only the first 200 (by due date) and has no way to reach the rest (as p4 M1).
* **m2. The "record's office zone" (BR-9) is never used.** Every host answers `zone: null` (`front-office/tasks-host.ts:58, 62`; `case-tasks-host.ts` the same). So `recordZone` falls back to the reader's zone (`tasks-panel.tsx:65`).
  * Example: R (Vancouver) adding on T's Toronto lead gets "Vancouver time".
  * It is named correctly in the dialog, so no time is wrong without notice.
* **m3. A Restricted task's row does not say "Restricted" (BR-3).**
  * Steps: on PR, O sees the lead-time task assigned to them as `Title · No due date · Medium · Case officer (Sample) · Done`.
  * The row has no "Restricted" word (`elsewhere` skips RESTRICTED, `tasks-panel.tsx:23`). Only the side panel says it.
* **m4. Time and date typing.**
  * "9:30" is refused ("A time such as 17:30", `add-task-dialog.tsx:41`); only "09:30" passes.
  * `parseDay` takes any word starting with a month's three letters: "22 Mayonnaise" → 22 May 2027, "1 Decimal" → 1 Dec 2027.
  * The hint under the field shows the day it read, so the risk is low.
* **m5. Enter sends the Add again while one is in flight.** The form's `onSubmit` ignores `busy` (`add-task-dialog.tsx` form, `:73`).
  * Steps: Enter ×3 with the POST held for 1.5 s.
  * Result: 3 POSTs. The Idempotency-Key kept it to one task, so only the extra requests remain. Double-clicking Add task sent 1 POST.
* **m6. BR-9 against BR-3: a prospect's lead-time tasks are hidden from its owner when the lead was someone else's.**
  * Setup: "everyone sees all" off; PR owned by R; L2 owned by T.
  * Result: R's PR panel lists only "BR prospect task". "BR lead-time task on P2 by T" is left out, although BR-9 says "lead-time ones included".
  * The code follows the host rule (AG-13-67). Recorded as a conflict for the lead to settle, not fixed here.

## What held
* **GET /platform/tasks/on: 404 where the reader may not see the record.**
  * A lead owned by another person, with sees-all off (O and R on T's lead).
  * Another firm's client and lead (user-S).
  * A person paired with another person's prospect.
  * A person with no context.
  * A random context id.
  * Read-only on a prospect it does not own.
* **The same route also refuses bad requests:** 422 for an extra or repeated parameter and for a bad id; 401 with no token.
* **The route is fast:** 36-51 ms with 210 tasks on one person.
* **Roles through the API:**
  * Read-only and Billing: POST and PATCH refused (403). user-S: 404.
  * O may Edit (200). O cannot give a task to T (403, the server's words) and cannot change the assignee through PATCH (422).
* **Roles on screen:**
  * Read-only and Billing (case page, staff sign-in): the list shows, with no Add a task and no Done. Their side panel offers only Close.
  * A Restricted task's assignee gets Done but no Edit…, and the panel says "On Restricted".
* **Hidden characters and limits:** titles of only zero-width spaces, only non-breaking spaces, or with a right-to-left override are refused on the field. A 41-character category and 5,001 characters of details are refused on their fields.
* **Long and non-English text:** a 200-character unbroken title and Arabic/Japanese/emoji titles wrap at 375, with no sideways scroll at 375, 820, 1440, 200 % zoom (720×450) and 200 % of 1024 (512×384).
* **Screen size and access:**
  * axe: 0 serious on the panel and the dialog at every width.
  * Done and Add a task are 44 px tall below 1024.
  * Add task stays reachable in the dialog at 375×667 and at 200 % zoom.
* **Keyboard:**
  * The dialog opens on the title. Tab goes title → date → time → who → priority → category → details → Cancel → Add task.
  * Escape with typed text asks "Discard your unsaved changes?".
  * Focus returns to Add a task after closing the dialog, goes to the new task's title after Add, and goes to the title after Reopen.
* **Due dates and zones:**
  * Edit of a Toronto-zone task by a Vancouver reader keeps Toronto, and the hint names it.
  * Clearing the date saves `dueAt: null`.
  * The end of the day round-trips (23:59 shows as no time).
  * "29 Feb" reads as 29 Feb 2028.
  * "31 Feb", "11/22/2026" and dates outside 2000-2100 are refused.
* **Pages:**
  * Corporate prospect: lists and adds on the primary contact.
  * Individual prospect: lists the lead-time task with "On … Lead L-…" (sees-all on).
  * Case page with no staff sign-in: the sign-in form is offered in the panel and no rows show (axe 0, no repeated element ids).
  * A hidden lead's page says "Lead not found" and draws no panel.

Verdict: Changes f7d3cbf3b

## Re-check at 01c834035 (fixes: `git diff f7d3cbf3b 01c834035`)

Breaker, 3 Dec 2026. I tested on a clean `git worktree` at 01c834035 with a fresh copy (`isolated.sh tk7b 4807`), the same seed and people as round 1, and "everyone sees all" switched off and on by SQL. The copy is stopped and the worktree removed.

### Round 1 findings
| Finding | Status | Evidence |
|---|---|---|
| M1 merge | **Fixed** | After merging "Merged" into Ana, lead L-00005's panel lists "BR merged-person task", and Ana's own lead L-00001 does not. A merged duplicate's lead task shows on Ben's prospect. user-S still gets 404. |
| M2 stale Edit | **Fixed in data, new problem in the screen (R1)** | After a 409, Reload re-reads the task: the form shows T's title and Urgent. The next Save sends `{"version":2,"description":"mine again"}` and lands (v3, "Task changed."). The list refreshes after the 409. |
| M3 focus after Done | **Fixed** | Done with the folded list closed → focus on H2 "Tasks · 1 open". With the list open → focus on the finished task's title. |
| m1 cap | **Not fixed (R2)** | See R2 below. |
| m3 Restricted row | **Fixed** | O's row reads "… Case officer (Sample) · On Restricted · Done", with no link. axe 0 serious. |
| m4 typing | **Fixed** | "9:30", "0930", "17.30" and "17h30" read as times. "22 Mayonnaise", "1 Decimal" and "22 ma" are refused. "22 novem", "Sept" and "2026/11/22" read as dates. |
| m5 Enter | **Fixed** | Enter ×3 with the POST held for 1.5 s sends 1 POST. |
| Edit sends only changes | **Held** | The PATCH bodies hold only the changed field. Save with no change sends no request and closes the dialog. |
| m2, m6 | **Not fixed, as declared** | Not counted again. |

### New in this round
**R1 (Major). Clicking Reload also sends the old Save again, so the dialog keeps saying the task changed.** The Reload button sits inside the `<form>` (`add-task-dialog.tsx:94`). `Button` sets no `type` (`components/ui/controls.tsx:37`), so it is a submit button.
* Network log of one click on Reload: `GET /tasks/:id 200`, then `PATCH /tasks/:id 409` with the old version (`{"version":1,"description":"mine"}`).
* The second 409 replaces "Reloaded: this is the task as it is now…" with "This task changed. Reload to see it." and Reload again. Each further Reload does the same.
* The form does show the fresh task, and a Save after it does work. But on screen this is the same endless "Reload" message M2 reported, so the user is never told the reload worked.
* The same happens on the cancel race: after T cancels the task, the dialog only closes on a later Save.

**R2 (Minor). m1 is still there, and now it is silent.** `on()` reads at most 201 rows (`read(true, ON_CAP + 1)`) *before* `views()` filters them, so the fix only changed what `more` counts.
* Steps:
  1. With sees-all off, O owns prospect PR. Before the bulk tasks, PR's panel lists "BR lead-time given to O" (Restricted, assigned to O).
  2. Add 205 lead-time tasks O cannot see, due sooner.
* Result: `items:[]`, `more:false`. The panel says "No open task on this record." with no "Showing the first 200" line, and O's own assigned task is gone.

**R3 (Minor). The new calendar picker is a trap for keyboard users.**
* The `<input type="date">` has transparent text (`text-transparent`), yet it adds 4 tab stops (month, day, year, calendar button). They are invisible, between the date field and the time field.
* Typing "12252030" into it puts "0002-12-25" in the typed date field. The first year digit fires `onChange`, `parseDay` refuses year 2, and `value={day ?? ""}` then clears the picker, so the rest of the year is lost.
* Mouse picking and the typed field work. axe: 0 serious at 375, 1440 and 200 % zoom (720×450), with no sideways scroll.

### Still held
* `GET /platform/tasks/on`: 404 for another firm's client and lead, a person paired with someone else's prospect, and a random case id.
* Read-only: reads the case's tasks (200), and gets 403 on POST.

Verdict: Changes 01c834035
