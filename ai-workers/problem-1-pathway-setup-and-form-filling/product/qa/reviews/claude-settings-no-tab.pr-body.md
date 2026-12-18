Title: screens: SETTINGS-NO-TAB (UI-10 part 1, F11) — settings and My account pages replace the view and make no tab

## What and why
**F11 (R1.80; concept `screens/UI-SHELL-POLISH/concept.md` §11.4 and §11.5, PR plan UI-10; P-1063 records-only tab row).** On staging, My account › Calendar and My account › Email opened as workspace tabs ("Calendar ×", "Email ×"). Settings pages must make no tab. Film 1 needs this for the Calendar and Email connect scenes.

**Cause.** The frame wraps its whole side menu in `data-workspace-open` (`components/frame.tsx`). So every menu click, settings and My account included, went through `open()` in `components/workspace.tsx` and opened or focused its own tab.

**Fix (3 app files and 1 new check).**
* `components/workspace-tabs.ts`: `isSettingsPage(path)` covers My account (`/account/**`, so Calendar and Email), the settings hub, every hub section and its sub-pages (a written-out list, `SETTINGS_PREFIXES` and `SETTINGS_EXACT`, held to `hub-sections.ts` by S0; see round 3), Plan and billing, Help & support, and `/front-office/settings/**` and `/money/settings/**`. `offRow(tab)` is true for the view tab while it shows such a page. `Tab` gets an optional `view` flag.
* `components/frame.tsx`: the menu wrapper is now `data-workspace-open="menu"`, so the workspace can tell a menu click from a record's own link.
* `components/workspace.tsx`:
  * A menu click on a settings page replaces the view. It shows in the one **view tab**, which the row never draws on such a page. The view tab is reused while it is on a settings page; otherwise the shown tab is taken if it is on a settings page with nothing unsaved; otherwise a view tab is made.
  * A view tab that moves to a non-settings page (a typed address, or a link inside the page) loses the flag and is an ordinary tab again. A lead is never taken over by the next settings click: a bug the new check caught during the build.
  * The flag is kept in sessionStorage, so a reload behaves the same.
  * The strip draws `tabs.filter(!offRow)`. When the view is shown, one record tab is enough for a row, as the way back.
* Unchanged on purpose: a record's own link (an office's Edit) and Ctrl/middle-click still open a tab. Ctrl-click is the person's explicit ask, and the PF-31 and ADOPT-13 walks rely on it. Leads, Home and Tasks menu clicks still open tabs; the rest of UI-10 (records-only labels, pin, context menu, the 12-cap LRU, "+N") is later work.

## Done when, with evidence
Each suite ran on its own fresh isolated copy (`tools/isolated.sh`, never :4400), branch head before this body, cloud session, 17 Dec ~14:00 IST. US$0, no model call.
* **New `tests/check_tab_row.ts` (UI-10): 15/15 passed.**
  * S0: the rule's list. Every My account and firm entry, hub path, office sub-page and front-office setting is a settings page. A case, a client, a lead, Home, Tasks and Unmatched are not.
  * S1 (1440): from Home, each of the 9 settings and My account menu entries (Calendar and Email among them) shows its page, and the row holds only Home's tab. One view tab is kept for all of them. One click on Home's tab returns. After a reload, Calendar still makes no tab.
  * S1b: from a lead's page, the Sales menu's Web form, Retainer templates and Lead assignment make no tab, and the lead's tab stays.
  * S2 (390): the phone's menu rows, the same 9 entries; no "Open items" appears.
  * S3: records still make tabs. A Ctrl-click on a lead in the list, and on a real case (opened through `acceptance/lib/m3.ts openCase`) in the case list, each adds that record's tab.
  * S4 (fail case): a Ctrl-click on Licence in the menu does add a tab, so the counter can see one.
* Frame and tab suites, unchanged and all green on this branch:
  * `check_pf6a_frame_browser.ts` 52/52
  * `check_pf31_multitab_browser.ts` 76/76
  * `check_qa1078_typed_address_tabs_browser.ts` 10/10
  * `check_qa1078_join_kept.ts` 10/10
  * `check_adopt13_settings_hub_browser.ts` 45/45
  * `check_ir12_front_door_browser.ts` 55/55
  * `check_x1_tabs_focus_browser.cjs` 48/48
