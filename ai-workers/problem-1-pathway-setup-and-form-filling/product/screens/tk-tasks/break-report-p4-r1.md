# Break report: R1.75 p4 (PF-29f Tasks screens), round 1

Commit `26adfafcb` (branch `claude/elegant-ramanujan-6vxx42`), isolated copy http://localhost:4801, database `xr_studio_tk6`.
Scope: concept `tk-tasks/concept.md` r2.1, BR-1 to BR-8 and BR-10 to BR-12 (BR-9 and BR-13 are p5's and were not checked).
Actors: Owner + Case Manager `user-R`, Case Manager `user-T`, Case Officer `user-O`, a Read-only person added by SQL (`user-BRK-RO`), a SUSPENDED Case Officer added by SQL, and `user-S` in `sample-solo`.
Data I added (left in place): restricted tasks `aaaaaaaa-0000-4000-8000-00000000000{1..4}`, solo-firm tasks `…05` and `…06`, and tasks titled "BRK…".
Some sessions were dropped mid-run with "Signed in elsewhere", so another client seems to be signing in as `user-R` on :4801. Every result below was re-run.

## Findings

**B1 Blocker: bulk acts on ticked rows the filter has hidden, and "Select all shown" says they are shown** (BR-6, S2)
Steps: as `user-R`, Unassigned tasks; tick two Low tasks; set Priority to Urgent (two Urgent rows show, neither ticked).
Expected: the selection is limited to the rows on screen (or cleared), and the header checkbox is unticked.
Actual: the bar still reads "2 selected" and the header checkbox is **ticked**, because the code compares `picked.size === tasks.length` (2 = 2). "Mark done" then answered "Marked done (2 tasks)". It completed the two hidden Low tasks; the Urgent ones stayed OPEN (checked through the API).
Cause: `tasks-page.tsx:602` (the checkbox state) and `:598` (the bar sends `[...picked]`). `set()` at `:553` changes filters without touching `picked`. The same stale ids stay picked when a ticked row leaves the list after a refresh.
Evidence: `r-hidden-selection.png`.

**M1 Major: a bulk Assign overrides a Take it made in the meantime, with no warning** (BR-5, BR-6; "bulk while another changes")
Steps: `user-R` ticks "BRK3 urgent B" plus one more row. `user-T` takes "BRK3 urgent B" through the API. `user-R` uses bulk "Assign to" and picks Break reader.
Expected: the task taken meanwhile is refused ("one refused id refuses all", BR-6), or at least the taker's name is shown, as BR-5 does.
Actual: "Assigned (2 tasks)." In the database, "BRK3 urgent B" now belongs to Break reader, so `user-T`'s Take it was silently lost.
Cause: the bulk body carries ids only, with no version per id (`tasks-page.tsx:495`, PF-29c's `bulk.ts:25`). The screen also does not drop ids that have left the list since they were ticked.

**M2 Major: focus is lost after every row or panel action**
- Take it with the keyboard (Enter) on an Unassigned row: on success, and on a lost race, `document.activeElement` is BODY because the row has left the list.
- Done in the side panel: focus goes to BODY after it closes, because `returnFocus` is read while the opener still exists, and then the row is removed.
Expected: focus goes to the next row, or to the Notice or heading (`tasks-page.tsx:612` already has an h1 fallback, but it is not reached).
Impact: keyboard and screen-reader users lose their place after each action. Concept BIC-20 requires the page to be keyboard-complete.

**M3 Major: the panel's cancel reason is refused for reasons the person is never told** (BR-8, BIC-13)
The textarea allows 2,000 characters and line breaks (`task-panel.tsx:415`). The server allows at most 500 characters on one line (`service.ts:74`).
- A reason of 501 to 2,000 characters, or any reason with Enter in it, gets the warning "Nothing changed / Please check the highlighted details." Nothing is highlighted.
- The server's field text ("A reason: up to 500 characters", "One line, no hidden characters") is thrown away, because `refusal()` (`task-panel.tsx:357`) shows only `message`.
Fix direction: the field should take a single line with maxLength 500, and the server's `fields` should be shown on the field.

**M4 Major: at 375 px (and at 512 px, the width at 200 % zoom) the page is a sideways-scrolling table, not cards** (S7, UXL-09, UXL-11)
The 703 px table sits inside a 341 px scroller. Due, Priority, Assigned to and the 44 px Done / Take it buttons are all off-screen to the right: 15 of 15 buttons on My Tasks, 13 on Unassigned. The "Overdue" word is cut ("Overdu").
S7 asks for "cards with Done 44 px tall". The page itself does not scroll sideways (held).
Evidence: `w375_tasks.png`, `w512_tasks.png`.

**m1 Minor: a 409 leaves the panel stale** (concept state "conflict")
Steps: `user-T` opens a task. `user-O` changes its priority. `user-T` clicks Done.
Result: the panel shows "This task changed. Reload to see it." with the right wording (held). But the panel keeps the old snapshot (Priority Medium), there is no Reload control, and clicking Done again gives the same 409 every time. The person has to close the panel and open it again (`tasks-page.tsx:557`: `open` is never refreshed).

**m2 Minor: a tampered filter in the address strands the list** (address tampering)
`/tasks?priority=FOO` or `?status=FOO` shows "Could not load the tasks. Please check the highlighted details." and "Try again". Nothing is highlighted, and Try again repeats the 422.
The Priority select then shows "Any", so choosing "Any" fires no change; the person has to pick another value and then go back.
Expected: unknown filter values are ignored when the address is read (`useQueue`, `tasks-page.tsx:449-457`).
`?tab=cases` without the keys correctly falls back to My Tasks (held).

**m3 Minor: BR-10's "created by" is missing, and S1's "By" column became "Assigned to"**
The panel shows only the "Created" date (`task-panel.tsx:398`); the server gives `createdBy` only as `staff:<uuid>`.
In "Assigned to me" the "Assigned to" column always reads "me", so who gave the task is not shown anywhere (`tasks-page.tsx:602`).

**m4 Minor: the Unassigned cases tab differs from S3 and BR-7**
- Its columns are Case · Client · Next deadline · Opened. Stage and Type are missing, and BR-7 says "its rows show the stage".
- There is no Assign… for `agent/case:assign` holders, only Take it (`tasks-page.tsx:530-537`).
(The queue was empty on this copy; this is from reading the code.)

**m5 Minor: smaller issues**
(a) A tab's count changes meaning with the filters: My Tasks reads (15), and with "Due today or overdue" ticked it reads (9) (`countFor`, `:569`).
(b) The badge tooltip includes "· 0 unassigned cases" when there are none; the concept copy names only real counts.
(c) In the Assign pickers, four people are all called "Sample reader" with nothing to tell them apart. This is seeded data, but the picker has no second line such as an email.
(d) A firm task's "On" is "Firm", linked to `/tasks` itself, using a plain `<a>` that reloads the whole page.

## What held
- **Read-only** (`user-BRK-RO`):
  - Sees the tabs My Tasks and Unassigned tasks; Unassigned cases is not drawn, and `?tab=cases` falls back to My Tasks.
  - Sees "You can view these tasks", with no Take it, no checkboxes and no badge; the panel offers only Close.
  - The API refuses take (403 "You can view these tasks but not take them."), bulk (403), and `GET /people` (403).
- **Case Officer:** assign → 403; `/people` → 403; no badge (`{tasks:null,cases:null}`); Take it is offered (view.all + edit).
- **Restricted tasks:**
  - The list, Home and the panel show only "Restricted", with its tooltip, no link and no name, number or type.
  - The API answers `host:"RESTRICTED"`, `hostType:null`, `context:null`.
  - The assignee gets Done; cancel → 403.
  - An unassigned task on a host nobody may see is absent from the Unassigned list, its count and the badge (13 = 13).
  - Read-only gets 404 on it.
- **Cross-firm:** take, complete and GET on the `sample-solo` task → 404. Assigning to `user-S`, by single or bulk → 422. `/people` for `user-S` lists only its own firm. `/people` never lists the SUSPENDED person.
- **Races:** two concurrent Take it → one 200 and one 409 "Case officer (Sample) already has this task". In the UI the loser reads the name and the row leaves (BR-5). A stale complete → 409 "This task changed. Reload to see it."
- **Odd titles:**
  - 200 characters with no spaces, Arabic with emoji ZWJ sequences, and `<img onerror>` / `{{7*7}}` all render as wrapped text: no markup, no page error, no sideways page scroll.
  - Empty, blank, 201-character and multi-line titles are refused by the server.
- **Home:**
  - The count "9 due today or overdue" equals "My Tasks (9)" after "see all" (`/tasks?due=today`), with the same rows.
  - Overdue is shown in words and red.
  - "Times in Toronto time."
  - Not drawn when nothing is due (Read-only).
- **Keyboard:** the arrow keys move between tabs; Enter on a title opens the panel; Escape returns focus to the title. Blank cancel reason → "Give a reason for cancelling" on the field.
- **1024 px:** the table fits (766 px) with no scroll.

Screenshots are in the reviewer's scratchpad (not committed): `o-mine-1440.png`, `o-restricted-panel.png`, `o-home.png`, `o-badprio.png`, `r-hidden-selection.png`, `r-bulk-refused.png`, `t-409.png`, `w375_tasks.png`, `w512_tasks.png`, `w1024_tasks.png`.

Verdict: Block 26adfafcb
