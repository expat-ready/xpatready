# Break report: UI-10, the tab row opens records only (R1.80)

Branch `claude/ui-shell-c-ui10-tab-row`, head c2f59a7784338d32391e47872d35dc70c1a4a4a0. Breaker (logic), 18 Dec. Isolated copy `brk10` on :4830
(`AI_LIVE=off PLATFORM_IDENTITY=local`), the sample firm's Owner through the stand-in (sample-firm), US$0. Walked with a Playwright
script (scratch only, not committed) that does the same set-up as `tests/check_tab_row.ts`: 16 Sample leads and one Sample case.
Rules checked: brief UI-10 and concept §11.4, §11.5 F11. Code: `web/src/components/workspace.tsx` (ws), `workspace-tabs.ts` (wt).

## Must

**M1. Back reopens a tab that was closed to make room, and the row then holds 13 tabs.**
Steps: from /home, open leads L0…L11 one after another (12 tabs). Open L12, so L0 closes (least recently used). Press browser Back 12 times.
Expected: at most 12 tabs. L0 comes back only by closing another tab, as when it opens from a link.
Seen: on L0's history entry, L0 opens again with no cap check. The kept list then holds 13 lead tabs (`B records after Back x12: 13`).
Cause: `pop()` adds a new tab when no tab matches (ws:322-324) and never calls `roomFrom`.

**M2. Undo after further changes brings the closed tab back on top of 12, so the row holds 13 tabs.**
Steps: open 12 leads, then open L12 (L0 closes, and the message says so with Undo). Close L12 (Alt+Shift+W). Open L13 (12 tabs again).
Then click Undo while the message is still shown (it stays 10 s).
Expected: Undo is refused, or it makes room first. The row never holds more than 12 tabs.
Seen: 13 lead tabs: L0…L11 plus L13 (`A after undo records: 13`).
Cause: `undo()` removes `u.opened` only if that tab still exists. Otherwise it inserts `u.tab` with no count check (ws:270-278).

**M3. A typed address or reload at the cap closes a pinned tab, with no Undo.**
Steps: 12 lead tabs, all pinned (pinned through the kept list). Clicking a link to a 13th lead is correctly refused with "…each is pinned
or has unsaved changes…". But typing L12's address in the address bar (or opening it in this browser tab) does something else.
Expected: as with a link, no pinned tab closes. Per ws:9-10 and wt:93-94, a pinned tab is "never closed to make room".
Seen: L11 is gone, and only 11 tabs are still pinned (`C pinned left: 11`). The message reads "12 tabs were open, the most at once, so one was closed to show this page.", with no Undo.
Cause: `load()` falls back to `…filter(!pinned).pop() ?? …filter(record).pop()` (ws:140). By the same line, when every unpinned tab has
unsaved changes, one of them is closed without asking. That part is read from the code, not walked.

## Should

**S1. A tab opened in the background is the next to be closed.** At 12 tabs, from Home, Ctrl-click lead L12, then Ctrl-click L13.
Expected: the tab closed is the least recently used of the earlier tabs. Seen: L12, opened a second earlier and never shown, is closed (`E after ctrl 14th`: L12 gone, L1…L11 kept). Cause: `add()` gives a background tab `used: 0`, the oldest value (ws:212).
Opening several records in the background at the cap keeps only the last one.

**S2. A reload forgets the least-recently-used order.** Open L0…L11, then show L0, then L1, then L5, and reload. Open L12.
Expected: L2 closes, since it is the least recently used. Seen: L0 closes (`F closed: ["L0"]`), even though it was shown third from last. `used` is not kept: `load()` sets it to the position in the list (ws:124).

**S3. All LMIA files are one "record", so only one opens at a time, and its tab is labelled "Clients and cases".**
`/clients/lmia-files/:id` (CS-98s1a) matches `^/clients/[^/]+`, which gives the key `/clients/lmia-files` for every file (wt:70).
Opening a second file from the first moved the same tab: kept list `[{"path":"/clients/lmia-files/bbb","title":"Clients and cases"}]`.
Expected: each file is its own tab with its own label. Or, if a file is not a record, it shows in the view and makes no tab.
Walked with ids that do not exist; the key and the label come from the code (the file page calls no `useTabTitle`).

**S4. Ctrl-click and middle-click on a case from a staff page open a browser tab, not a background tab.** On /home, Ctrl-click a link
to `/cases/<id>`, then middle-click it. Seen: the row stays empty and 2 browser tabs open (`O ctrl case from home`: pages 1→2→3). A lead
opens in the background as the rule says. The header comment (ws:12-13) says "Ctrl/Cmd-click or middle-click on a record's link opens
its tab in the background". Cases and clients are cut out by the person-area guard (ws:338, BR-1). If that is meant to stay, the tech lead
should confirm it, and the comment and check should say so.

## Minor

- **m1. After a list from before UI-10 is restored, tabs keep their old labels until each is shown.** Kept list: Home, Calendar, a lead titled
  "Lead", Tasks, a lead titled "x", Email. After a reload the row reads `["Lead", "x"]`, not "Lead · name". The case titles of the old
  lists (number only) will look the same. ws:111/121 keep the stored title, and the label is set only when the tab mounts.
- **m2. One client can be open twice, under two labels.** `/cases/clients/user-P` gives "Client A", and `/clients/<id>` for the same
  person gives "Sample Client A". They are separate tabs side by side (`N client row`), because the two record keys differ (wt:68-70).
- **m3. The Undo message is gone after 10 s.** Focus does not move to it, so a keyboard user can miss it (WCAG 2.2.1, timing adjustable).
  Any later message ("Link copied.") also replaces it, and the Undo goes with it. If the record has since been reopened elsewhere,
  Undo does nothing and says nothing (ws:275).
- **m4. Signing in in place can silently drop a kept tab.** `joinKept` slices to `TAB_CAP` and counts the view as a tab (wt:36), so 12
  kept records plus the shown view lose the last record. Read from the code, not walked.

## What held

- Menu clicks replace the page. Home, Tasks, Calendar and Email made no tab (Back/Forward walk). Calendar and Email in the row: none.
- Back/Forward across the view and record tabs. Home → L0 → Tasks → L1 → Calendar, then Back ×4 and Forward ×4: each step showed the right
  page, record tabs came forward for record addresses and the view for the others, and the row never gained a page that is not a record.
  Back after closing a tab reopens that tab (by design, ws:316).
- The same record never opened twice from a link. A case is labelled "Sample Client A · C-2026-00002", a lead "Lead · <name>".
- With 12 pinned tabs, a link to a 13th is refused with a clear message. LRU skips the shown tab and tabs with unsaved changes (code).
- Close all with one unsaved tab asks once, naming the tab. Cancelled, it closes nothing, which is acceptable.
- At 390 px and at 512 px (1024 at 200 % zoom): one tab, "+4" and "Close all" at 28 px high. The +N list opens inside the window, and the page never scrolls sideways.
  Screenshot (scratch): k-390-more.png.
- Undo is focusable (tabindex 0). No page errors in any walk.
- Two browser windows: each window keeps its own list (sessionStorage per window, `storeOf(owner)`). Read from the code only, not walked.