* `tsc -p web --noEmit` clean; eslint clean on the four files.

## Review round 1 (fresh reviewer, head 4da963c673): Changes, 2 Important, 2 Nit; all four fixed
* **I1, Back could put a settings page into a lead's tab.** When no tab shows the address, Back now uses the tab named in the history entry (`history.state.ws`) before falling back to the active tab.
* **I2, the test did not prove records still make tabs.** New S6 plain-clicks the menu's Leads from Home and from Calendar (each makes its own tab, and Calendar stays in the hidden view tab), then opens a lead from the list. New S5 replays the reviewer's Back sequence (four Backs).
* **Proof the new lines catch the faults:** with the Back fix and the `isSettingsPage` check both removed, the check went **17/20**: S5 "Back 3", S5's summary line and S6's "from a settings page" line fail. With them restored it is **19/19**.
* **N1:** reusing the view tab now asks first when it holds unsaved changes. The ask is shared with close (`mayDiscard`).
* **N2:** Alt+PageUp/PageDown cycle only the row's tabs, and the view tab respects the 12-tab limit.
* **Rerun on the fixed head, each suite on a fresh isolated copy:** `check_tab_row.ts` 19/19, `check_pf6a_frame_browser.ts` 52/52, `check_pf31_multitab_browser.ts` 76/76, `check_qa1078_typed_address_tabs_browser.ts` 10/10, `check_adopt13_settings_hub_browser.ts` 45/45, `check_ir12_front_door_browser.ts` 55/55, `check_x1_tabs_focus_browser.cjs` 48/48. tsc and eslint clean.

## REVIEW-7572 (fresh reviewer, whole head a2eba4e0 vs main): Changes, 1 Important; fixed
* **Important, keyboard path lost (roving tabindex, EXPERIENCE §M12).** While a settings page showed in the hidden view tab, no drawn tab was active, so every row tab had tabIndex -1. Tab never reached the row, and so never reached the way back to the record.
* **Fix (`workspace.tsx` WorkspaceStrip):** while the view tab is shown, the row's first tab takes tabIndex 0. Arrow keys move along the row from there, as before.
* **Failing-first check, `check_tab_row.ts` S7:**
  * From a lead's page, Sales › Web form. Exactly one row tab is a Tab stop, and it is the first. Tab from the top of the page reaches the lead's tab within 80 presses, and Enter brings the lead back.
  * On head `a2eba4e0` the three S7 lines **fail (19/22)**; with the fix, **22/22**.
* **Rerun on the fixed code, each suite on a fresh isolated copy:** `check_pf6a_frame_browser.ts` 52/52, `check_pf31_multitab_browser.ts` 76/76, `check_qa1078_typed_address_tabs_browser.ts` 10/10, `check_qa1078_join_kept.ts` 10/10, `check_adopt13_settings_hub_browser.ts` 45/45, `check_ir12_front_door_browser.ts` 55/55, `check_x1_tabs_focus_browser.cjs` 48/48. tsc and eslint clean.

