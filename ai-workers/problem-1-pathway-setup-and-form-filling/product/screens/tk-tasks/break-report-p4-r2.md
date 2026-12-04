# Break report: R1.75 p4 (PF-29f Tasks screens), round 2

Commit `073acf221` (branch `claude/elegant-ramanujan-6vxx42`), isolated copy http://localhost:4801, database `xr_studio_tk6`.
Scope: concept `tk-tasks/concept.md` r2.1, BR-1 to BR-8 and BR-10 to BR-12. Deviations the PR body states (no "By" column, Unassigned cases without Stage, Type or Assign…, Edit… in p5) are not re-raised.
Actors: `user-R` (Owner + Case Manager), `user-T` (Case Manager), `user-O` (Case Officer).
Data added by SQL: a DEACTIVATED and a SUSPENDED maker; Restricted tasks `cccccccc-…-000000000001..4` on `case`, `fo_person` and `case_client` hosts nobody can open; tasks made by `system:sweeper`, by the deactivated person, by the suspended person and by `sample-solo`'s person (`…11..14`). Tasks titled "BRK2 …" were made through the API.
Two notes on the run:
- The sandbox restarted mid-run. The copy was started again with `isolated.sh tk6 4801 start` at 10:49, built from `073acf221`.
- Another session was walking the same copy (tasks "R2 walk A-C"), so tab counts moved under me. Each result below was read against the database.
- The branch moved to `0d1823b44` at 10:53. Nothing below was run on that commit.

## Round-1 findings re-tested
- **B1 (hidden ticks): fixed.** Tick two Low tasks, then set Priority to Urgent. The ticks clear, the bar goes away, "Select all shown" is unticked, and nothing hidden can be sent. Removing the filter brings back no ticks.
- **M1 (bulk over a Take it made meanwhile): fixed as reported.** Select all 18, then `user-T` edits one, then Mark done. The answer is "1 ticked task has changed since you ticked it … no longer ticked". Nothing moved (checked through the API), and the bar reads 17. A narrower race is left: see m1 below.
- **M2 (focus after actions): fixed for rows and the panel.**
  - Take it with Enter moves focus to the next row's title.
  - A lost race moves focus to the h1 (the list was empty).
  - Row Done moves to the next title; panel Done moves to the row now in its place.
  - The Reload after a 409 returns focus to the row's title.
  - Bulk is not fixed: see M2 below.
- **M3 (cancel reason): fixed.**
  - The field is one line with at most 500 characters: 700 typed keeps 500, and a pasted line break becomes a space.
  - A zero-width character gives "One line, no hidden characters" on the field.
  - A blank reason gives "Give a reason for cancelling" on the field.
  - Arabic with an emoji ZWJ sequence saves as typed.
- **M4 (narrow screens): fixed at 375, 512 and 639 px, but not between 640 and about 915 px.** See M1 below.
- **m1 (stale panel after a 409): partly fixed.** A Reload control now shows, and Done keeps answering the same 409 until it is used. Reload only closes the panel (`task-panel.tsx:60`, `onClick={onClose}`), and the person must open the task again. See m3 below.
- **m2 (tampered filter in the address): fixed.** `?priority=FOO`, `?status=FOO` and `?on=FOO` are ignored and the list loads (6 rows). See m2 below for the line under the table.
- **m3 ("created by"): fixed in the panel** ("by Representative (Sample), 3 Dec 2026"). The By column is a stated deviation. Its stated reason, that the answer has no maker name, is no longer true now that `createdByPerson` exists.
- **m5:**
  - (a) Tabs now count the whole list: fixed.
  - (b) A zero part is left out of the badge words: fixed in code.
  - (c) The three Assign pickers still list "Sample reader" with nothing to tell the people apart (seed data, as before).
  - (d) "Firm" is plain text and other hosts use an in-app `Link`: fixed.

## Findings on 073acf221

**M1 Major: from 640 to about 915 px wide (200 % zoom on 1280-1830 px screens) Done and Take it are off-screen** (S7, BIC-20 "200 % zoom", UXL-09)
Steps: My Tasks or Unassigned tasks; set the window width with Playwright and measure where the action buttons sit.
Results:
- **640-699 px:** the table is 668 px in a 606-649 px scroller. All 6 Done (and both Take it) buttons are right of the scroller, and they are 32 px tall.
- **700-767 px:** the table fits.
- **768-915 px:** the left menu appears. The scroller falls to 510-642 px and the buttons are off-screen again. 920 px and wider fit.
The fold (`WIDE = "hidden sm:table-cell"`, `tasks-page.tsx:21`) switches at 640 px, but the table needs about 670 px after the menu takes its share.
At 200 % zoom, 1366 px becomes 683 px, and 1536, 1600 and 1680 px land at 768-840 px. Most laptops at 200 % zoom therefore get a sideways-scrolling table whose row action cannot be seen. This is the round-1 M4 defect at the widths that BIC-20's "200 % zoom" actually produces. The page itself does not scroll sideways (held).
Evidence: `r2/w820_tasks.png` (the Done column cut at "Representati…"); the measurements are in `r2/u8.mjs`'s output.

