Title: screens: UI-10 (R1.80, F11) — the tab row opens records only (clients, cases and leads)

## What and why
**UI-10 (R1.80; brief `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-10.md` on `lead/2026-12-18-l20-handover`; concept `screens/UI-SHELL-POLISH/concept.md` §11.4, §11.5 F11, §13 item 6; mockups `design/mockups/tabs-1440.png`, `tabs-390.png`; P-1063).** Film 1 path (P-1107). SETTINGS-NO-TAB (#7572) did the first part: settings and My account pages stopped making tabs. This PR does the rest. Only a case, a client or a lead opens as a tab. Every other page shows in one view, and the row never draws that view.

**The rules, each held by `tests/check_tab_row.ts`:**
* **Menu clicks replace the page.** A click in the side menu shows its page in the view. The view gets a fresh router, so the old page never stays hidden in the DOM while the new page's code loads (ADOPT-03, QA-860). Unsaved changes on the page being replaced are asked about first.
* **Only records are tabs.** A case and its own pages (`/cases/<id>/**`), a client (`/cases/clients/<login>`, `/clients/<id>`) and a lead (`/front-office/leads/<id>`) each get one tab. Labels read "<client> · <case number>" (the client's name comes from the case already read, never a sign-in id) and "Lead · <name>". The same record never opens twice. A Ctrl-click or middle-click on a record opens its tab in the background. On any other page it keeps the browser's own behaviour.
* **Close.** Each tab has a 24 × 24 px ×. A middle-click or Alt+Shift+W closes the tab. A tab with unsaved changes shows a dot and asks before it closes (one question covers all such tabs).
* **Right-click menu** (`workspace-tab-menu.tsx`, new): Close, Close others, Close to the right, Close all, Pin tab, Copy link. Shift+F10 and the ContextMenu key also open it; it stays inside the window; Escape gives focus back to the tab.
* **"Close all"**, a 28 px button, from 3 open tabs. It keeps a pinned tab.
* **At most 12.** A 13th record closes the least recently used tab that is unpinned, not shown and has nothing unsaved. A message says so, with "Undo". Undo brings that tab back and closes the 13th. After two review rounds and one break round, the same rule holds on a link, Back or Forward, Undo, a typed address and a reload. A record opened by its typed address counts as just used (review r2 I1). The Undo message stays until it is dismissed (×) or replaced. Its Undo is live only while the tab that made room is still open. Closing that tab, one by one or by Close all, withdraws the message (review r2 I2). A sign-out or a change of person clears it too, so the next person never sees the last person's record (review r3 I1). A tab closed to make room on Back also comes with Undo; on a typed address or a reload the message has no Undo (the page was loaded fresh). When every tab is pinned or unsaved, nothing closes. A link then opens nothing; a typed address shows the record's list in the view. Either way the message says why.
* **"+N".** Tabs that do not fit fold into "+N", measured against the row's width. The list opens on its first item.
* **Pinned tabs** stay first, with a pin icon (an svg, never an emoji).
* The row shows at every width, the phone's included (concept §11.4). The old phone "Open items" menu is gone.

**Files.** App: `web/src/components/workspace.tsx`, `workspace-tabs.ts` (the rules with no React: `recordOf`, `isRecord`, `sameItem`, `rowOf`, `roomFrom`, `recordTitle`, `fitCount`, `oneView`), `workspace-tab-menu.tsx` (new). Checks: `tests/check_tab_row.ts` (rewritten). Module rows: `MODULE.rows/UI-10.md` (new), `MODULE.rows/PF-31.md` (its entry-point words follow the new rule). `frame.tsx`, `runtime/cases.tsx`, `case-index.tsx`, `modules/platform/*` and `controls.tsx` are untouched.

**Not following the brief silently.** These suites are outside the brief's file list. I edited them because each one asserted the rule UI-10 replaces (a page as a tab), and they failed on this head:
* `check_pf31_multitab_browser.ts`: the multi-tab lines (T1–T3, T6, T7, the cap, 375 px) now walk two leads. The office lines (T4, T5, T5b, T5c, Close) walk an office shown in the view. The B1 and round 3/5 lines reach the office by its address rather than its tab.
* `check_basics_nav_page_crumb_browser.ts` R3, `check_basics_nav_record_name_browser.ts` N9 R2/R3 ("Lead · name"), `check_basics_nav_tab_title_browser.ts` R2 (the menu's Home in place of Home's tab), `check_qa860_find_slash_tabs.ts` T3s (a lead's tab; the check makes its own lead).
* `check_ir12_front_door_browser.ts` BR-7: a list kept from before UI-10 with two pages loads as one view. The reviewer found the first version of this edit weaker than before (I3). It now holds the original claim on a record's tab: a lead's tab keeps its typed phone, the same element, while the view fails at `/_throw`.
* `check_adopt13_settings_hub_browser.ts` DW4 and `check_qa1078_typed_address_tabs_browser.ts`: the background tabs are leads.

The fresh reviewer read each edit for intent. Its verdict: all keep their intent except IR-12 BR-7, which is fixed as described above.

Card unchanged: `web/src/components/MODULE.md`. No entry point, invariant, table or test on the card changes; the row items are in `MODULE.rows/UI-10.md`.

## Done when, with evidence
Each suite ran on its own fresh isolated copy (`tools/isolated.sh`, never :4400). Live AI off, US$0, no model call.
* **`check_tab_row.ts`, 63 lines.** It had 59 at e9a4a243. Review round 2 added R6b's 3 lines and made the M2 line stricter; round 3 added R6b's sign-out line. Results are under "Runs" below.
* **It fails on main for the new rules.** Run as it is against main's code, it stops at load: main's `workspace-tabs.ts` exports none of `fitCount`, `recordOf` and the rest. Run with the rules file taken from head (so the browser lines can run) against main's app, see "Runs".
* **Its breaker lines fail on c2f59a7 and pass now.** On the head before the fix round, 54/59: S0 LMIA, R6 M2 (Undo makes a 13th), R6 M1 (Back makes a 13th), R6 M3 (a typed address closes a pinned tab) and R7 failed. On e9a4a243: 59/59.
* **Shots.** `check_tab_row.ts` writes `ui10-tabs@1440.png`, `ui10-tabs@390.png` and `ui10-cap-undo@1440.png` to `SHOTS_DIR`. They are not committed: screenshots under `product/screens` stay on the copy that made them (`.gitignore`, P-674).
  * From the second fresh run, each was put beside its mockup (`design/mockups/tabs-1440.png`, `tabs-390.png`) and looked at. Both widths show what the mockups show: a pinned first tab with a pin icon, the 24 px ×, "+N", "Close all" at the right end and the six-item tab menu.
  * At 390 the menu is shown open, so it covers part of the row.
  * Any run of the check makes the shots again.

### Runs
* **On ca840d90 (after review round 2), `run-suites.sh --only`, each on a fresh copy:** all 8 passed.

  | Suite | Result |
  |---|---|
  | check_tab_row.ts | 62/62 |
  | check_pf31_multitab_browser.ts | 77/77 |
  | check_ir12_front_door_browser.ts | 57/57 |
  | check_adopt03_error_boundary_browser.ts | 88/88 |
  | check_qa1078_typed_address_tabs_browser.ts | 10/10 |
  | check_qa1078_join_kept.ts | 10/10 |
  | check_qa860_find_slash_tabs.ts | 7 passed |
  | check_x1_tabs_focus_browser.cjs | 48/48 |

  `check_tab_row.ts` also passed 62/62 on a second fresh copy (r2a) with the same code: two passes on fresh copies.
* The other six suites in the table below (basics_nav ×3, adopt13, pf6a, signin_landing) passed on e9a4a243. Round 2 changed nothing they walk.
* **`run-suites.sh --only` on e9a4a243 (cloud session, 18 Dec):** each of these 14 suites ran on its own fresh copy and passed.

  | Suite | Result |
  |---|---|
  | check_tab_row.ts | 59/59 |
  | check_pf31_multitab_browser.ts | 77/77 |
  | check_adopt03_error_boundary_browser.ts | 88/88 |
  | check_adopt13_settings_hub_browser.ts | 45/45 |
  | check_basics_nav_page_crumb_browser.ts | 20/20 |
  | check_basics_nav_record_name_browser.ts | 7/7 |
  | check_basics_nav_tab_title_browser.ts | 26/26 |
  | check_ir12_front_door_browser.ts | 57/57 |
  | check_qa1078_typed_address_tabs_browser.ts | 10/10 |
  | check_qa1078_join_kept.ts | 10/10 |
  | check_qa860_find_slash_tabs.ts | 7 passed |
  | check_pf6a_frame_browser.ts | 52/52 |
  | check_signin_landing_browser.ts | 22/22 |
  | check_x1_tabs_focus_browser.cjs | 48/48 |
* **`check_tab_row.ts` twice on two fresh copies** (tr1 and tr2), on the final code (e9a4a243 plus the m3 change): 59/59 both times.
* **On main** (main's `workspace.tsx` and `workspace-tabs.ts` in place, no tab menu; 69cecc30d2):
  * As it is, the check stops at load with `SyntaxError: … does not provide an export named 'fitCount'`.
  * With the rules file taken from head, 17/26, and then it stops. The FAIL lines:
    * R1: a menu entry and a reload of Email make tabs.
    * R2: there is no "Lead · name" label; Home does not replace the page; a lead opens a second time; Ctrl-click on Calendar makes an in-app tab.
    * R4: Alt+Shift+W.
    * R5: there is no "Close all" button, and the check stops there.

## Review round 1 (fresh reviewer, head c2f59a7): Changes, 3 Important, 3 Nit, 1 Pre-existing
`screens/UI-SHELL-POLISH/review-ui10.md`; journey 8/10.
* I1 two LMIA files shared one tab: an LMIA file (`/clients/lmia-files/**`) is no longer a client record. It shows in the view, like the LMIA list. S0 holds this.
* I2 the cap was checked only on a link: fixed on Back, Undo and a typed address or reload (see the rules above). R6 holds each case.
* I3 IR-12 BR-7 weakened: rewritten on a lead's tab (above).
* N1 `MODULE.rows/PF-31.md` words updated; `MODULE.rows/UI-10.md` lists `check_tab_row.ts`.
* N2 "+N" opens on its first item.
* N3 a tab opened in the background counted as least recently used: it now counts as just used.
* P1 (pre-existing): see the question below.

## Break round 1 (screen-breaker, head c2f59a7): 3 Must, 4 Should, 4 Minor
`screens/UI-SHELL-POLISH/break-report-ui10.md`.
* M1 Back, M2 Undo and M3 a typed address at the cap: fixed (review I2).
* S1 background tab used first: fixed (N3). S2 a reload forgot the used order: the order is now kept with the tabs. S3 LMIA: fixed (I1).
* S4 is pre-existing and needs the tech lead's ruling; see below.
* m1: a kept list from before UI-10 shows old labels until each tab is opened. m2: the same client can open under two addresses (`/cases/clients/<login>` and `/clients/<id>`). m4: a sign-in can count the shown page against the 12 (`joinKept`, read in code only). All three are left as they are, named here; they belong to a later row.
* m3: the Undo message no longer goes away by itself (WCAG 2.2.1); review round 2 added its dismiss × (I2).

## Review round 2 (fresh reviewer, whole head 027cbeb): Changes, 2 Important, 3 Nit; all fixed in ca840d90
`screens/UI-SHELL-POLISH/review-ui10-r2.md`; journey 7.5/10. Every round 1 and break finding was confirmed fixed at the root, except S2 (only partly fixed, now I1) and m3 (whose change made I2).
* I1: after a typed address, the wrong tab closed at the cap. `load()` now marks the tab it shows as the most recent. R6b holds this.
* I2: the Undo message never went away, and came back stale after Close all. Fixes: a dismiss ×; withdrawn when its new tab is closed; R6b holds "no old Undo after Close all".
* N1: the M2 line pressed Undo only if it was there. It now asserts that Undo is offered while the 13th is open and withdrawn once it is closed.
* N2: Back that closes a tab now offers Undo. N3: the "every path" claim is reworded and the hand-over is filled in.
* Proof: on 027cbeb's `workspace.tsx` the check gives 58/62. The 4 FAIL lines are the M2 line and the three R6b lines. With the fix: 62/62.

## Review round 3 (fresh reviewer, whole head e14184d): Changes, 1 Important, 1 Nit
`screens/UI-SHELL-POLISH/review-ui10-r3.md`; journey 9/10. Round 2's fixes were confirmed at the root.
* I1: the Undo message outlived a sign-out. The next person saw the last person's lead, and Undo put it in their row. Two fixes:
  * The message is cleared on a sign-out and on every change of person.
  * Undo is live only while its new tab is open, both when the message is drawn and in `undo()`. This also covers a tab removed without `closeMany`.

  R6b holds it: sign out with Undo showing, sign in as another person, open a lead. Expected: no Undo, no earlier title, one tab.
  * On e14184d's `workspace.tsx` (put back for the run, isolated copy r3c, cloud session) this line fails: 62/63.
  * With the fix: 63/63 (copy r3b).
* N1: dismissing the message now puts focus on the shown tab (or the row's first tab), and the button is named "Dismiss message".

## Review round 4 (fresh reviewer, whole head 11c2dbca): **Approve**, 0 Important, 2 Nit
`screens/UI-SHELL-POLISH/review-ui10-r4.md`; journey 10/10. A fresh reviewer also approved the records-only head e55335e (`qa/reviews/claude-ui-shell-c-ui10-tab-row.review-r5.md`). Both round 3 findings were confirmed fixed at the root, and no new bug was found.
* Nit N1, left for a later row: when 13 leads are opened at machine speed, the Undo message can name a tab by its placeholder ("Lead · Work"), because the closed tab never finished loading its own name. At 150 ms a page the names were right.
* Nit N2: the hand-over below is brought up to date.

### Runs on 11c2dbca: the builder's own run (`run-suites.sh --only`, each suite on a fresh copy), not the reviewer's

| Suite | Result |
|---|---|
| check_tab_row.ts | 63/63 (also 63/63 on copy r3b: two fresh passes) |
| check_pf31_multitab_browser.ts | 77/77 |
| check_ir12_front_door_browser.ts | 57/57 |
| check_qa1078_typed_address_tabs_browser.ts | 10/10 |
| check_x1_tabs_focus_browser.cjs | 48/48 |
| check_signin_landing_browser.ts | 22/22 |

## CI `fast` on a0fad06c (3 sweeps that pass on main): fixed
* BK-2: the "+N" button has `aria-expanded` and no fold arrow. It is a menu button that opens the list of folded tabs, and concept §11.4 draws it as "+N", so it is now listed in `tests/check_bk2_fold_outs.ts` beside the other menu buttons. That file is outside the brief's list; this is the reason.
* BK-3: the row's `<nav ref aria-label="Open items">` matched the "nav with no name" trail pattern because of the attribute order. The name now comes first: `<nav aria-label="Open items" ref>`.
* PL-22c: "Close all" used `rounded-md`, which is not a token radius; it now uses `rounded`.
* Locally: check_bk2 16/16, check_bk3 159/159, check_pl22_tokens_guard 28/28; `tsc` and `eslint` clean.

## Review round 6 (fresh reviewer, diff since 11c2dbca, head 426a1309): **Approve**, 0 Important, 1 Nit, 1 Pre-existing
* Record: `product/qa/reviews/claude-ui-shell-c-ui10-tab-row.review-r6.md`.
* N1 (taken): Close all now uses `rounded-lg` (8 px), as the mockup's `.closeall` draws it (`shell.html:142`, `--r`). That is still a token radius: check_pl22_tokens_guard 28/28.
* P1 (for a later row): the check_bk3 "nav with no name" pattern depends on the order of the attributes.

## CI `types` on 426a1309: fixed
* `tests/check_tab_row.ts(370)` TS2322: the wait returned `string | false`. It is now `!!(...)`, a boolean. Locally `node product/tools/typecheck.mjs`: PASS, no new type errors (15 known, 0 fixed).

## Review round 7 (fresh reviewer, diff since 426a1309, head 3acdc237): **Approve**, 0 Important, 0 Nit, 0 Pre-existing
* Record: `product/qa/reviews/claude-ui-shell-c-ui10-tab-row.review-r7.md`; posted on the PR as `Reviewer: Approve 3acdc237c2c546495aecfde59fdd9ee7e9a9d34d`.
* `wip-cap`: the tech lead answered that no change is needed here; a slot comes as merges land.

## CI `parts (2)` on a71e16d4: spacing ratchet, fixed
* `check_pl10_tokens.ts` (UI-BAR-ENFORCE): spacing off the 4 px grid in web/src was 616, above SPACE_BASELINE 613. This branch's row files had 7 (main 4), so +3 were ours.
* All 7 are now on the grid: `pt-2`, `gap-2` (×2), `-mr-2`, `px-3` (×3: "+N", Close all, the tab menu items). web/src now counts 609. I left SPACE_BASELINE as it is (`tools/type-scale.mjs` is outside the brief).
* Locally: check_pl10_tokens 81/81, `tsc` and `eslint` clean; on a fresh copy check_tab_row 63/63 and check_pf31_multitab 77/77.

## Review round 8 (fresh reviewer, diff since 3acdc237, head ad9e32de): **Approve**, 0 Important, 0 Nit, 0 Pre-existing
* Record: `product/qa/reviews/claude-ui-shell-c-ui10-tab-row.review-r8.md`; posted on the PR as `Reviewer: Approve ad9e32de997e657ebe4f6b136ad4ccd1abea36a8`.
* Against the mockup, every change is 2 px: the tab gap is now the mockup's 8 px; "+N" and Close all have 12 px side padding (mockup 10); the row is 44 px (mockup 40). SPACE_BASELINE could drop to 609: the ratchet owner's call.

## Queue test run (draft #7837): rq07b, a form left behind a new record's tab, fixed
The tech lead found it (comment on this PR, 19 Dec): `check_case_rq07b_links_page_browser.ts:145` failed on both tries. After "Open the case", Back showed the client page with no "New case" button.
* **Cause:** UI-10 opens the new case in its own tab, so the client page stays mounted behind it, where before it was replaced. `NewCasePanel.open()` moved to the case and returned without closing the panel or clearing `sending`/`busy`. Back then showed the panel still open and busy for good.
* **Reproduced** on main merged with 4ec79280 (the pre-fix head): rq07b failed at line 145 (`waiting for [data-new-case]`); the new `check_tab_row.ts` R11 failed too. (`check_tab_row.ts` R11 Back: `panel: 1, ready: false`.)
* **Fix (`runtime/clients.tsx`):** once the case is made, the panel closes and its link goes (`done()`) before the move. The panel unmounts, so nothing can be sent twice. The test is unchanged.
* **Sweep:** every place that saves and then moves to a case, a client, a lead, or from one of those to another page:
  * `runtime/clients.tsx:396`, the offer card's "Open a case?": fixed by reading the code (no step). The card hides itself once the case is made (the offer is used and is read again), so Back shows no busy card, and a second press cannot send.
  * `runtime/clients.tsx:521`, the New case panel: fixed (above), held by R11.
  * `runtime/lmia/open-file.tsx:82`, Open an LMIA file from a company client: fixed by reading the code (no step). The panel closes before the move (an LMIA file is not a record, so the client page stayed behind with the filled form).
  * `modules/front-office/sales/lead-page.tsx:129`, Engage on a lead: fixed by reading the code (no step). The panel closes before the move to the prospect (the lead stays in its tab).
  * `modules/front-office/sales/add-lead-panel.tsx:83` and `modules/front-office/sales/lead-owner.tsx:36` (assign away): already close their panel before the move. No change.
  * `modules/front-office/retainers/retainer-card.tsx:29`: the prospect page is not a record, so the move replaces the page in the same view. No change.
  * `runtime/readiness.tsx:344`, `runtime/representative-review.tsx`: moves inside the same case (one tab). No change.
  * `runtime/case-links.tsx:114`, "New case from this case": no form is sent, but the client page read its `?newCaseFrom=` preset only when it mounted. With the client's tab already open, the move showed that tab and the preset was lost (no panel). Fixed (`runtime/clients.tsx:228`): the client page reads the preset on every address change, opens the linked panel, then clears the address. Held by the new R12.
  * **Not fixed, outside the brief:** `runtime/cases.tsx:339`, "Open a case" on /cases. `onDone` moves to the new case without closing the dialog (`close()` is not called unless the address had `?open=`). /cases is a view page, so it stays behind the new case's tab, and Back would show the dialog again (closed while hidden, open on return). `runtime/cases.tsx` is on this row's never-touch list: for the tech lead.
* **New step, `check_tab_row.ts` R11:** a won client and its first case are made; the client page › New case › Open the case › the new case in its own tab › Back: New case is there, no panel is open, nothing is busy, one case was made.
* **Runs on main merged with this branch:** rq07b 25/25, `check_tab_row.ts` 66/66, `check_pf31_multitab_browser.ts` 77/77 (each on a fresh copy, `run-suites.sh --only`). The merge was local only (main merged into this branch has no conflict; P-270): this branch is not merged with main.

* **New step, `check_tab_row.ts` R12 (the reverse case, tech lead's ask):** from the case made in R11 (its client's tab still open), "New case from this case" (in More actions on main since UI-6): the client tab is shown, the panel is open and says "Linked to <number>", there is no second client tab, `newCaseFrom` has left the address, nothing was made.

## Review round 9 (fresh reviewer, diff since ad9e32de, head dd4406e2): **Approve**, 0 Important, 2 Nit
Nits: list `lead-owner.tsx` in the sweep, and say which sweep fixes have no step. Both are done in the sweep list above. Record: `qa/reviews/` r9.

## Review round 10 (fresh reviewer, diff since dd4406e2, head a97304c8): **Approve**, 0 Important, 2 Nit, 1 Pre-existing
* N1 `runtime/clients.tsx:279`: "New case from this case" with a half-filled New case panel already open on the client tab rebuilds the panel, so its fields are cleared. Before, the link was lost instead; kept as a trade, for the tech lead.
* N2 `components/workspace.tsx:510`: a tab with unsaved work, shown again after the person changed, is not refreshed later once saved (each request already goes as the current person). Kept, for the tech lead.
* P1 `runtime/clients.tsx:475-487` (pre-existing): the New case panel never reports unsaved work to the workspace. For a later row.
Record: `qa/reviews/` r10, `Reviewer: Approve a97304c8bda45442e97bff79e3bb7f2dc5541820`.

## The other queue failures on draft #7837 (shards 13, 17, 24, 46), checked one by one
The tech lead named rq07b. I ran each of the other failed shards on plain main and on main merged with this branch:
* **bk3_frame_browser (shard 24):** passes on the merged code (431/431). Not this branch: the queue run's failure did not come back.
* **BK-4a BR-8 (shard 46): this branch's, fixed.** Passes on main (48/48), failed on the merged code. The case's release pill opens the Studio as the Configuration author; before UI-10 Back mounted the case again, so it ran as the new person. Now the case stays in its tab, so it kept the old person. Fix (`components/workspace.tsx`, TabHost): a tab shown again after the person changed mounts its page afresh, as Back did, never while it holds unsaved work. Now 48/48 on the merged code.
* **UI-6 D1 (shard 13): this branch's, fixed.** Passes on main (38), failed on the merged code: at 390 one shown case drew a row of one tab, which pushed the case header's tabs below the fold. Fix (`components/workspace.tsx`, WorkspaceStrip): on a phone (under 48 rem) the row is drawn only from two tabs, or when the view is shown beside a tab; the lone record keeps its tab in the list (it is still there when a second one opens). Now 38 passed on the merged code. `check_tab_row.ts` P2 and `check_pf31_multitab_browser.ts` T10 now test this rule. **Challenge, for the tech lead:** this departs from the UI-10 mockup at 390 (`tabs-390`), which draws a row for one record; UI-6's rule, the record's own tabs above the fold, wins on a phone. Say if the mockup should win instead.
* **R1c axe target-size (shard 17): this branch's, fixed.** Reproduced on the merged code (147/148, `target-size (1): .group`). Cause: a lone case now shows the row at 1024 and 1440, and once the page scrolls, the case page's sticky "On this page" index (`top-14`, the same place as the row) slides over the row's tab, which axe reads as a tab covered down to 7 px. **Fix, second form (see "CI `parts (2)` on 7ffcb800" below):** while a case index is in the document, the row is not sticky and scrolls away with the page (`components/workspace.tsx`, the strip's `[body:has([data-case-index])_&]:relative`); `runtime/case-index.tsx` is not touched. On the branch: R1c 148/148, including the 1 s speed budget.

### Runs on main merged with this branch (each on a fresh copy)
On 5da72170 merged with main eb021cd2: rq07b 25/25, `check_tab_row.ts` 68/68, `check_pf31_multitab_browser.ts` 78/78. On the code before the slot fix (725e2f89 merged): `check_tab_row.ts` 68/68, `check_pf31_multitab_browser.ts` 78/78, rq07b 25/25, BK-4a 48/48, UI-6 38 passed, bk3_frame_browser 431/431; R1c: axe passes after the slot fix (see above; run by hand, `run-suites.sh --only` takes only `tests/check_*`).

## CI `parts (9)` on 5da72170: UI-1b C2, fixed in the test
`check_ui1b_crumbs_browser.ts` (merged to main after this branch began) failed twice: "UI-1b C2 1440 case: the title starts within 64 px of the header's foot — {gap: 101}". 101 = 64 + the 37 px tab row, which UI-10 draws under the header for a lone record at 1440. C2 guards against the old where-line band; the row is not that band. The step now measures from the foot of the lower of the header and the drawn row; nothing else in the test changed. To edit a file that exists only on main, main was merged into this branch (70da36ea, no conflict). On the branch: `check_ui1b_crumbs_browser.ts` 47/47.
* **Review round 11 (fresh reviewer, diff since a97304c8, head 829808a0): Approve**, 0 Important, 1 Nit (the C2 label and header comment still say "the header's foot"; left for a later row, no test change after approval). Record: `qa/reviews/` r11.
* **Tech lead's answer (19 Dec):** the phone rule stands (UI-6 wins below 768 px; the `tabs-390` mockup gives way). The round 10 Nits and P1 wait for a later row.

## CI `parts (8)` on 7ffcb800: BASICS-NAV R3, fixed in the test
`check_basics_nav_page_crumb_browser.ts` failed twice: "R3: Cases' place line ends \"Cases\"" read `{trail: [], place: "Cases"}`. The R3 line is this branch's own UI-10 edit; it still read the trail's last item, but UI-1b (now on main) lists only parents in the trail and gives the page's name as the place. The step now checks the place is "Cases" and that no "Clients and cases" appears. On main the suite passes (20/20, main's R3 still expects tabs); on this branch before the fix it failed. After the fix, on the branch, every test file this branch changes passes: `check_basics_nav_page_crumb_browser.ts` 20/20, `check_adopt13_settings_hub_browser.ts` 45/45, `check_basics_nav_record_name_browser.ts` 7/7, `check_basics_nav_tab_title_browser.ts` 26/26, `check_bk2_fold_outs.ts` 16/16, `check_ir12_front_door_browser.ts` 57/57, `check_qa1078_typed_address_tabs_browser.ts` 10/10, `check_qa860_find_slash_tabs.ts` 7; with `check_tab_row.ts`, `check_pf31_multitab_browser.ts` and `check_ui1b_crumbs_browser.ts` above.

## CI `parts (2)` on 7ffcb800: IR-6 jumps landed under the index, fixed in the app
`check_ir6_case_overview_browser.ts` failed twice (S2, S3, S4: a section jumped to lands at 117 px, under the index's foot at 146 px; S2: the index under the frame's bar). Cause: this branch's first R1c fix moved the index below the row (`--ws-top`), but `case-index.tsx` builds its jump offset and its "current section" line on the index sitting at 56 px (`--case-jump` = 56 + index + 16). That file is on the never-touch list, so the first fix is withdrawn: the index sits at `top-14` again, and instead the row stops being sticky while a case index is in the document (only the shown tab's page is), so it scrolls away and is never covered. Elsewhere the row stays sticky as before. On the branch: `check_ir6_case_overview_browser.ts` 46/46, `check_tab_row.ts` 68/68, `check_pf31_multitab_browser.ts` 78/78, `check_ui6_case_header_browser.ts` 38, R1c 148/148 (the speed budget passes too).
* **For the tech lead:** on a case page, the open records' row is no longer in view once the page scrolls; it is back at the top of the page. From the keyboard, Alt+PageUp and Alt+PageDown still switch tabs and Alt+Shift+W closes one; no menu lists the open items. Switching keeps each page's scroll place: a tab's focus no longer scrolls the page (round 13, I1), held by the new `check_tab_row.ts` R13 (it fails without the fix: back at 0). To keep both in view, `case-index.tsx` would read `--ws-top` for its place and its jump: a later row, since that file is on this row's never-touch list.
* **CI `parts (10)` on f602d6ef: `check_ui1b_crumbs_browser.ts`, this branch's, fixed.** Clicking the case page's Back link timed out: the row's tab intercepted the click. Cause: the case-page row was made `relative` but kept `top-14`, so it was drawn 56 px below its place, over the Back link and the crumbs (C2's gap read 0). Fix: `top-0` with `relative`. UI-1b 47/47.
* **Runs on the branch with these fixes:** `check_tab_row.ts` 69/69, `check_ui1b_crumbs_browser.ts` 47/47, `check_ir6_case_overview_browser.ts` 46/46, `check_pf31_multitab_browser.ts` 78/78, `check_ui6_case_header_browser.ts` 38, `check_basics_nav_page_crumb_browser.ts` 20/20, R1c 148/148.
* **Found while testing R13, for the tech lead:** a scrolled case tab, left for another tab and shown again, comes back 187 px lower than it was left (600 → 787, the same content 187 px higher on screen). It does the same with the row sticky everywhere, as on main, so it is not caused by where the row sits; it is in the tab's scroll restore or the page's refresh on showing. Before round 13's fix it came back at the very top. R13 holds what is fixed (not pulled back up; the row not sticky on a case page); the drift is left open.
* **Other pages' scrolling:** unchanged. Only a page with the case index (a case page) gets the non-sticky row; every other page keeps the sticky row as before.
* **Review round 14 (fresh reviewer, diff f602d6ef..a91320f4): Approve**, 0 Important, 2 Nit (R13 has no upper bound while the drift is open; `rowFixed` would read better as `rowPosition`), 1 Pre-existing (the 187 px restore drift, `workspace.tsx:197`: a single-frame `scrollTo` before the page settles, the reviewer's unconfirmed guess). Left for the tech lead; no test change after approval. Record: `qa/reviews/` r14.
* **Review round 13 (fresh reviewer, diff 245fdec1..f602d6ef): Block**, 2 Important, 1 Nit, all fixed: I1 a tab's focus (`focusTab`) scrolled a case page back up to the row, so a scrolled case tab lost its place: now `focus({ preventScroll: true })`, new step R13 (it fails without the fix); I2 this bullet claimed shortcuts that do not exist: corrected above; N1 `--ws-top` stayed at 93 px once the row had scrolled away: now the row's foot or the header when the row is not sticky.
* **Review round 12 (fresh reviewer, diff 829808a0..245fdec1, the R3 test line): Approve**, 0 Important, 1 Nit (R3 could use R2's stricter form). Not posted separately: the head moved on for the IR-6 fix; round 13 covers it.

## Merged with UI-4b (#7786) and main, on the tech lead's word (19 Dec 13:25 IST)
Batch failures covered: CI `parts (7)` on 8e66297a (`check_as2cs_share_browser.ts` S3, not reproduced, below); earlier ones: `parts (2)` IR-6, `parts (8)` BASICS-NAV R3, `parts (9)` and `parts (10)` UI-1b, each fixed in its section above.
UI-4b goes first, so this branch now carries #7786's head `b6943ef2` and current main. It must not land before #7786. One conflict, in `tests/check_tab_row.ts`: UI-4b edited main's older S2 at 390 and S6's wait at 1440; this branch rewrote that file. Resolved by keeping UI-10's version and carrying UI-4b's drawer step (`header [data-menu-button]` opens the phone menu) into P1 at 390. S6's wait was not needed: UI-10 has no S6, and nothing at 1440 uses the drawer.
* **Fresh review r15** (merge resolution, this branch against #7786's head, this section): Approve f0a4484b, 0 Important, 1 Nit (this sentence).
* **On the merge** (fresh copy each): `check_tab_row.ts` 69/69 (four times, across UI-4b heads 42de9931, 583564a0 and b6943ef2), `check_pf31_multitab_browser.ts` 78/78 (×3), `check_ui1b_crumbs_browser.ts` 47/47 (×3), `check_adopt13_settings_hub_browser.ts` 45/45 (×3), `check_as2cs_share_browser.ts` 51/51 (×2).
* **CI `parts (7)` on 8e66297a:** `check_as2cs_share_browser.ts` S3 (the pop-up stayed blank within 15 s). Not reproduced: 51/51 on main, on this branch merged with main, and twice on the UI-4b merge. This branch doesn't touch the share code.
* **The 187 px scroll-restore drift:** the same on main, so not this PR's (tech lead, 19 Dec). Logged as a Minor for after Monday.

## Question for the tech lead
Breaker S4 / review P1 (pre-existing, `workspace.tsx` person-area guard, on main as well): a Ctrl-click or middle-click on a case or a client from a staff page (Home, Leads) opens a **browser** tab, not a background tab in the row. The case area runs as a different person (Lead 13), so this PR leaves it. The brief's rule says records open as tabs. Should staff pages open cases in the row, as a new backlog row?

## Risk
The tab list's stored form gains `used` (the order). A list kept before UI-10 loads as its records plus one view (S0 "one view", QA-1078 join). Rollback is reverting this PR.

## Hand-over
* **State:** the queue's test run (draft #7837) failed on 5 shards. Four were this branch's and are fixed: rq07b (a form left behind a new record's tab: sweep, R11; the reverse case: R12), BK-4a (remount after the person changes), UI-6 (the phone rule) and R1c axe (the case index under the row). bk3_frame_browser passes on the merged code. Results are in the two sections above. Earlier: the code and checks were done at ad9e32de.
* **Review:** a fresh reviewer gave a full Approve in round 4 (11c2dbca), after three rounds of Changes, all fixed. Each push since had a diff-only fresh review (REVIEW.md §6): r5 e55335e, r6 426a1309, r7 3acdc237, r8 `Reviewer: Approve ad9e32de997e657ebe4f6b136ad4ccd1abea36a8`. Each verdict is posted on the PR. `reviewer-gate` passes on 3d1a2fab.
* **Breaker:** no open Must. M1–M3 are fixed and held by R6; S1–S3 are fixed.
* **`check_tab_row.ts`:** 63/63 on two fresh copies (and again after the spacing fix), and it fails on main.
* **Shots:** compared with the mockups at 1440 and 390, before the 2 px spacing fix (round 8 lists what moved).
* **Film 1 walk:** not walked separately. Its tab steps are `check_tab_row.ts` R1–R10: menu pages make no tab, and a lead or case makes a tab with its label.
* **CI on 3d1a2fab:** every check is green except `wip-cap` (19 open product PRs, cap 8). The tech lead answered on the PR that no change is needed here; a slot comes as merges land.
* **Open for the tech lead:**
  * The question above (breaker S4), the phone-rule challenge (section above), and `runtime/cases.tsx:339` (never-touch list).
  * For a later row: m1, m2, m4, round 4 Nit N1, round 6 P1 (the check_bk3 nav pattern depends on attribute order), and SPACE_BASELINE could drop from 613 to 609.
* **No deploy, no merge, no label from this session.**

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiU4feAcvbqYqMNDVTS