## Review 17 Dec 16:51 UTC (fresh reviewer, whole head 3aab246a vs main): Changes, 1 Important, 3 Nit; all fixed (Lead 13, L13-4)
* **I1, `fast` and `parts (1)` red: `check_adopt04_chunks.ts` FAIL 3 "the first load holds no page beyond routes.tsx and ENTRY_ALLOW".**
  * **Evidence:** CI job 154298803257 (`fast`): "FAIL check_adopt04_chunks.ts … passes on main (base e9ab03e31cd8), fails with this change". Rerun here on 3aab246a, the check names both files: "the first load (index.html) holds src/modules/platform/account-sections.ts" and "… src/modules/platform/settings/hub-sections.ts".
  * **Root cause:** `components/workspace-tabs.ts` is in the entry chunk (workspace.tsx → frame.tsx). This PR made it import `hubSectionOf`, `normPath` and `SETTINGS_PATH` from `settings/hub-sections.ts`, which imports `account-sections.ts`. Both landed in the first load. No settings page itself was imported eagerly; the hub's data modules were.
  * **Fix:** `workspace-tabs.ts` imports nothing from `src/modules`. `isSettingsPage` reads a written-out list: `SETTINGS_PREFIXES` (each address with everything under it) and `SETTINGS_EXACT` (the hub, Help & support, the Activity log: matched alone, as before, so a support ticket `/platform/support/<id>` still makes a tab). ENTRY_ALLOW is unchanged.
  * **Drift guard:** new S0 line in `check_tab_row.ts` compares `isSettingsPage` with the old rule built from `hub-sections.ts` (`hubSectionOf`) on every ACCOUNT_SECTIONS path, every hub section, a sub-page of each, and S0's own lists (49 addresses): all agree. Removing `/platform/trust` from the list fails it (`/platform/trust`, `/platform/trust/abc`).
  * `check_adopt04_chunks.ts`: **FAIL 3 on 3aab246a, PASS on the new head.**
* **N1, closing a record could bring back the hidden settings page.** `close()` now brings forward the nearest tab the row draws (right, then left), the view tab only when nothing else is left. New S8: Home › Calendar › Leads, close Leads → Home.
* **N2, the take-over could absorb a tab the person asked for.** A tab opened by Ctrl/Cmd- or middle-click is marked `asked` (kept in sessionStorage like `view`) and is never taken over as the view tab. New S9: Ctrl-click Licence, make it active, click Calendar → Licence keeps its tab.
* **N3, Back did not update `view`.** The popstate handler now sets `view: !!x.view && isSettingsPage(cur)`, as `move` and `load` do. No visible effect while `offRow` hides it, so it is read, not walked.
* **Failing-first:** with 3aab246a's `workspace.tsx` and the new check, **23/25** (S8 and S9 fail); on the new head **25/25** (fresh isolated copies :4796/:4797, never :4400, stopped after).
* Also on the new head: `check_adopt04_chunks.ts` PASS, `check_qa1078_join_kept.ts` 10/10, `tsc -p web --noEmit` clean, eslint clean on the three files. The other browser suites are left to CI's `pr-suites`.

## Risk
Low to medium: it touches the workspace's open path.
* A hidden view tab with unsaved changes shows no dot, because it is not drawn. Closing it with Alt+Shift+W still asks first, and a full page leave still warns.
* At most one extra (view) tab sits beyond the 12-tab cap.

## Hand-over (18 Dec, L13-4 for the tech lead, Lead 13)
* **State:** the 16:51 UTC review's I1 and N1–N3 fixed (section above); branch `claude/settings-no-tab`, the new head is the commit that adds this section. **Next:** CI green on that head, then a diff-only round 3 asked of the tech lead on the PR.

## Earlier hand-over (17:5x IST, 17 Dec; Desk 4 for the tech lead)
* **State:** REVIEW-7572's one Important fixed and every suite above green. Branch `claude/settings-no-tab`; the new head is the commit that adds this section.
* **PR:** https://github.com/expat-ready/xpatready/pull/7572. It is ready rather than a draft, because ready-opener marked it ready on the earlier Approve of `a2eba4e0`. That Approve no longer names the head. No label added, nothing marked ready, no Approve posted by the lane.
* **Review:** REVIEW-7572 asked for changes on `a2eba4e0` (comment 7803070669). A diff-only round 2 (`a2eba4e0..` the new head) is asked of the tech lead as "Question for the tech lead: Lead allows round 2" on this PR.
* **Next step:** once the tech lead allows it, a reviewer reads only that diff and posts `Reviewer: Approve <new head>` or its findings. Mergify takes it when checks are green. If it blocks, fix on this branch and rerun `check_tab_row.ts` and the suites above.
* **Also pushed:** `claude/settings-no-tab-review-r2` holds the first reviewer's round-2 file (records only, no PR). Merge or fold it in after this PR.
* Not done here: the rest of UI-10. Menu clicks on Leads, Home and Tasks still open tabs; tab labels, pinning, the right-click menu, the 12-tab limit and "+N" are unchanged.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqPyZW2yvskGzQtGp9