**M2 Major: focus is lost after every bulk action** (BIC-20, the same class as round-1 M2)
Steps (keyboard only): Unassigned tasks; Space on a row's box; Tab to Mark done; Enter.
Result: "Marked done (1 task)." is shown and `document.activeElement` is BODY. The bar unmounts because the ticks are cleared (`tasks-page.tsx:213` `setPicked(new Map())`), and nothing sets `focusAfter`.
The same happens when a bulk is refused with "N ticked tasks have changed …" and every ticked row has moved: the bar disappears and focus is on BODY.
Expected: focus on the said Notice, the first row, or the h1, as row actions now do.

**m1 Minor: a Take it between `check()`'s re-read and the bulk send is still overwritten** (BR-5, BR-6)
Steps: tick "BRK2 urg2" plus others. Hold the bulk POST with `page.route`. While it is held, `user-T` takes "BRK2 urg2" (200), then the POST goes on. Bulk Assign to Case officer.
Result: "Assigned (17 tasks)." "BRK2 urg2" now belongs to Case officer, and `user-T`'s Take it was lost without a word.
`check()` (`tasks-page.tsx:184`, called at `:83`) narrows the window to one round trip. The bulk body still has no version per id, and `bulk.ts` reassigns an assigned task without question. Only a server-side check closes it (PF-29c).

**m2 Minor: "N tasks match these filters" when no filter is sent** (BIC-19, counts say what they count)
`?status=FOO`, `?on=FOO` and `?priority=FOO` give "6 tasks match these filters" with the full list. `?tab=unassigned&status=COMPLETED` and `?tab=unassigned&who=by` give "2 tasks match these filters", although status and who are not sent on that tab. Cause: `filtered` read the address keys. `0d1823b44` changes it to "the filters sent" (`queryOf`); I have not run that commit.

**m3 Minor: "Reload" does not reload** (concept state "conflict")
After a 409 the Notice offers Reload, which closes the panel (`task-panel.tsx:60`). The task is not re-read, so the person has to find the row and open it again. If a filter now hides the row, focus goes to the h1 and the task is out of sight. Either name the control for what it does ("Close and see the list") or re-read the task into the panel.

**m4 Minor: a record filter that hides your own Restricted tasks says "Nothing due"**
`user-O` has 2 Restricted tasks (on a case and a person). On=Cases or On=Leads and prospects shows the empty text "Nothing due. Tasks you are given or add show here." and no "0 tasks match" line. Hiding them is the agreed no-leak rule (#4470 I2, held). But the empty text says there are no tasks at all, rather than "No task matches these filters".

**m5 Minor: the one-task read has no maker name**
`GET /api/platform/tasks/:id` (`service.ts:221-223`) does not return `createdByPerson`, while `mine`, `unassigned` and `home` do. The p4 panel opens from list rows, so nothing visible breaks today. But BR-10's panel answer (concept S8 names `GET …/tasks/:id`) differs from the list's: p5's record panel, if it reads one task, would lose "by …".

## What held
- **Created by:**
  - A system maker (`system:sweeper`) and another firm's maker (`staff:<sample-solo id>`) give the date only, with no name and no id.
  - A deactivated maker reads "by (Inactive) Gone maker (Sample)", and a suspended one "(Inactive) Paused maker (Sample)".
  - An upper-case `staff:<UUID>` resolves.
  - A Restricted task names its maker but not its record.
- **On filter:**
  - `hostType` takes the four values. A Restricted task appears under no record filter, for `user-O` and `user-R`, in `mine` and `unassigned`, so the type is never confirmed.
  - The unassigned `case_client` Restricted task is absent from the list, its count and the badge (2 = 2).
  - A raw `hostType=FOO` on the API → 422.
- **Bulk:** "one refused refuses all" holds with select-all (nothing moved).
- **375 px:**
  - Folded rows show On · Due · Priority under the title, and Take it / Done are 44 px tall and inside the viewport.
  - The bulk bar wraps with no control off-screen.
  - The panel is full width with no sideways scroll.
- **1024 px:** the table fits (766 px).
- **Restricted rows in the folded line:** "Restricted" with its tooltip and no link.

Scripts and screenshots: the reviewer's scratchpad `r2/` (`u1`-`u9.mjs`, `w375_un.png`, `w820_tasks.png`, `409.png`, `sa-changed.png`); not committed.

Verdict: Changes 073acf221
