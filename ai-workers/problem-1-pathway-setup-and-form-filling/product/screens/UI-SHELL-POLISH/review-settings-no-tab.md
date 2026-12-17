# Review: SETTINGS-NO-TAB (UI-10 part 1, F11), PR #7572, round 1

Reviewer: screen-reviewer (fresh context, did not build it). Head `4da963c673b1c2197b08de1235c79620619c7942`, base `c7f66fcfb5`.
Scope: concept UI-SHELL-POLISH §11.4 and the F11 row of §11.5 (settings and My account pages make no tab, P-1063 records-only tab row; case and lead pages still make tabs). The rest of UI-10 (labels, pin, context menu, LRU cap, +N) is out of scope and not judged.

**2 Important, 2 Nit, 0 Pre-existing.** Fix PR: the menu-click change fixes the root cause (the frame's whole side menu carried `data-workspace-open`, so every menu link opened a tab), but the new single "view tab" breaks Back/Forward (I1).

## What I ran
* `tests/check_tab_row.ts` on my own isolated copy (`tools/isolated.sh rev_ui10 4810`, AI_LIVE=off, PLATFORM_IDENTITY=local; never :4400): **15/15 passed** (S0 list, S1 1440 incl. Calendar and Email and reload, S1b Sales settings from a lead, S2 390, S3 Ctrl-click lead and case, S4 fail case, no page errors). Copy stopped afterwards.
* A probe of my own (Playwright, 1440, same copy) for Back/Forward, result under I1.
* Not rerun by me: `check_pf6a_frame_browser.ts`, `check_pf31_multitab_browser.ts` and the other suites the PR body lists as green; I read their coverage (below) but did not repeat them.

## Findings

**I1 Important: Back takes over a lead's tab with a settings page** (bug class: stale history target / tab takeover). `web/src/components/workspace.tsx:233-236` (`pop`).
The change makes all settings pages share one view tab whose address keeps changing, but `pop` still finds a tab by the entry's address and otherwise moves the *active* tab. History entries of a settings page that the view tab no longer shows therefore land in whatever tab is active. Reproduced on the isolated copy:
lead page → Sales menu *Web form* → *Lead assignment* → click the lead's tab → menu *Web form* → click the lead's tab → Back, Back, Back.
After the third Back the lead's tab (`dkba35y0`) holds `/front-office/settings/assignment` titled "Lead assignment" (sessionStorage: `[{"id":"dkba35y0","path":"/front-office/settings/assignment","title":"Lead assignment"},{"id":"tii5veg5","path":"/front-office/settings/web-form","view":true}]`); one more Back draws "Lead assignment" as an ordinary tab in the row. The lead is gone from the workspace, and a settings page now has a tab, which is exactly F11. On origin/main each settings page had its own tab, so `pop` found it by address and this did not happen.
Fix: in `pop`, when no tab shows the address, prefer the tab the entry was made in (`window.history.state?.ws`, which `show`/`move` already stamp) before falling back to the active tab: `ts.find(byItem) ?? ts.find((x) => x.id === (history.state as {ws?: string} | null)?.ws) ?? ts.find(active)`. Keep `view` set when that tab is the view tab and the address is a settings page. Add the sequence above to `check_tab_row.ts` (assert the lead's tab still holds the lead and no settings path is in the row); it fails today.

**I2 Important: the test does not prove "case and lead pages still make tabs"** (bug class: test proves nothing for the changed path). `tests/check_tab_row.ts:144-149` (S3).
S3 Ctrl-clicks a lead and a case. Ctrl-click is the background path, `open(path, false, false)`, which never enters the new `focus && menu && isSettingsPage(path)` branch, so S3 passes whatever that branch does. The path the change can break is a plain click on a non-settings menu entry (Leads, Cases, Tasks, Home: `data-workspace-open="menu"`). If `isSettingsPage(path)` were dropped from the condition at `workspace.tsx:174` (every menu click goes to the view tab and no record ever gets a tab), S0, S1, S1b, S2, S3 and S4 would all still pass, and I found no plain-click menu-opens-a-tab line in the listed suites (`check_pf31_multitab_browser.ts` T1 uses Ctrl-click; its T2/T3 use the offices page's own Edit link, not the menu). Fix: in S3, from a settings page (view shown) and from Home, plain-click the side menu's Leads and Cases entries and assert each adds a drawn tab for that page; then open a lead and a case from there and assert their tabs stay when a settings entry is clicked next.

**N1 Nit: the view tab is reused without the unsaved-changes check** (inconsistent guard). `workspace.tsx:175`. The fallback (active tab) checks `draftsAt` and `dirtyOwners`, but `ts.find(offRow)` is taken first with no check, so a settings page with unsaved edits in the hidden view tab is replaced by the next settings click with no prompt, and its dot is never drawn (the PR body notes the dot). Today the only settings page with `useTabDirty` is the office panel, whose draft is stored, so nothing is lost yet. Fix: skip (or confirm on) a view tab with drafts or dirty owners, as the fallback does.

**N2 Nit: the hidden view tab is still in keyboard cycling and above the cap** (hidden state leak). `workspace.tsx:256` Alt+PageUp/PageDown cycles through `ts`, so it lands on the undrawn view tab; `workspace.tsx:180` makes the view tab without the `TAB_CAP` check (a 13th tab; `load` drops it on reload by `slice(0, TAB_CAP)`). Fix: cycle over `ts.filter((t) => !offRow(t))`; accept or document the 13th.

## Checked and fine
* A record's tab is not taken by a settings *click*: the fallback only takes the active tab when it is itself a settings page and clean; `move` clears `view` when the view tab leaves the settings pages, so a lead reached inside it becomes an ordinary drawn tab (S1b).
* Reload: `view` is stored and read back in `keptTabsOf` and `load`, and reset when the reloaded address is not a settings page (`load`, `act.view = … && isSettingsPage(cur)`); S1's reload line passes.
* 390 phone: "Open items (n)" and its list use the drawn row; the title line reads the active tab from all tabs, so a settings page still shows its name; close buttons use the full count (`all > 1`), so the one record tab can be closed while the view is shown. S2 passes.
* `isSettingsPage` list matches §11.4 (My account, hub and hub sections with sub-pages, Plan and billing, Help & support, front office and money settings); S0 covers it both ways.
* Office records still open as tabs via the offices page's Edit link (`data-workspace-open` without `="menu"`).

## Journey score (journey-test, reviewer role): 6/10
Menu journeys at 1440 and 390 behave as asked (Calendar and Email make no tab, way back to the record is one click, reload holds); Back/Forward breaks a lead's tab (I1), and the "records still make tabs" journey is not walked by the check (I2). Pass needs I1 fixed.

## Questions (left-out work, P-582)
* The rest of UI-10 (records-only labels, pin, context menu, LRU cap, +N) is not in this PR, as the PR body says; the Lead keeps its row.

Reviewer: Changes 4da963c673b1c2197b08de1235c79620619c7942

---

# Round 2 (diff only): `4da963c673b1c2197b08de1235c79620619c7942..a2eba4e09bd52de5afa690c9f5215de0ae9cc6fa`

**0 Important, 0 Nit, 0 Pre-existing.** I read only the diff since round 1 (`workspace.tsx`, `tests/check_tab_row.ts`, and the PR body).

* **I1 fixed (root cause).** `workspace.tsx` `pop` now picks, in order: the tab that shows the address, then the tab the history entry was made in (`history.state.ws`, which `show`/`move` already stamp), then the active tab. So a settings entry that only the view tab holds goes back to the view tab and never moves a lead's tab. The new S5 is my round-1 sequence (four Backs); I saw it take over the lead's tab on the old head.
* **I2 fixed.** S6 plain-clicks the menu's Leads from Home and again from Calendar. It asserts that Leads makes its own drawn tab while Calendar stays in the hidden view tab, and that a lead opened from the list is in an ordinary tab. The second line fails if a menu click on any page took the view tab, so it reaches the `isSettingsPage` gate the old S3 missed.
* **N1 fixed.** The new `mayDiscard` asks before a dirty view tab is reused. `close` now uses the same helper, with the same text and behaviour as before.
* **N2 fixed.** Alt+PageUp/PageDown cycle only the row's tabs, plus the active one. The view tab is now made only under `TAB_CAP`, with the usual notice.

Nothing new in the diff. Run on my own isolated copy (`rev_ui10b`, port 4812, never :4400, stopped afterwards): `tests/check_tab_row.ts` **19/19 passed** (S0 to S6, no page error). I did not rerun the other frame suites; the PR body reports them.

Journey score (round 2): 8/10. Menu, Back, reload and 390 journeys hold; the records-still-make-tabs journey is now walked by plain clicks.

Reviewer: Approve a2eba4e09bd52de5afa690c9f5215de0ae9cc6fa
