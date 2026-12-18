Title: screens: R1.80 UI-SHELL-POLISH UI-2 — the side menu's look (icons, 14/600 group headers, 3 px bar, sticky)

No migration; no shared contract changed. App code: `modules/platform/frame.tsx` (the wide side menu's drawing), `modules/platform/nav-config.ts` (an icon name per address, `NAV_ICONS`; the selected tint, `SELECTED_BG`), `modules/platform/settings/settings-menu.tsx` (the hub's group labels and current section, G14). No entry is moved, added or renamed: that is UI-3.

Duplicate check: searched BACKLOG rows (UI-SHELL-POLISH, ADOPT-05, ADOPT-13, NAV-HOME-FIX), open PRs ("UI-2", "side menu", "nav"; #7631 is this lane's UI-1a), `main`'s code (`NAV_ICONS`, `data-nav-group-head`, `lucide-react` in `modules/platform/frame.tsx`), `qa/BUGS.md`; none.

## What and why
Lane UI-SHELL-A, PR 2 of 5 (UI-1a → **UI-2** → UI-4 → UI-1b → UI-3; concept §12). Built after the founder's "Look OK, build them" on the re-shot UI-SHELL-POLISH mockups (P-1086), to concept §2.1, §3, §8 (UI-2's Done-when), §13 G14 and F2, against `design/mockups/shell.html` and `home-1440.png`'s menu.

* **The column** (≥ 768 px): 248 px (`w-62`, `--side-w`), white, 1 px border, 16 px top, 12 px sides, 24 px bottom; **sticky** under the header and the open-items strip (`--ws-top`, set by `components/workspace.tsx`), as tall as the window, scrolling itself (F2).
* **Group headers:** 14 px / 600 in the heading font, the text colour, 32 px high, 12 px between groups. The group holding the current page is in the link colour (primary-700) with a 6 px primary dot before it, and only that one. The Work heading keeps its link to Home (NAV-HOME-FIX) and takes the selected tint while the page is Home.
* **Entries:** 36 px, 12 px inside, a 16 px lucide icon 12 px before the words (muted; primary on the current entry). The current entry: the selected tint, the link colour at 600, and a 3 px primary bar on the column's left edge (6 px from top and bottom, rounded on the right).
* **Selected tint:** UI-1a's `--color-selected` (`bg-selected`: primary-50; a 12 % mix in the dark sheet), and the column's width is UI-1a's `--side-w`. #7631 is on main (merged into this branch, 18 Dec), so the earlier fallback is gone.
* **No Leads pill, no note under the menu** (Done-when): the column holds the groups only; Leads has its icon and words. The Tasks count keeps its look: the mockup's lighter pill (`modules/platform/tasks/badge.tsx`) is the follow-up row UI-SHELL-A2, shaped after #7631 merges (Lead 15, 18 Dec: one item = one PR).
* **G14:** the settings hub's menu beside a section (≥ 1280 px) draws its group labels 14 px / 600 in the text colour, and its current section in the same selected tint at 600.
* **Below 768 px** the menu rows above the page keep their look (no icons): the phone menu is UI-4's drawer (QG-1) and UI-3's behaviour.

Two differences from the mockup, both on purpose:
1. Entries sit **4 px apart** where the mockup has 2 px: the spacing ratchet (`type-scale.mjs --space`, UI-BAR-ENFORCE) holds main at 613 values off the 4 px grid, and 2 px would add one.
2. The mockup's Work group lists **Home** as its first entry; here Home stays the Work heading's link (NAV-HOME-FIX), since moving entries is UI-3's.

`font-heading` is UI-1a's token (Inter for now, P-1081).

## Checks and results
**Re-run 18 Dec, after origin/main (05a5c7bc1, with #7631) was merged in, head 17eccc5e10 (handed over by Lead 21):**
* `check_ui2_menu_look_browser.ts` (1440 and 390): **40/40, exit 0, twice** on a fresh copy (`screens_ui2` 4451), and **40/40, exit 0, twice** on a second fresh copy (`screens_ui2b` 4453, which took the shots). On origin/main 05a5c7bc1 with the same test: **25/40, exit 1** (fails as it should).
* Axe journey `check_pl11_a11y.ts` (fresh `screens_pl11` 4447): **250/250, exit 0** (0 problems, both themes).
* `check_adopt05_nav_shell_browser.ts` **43/43**, `check_adopt13_settings_hub_browser.ts` **45/45**, `check_pf6a_frame_browser.ts` **52/52**, each exit 0 on its own fresh copy.
* Shots refreshed from that run (below); against `design/mockups/home-1440.png`: icons, 14/600 headers, the blue dotted current group, the 3 px bar and the tint match. The mockup's collapsible groups and entry order are UI-3's.

* **Fresh reviewer, whole head 9fb6f161e0:** Approve, 0 Important, 3 Nits (`screens/UI-SHELL-POLISH/review-ui-2.md`), all three fixed in the next commit: (1) the unused `head` helper removed and its eslint suppression pruned (`eslint-suppressions.json`, as ci.yml's eslint step says to shrink the baseline); (2) the column's height is now at most the window less `--ws-top` and the Sample ribbon (`--sample-ribbon-h`), so its foot is never below the window with recording off; (3) M5 also checks that the menu's foot is inside the window (scrolled and at the top) and that it scrolls itself. After the fixes: `check_ui2_menu_look_browser.ts` **42/42, exit 0, twice** (fresh `screens_ui2c` 4454); axe journey **250/250, exit 0**; eslint on frame.tsx and the test exit 0 with no suppression.

Earlier run (before the merge):
* `tests/check_ui2_menu_look_browser.ts` (new, isolated copy, the Sample firm's Owner, recording on): **40/40**.
  * At 1440, on Home, Team, Settings, Cases and Profile:
    * M1: headers are 14/600, and only the current group is blue with a 6 px dot.
    * M2: every entry has a 16 px icon, muted, with the current entry's icon in primary.
    * M3: the current entry has the 3 px bar at the column edge, the tint, 600 and the link colour; entries are 36 px; the column is 248 px.
    * M4: the column holds nothing but the groups, and the Leads entry has no pill.
    * M5: the menu stays under the header while Team scrolls.
    * M6 (G14): the hub's labels are 14/600, and Team is current in the tint at 600.
    * M8: axe finds 0 serious or critical.
  * At 390 (Home, Team, Settings):
    * M7: the rows are drawn without icons, with scrollWidth 390.
    * M8: axe finds 0 serious or critical.
  * Fail cases on the same judges, each caught:
    * a header at 12/500;
    * a second blue group;
    * a 2 px bar;
    * an entry with no icon.
* **Axe journey** `tests/check_pl11_a11y.ts` on a fresh copy (`screens_pl11` 4447): **250/250 passed**, exit 0. Its first run, with the primary-50 fallback, failed 2 (dark theme contrast, Home's Work heading and Trust's hub entry); fixed as above.
* The shell's own browser suites:
  * `check_adopt05_nav_shell_browser.ts` **43/43**
  * `check_adopt13_settings_hub_browser.ts` **45/45**
  * `check_pf6a_frame_browser.ts` **52/52**
* Static checks:
  * `check_pl22_tokens_guard.ts` 28/28;
  * `type-scale.mjs` sizes green, and `--space` 613 (at most 613);
  * `tsc -p web` and eslint on the changed files clean.
* `module-cards.py pr` on this branch's files and body: its one FAIL is `api/src/MODULE.cases.md` at 41 lines. That card is the same on main (627327e553) and is QA-1400 kind (a), so it is not this PR's; `web/src/MODULE.rows/UI-2.md` resolves. `check-docs.sh` exit 0.
* `run-suites.sh --changed origin/main..HEAD --direct`: 24 chosen, **23 PASS**, 1 quarantined (`check_screen01_api.ts`, P-205), exit 0. Among them: `check_ui2_menu_look_browser.ts` 40/40, `check_basics_nav_page_crumb_browser.ts` 20/20, `check_corp_nav_browser.ts` 44/44, `check_pf4br_web_refresh.ts` 40/40, `check_w1_structure.ts` 81/81.
* **Film 1 walk:** `tests/demo/capture-demo.ts` (the recorder; golden copy reset by `demo-golden.sh`; recording on): **all 12 scenes PASS**. The run's last line is FAIL only because the video file could not be saved, as on #7631: this cloud image has ffmpeg-1011 where Playwright wants 1013. This PR does not touch the client link's pages (P-1080's 390 moments), and the staff menu below 768 px is unchanged.

## Before and after (1440 and 390, the Sample firm's Owner, recording on, same seeded copy)
The shots are `product/screens/UI-SHELL-POLISH/design/build/ui-2/{before,after}-<page>-<1440|390>.png`, for Home, Team and Settings. At 1440 the menu changes as follows:
* icons;
* bolder, darker group headers, with the current group in blue and dotted;
* the bar on the current entry;
* a wider column;
* a menu that stays put while the page scrolls.

The hub's labels on Team change from 12 px muted to 14/600. The 390 shots are unchanged.

On the demo: http://localhost:4400/platform/team as the Owner at 1440 (Firm in blue, Settings with its bar; the hub's labels beside the page). Scroll the page and the menu stays.

Cost: US$0 (no model call, live AI off).

## Questions for the tech lead
1. **Order with #7631: done.** #7631 merged; main is in this branch and the fallbacks are removed.
2. **Tasks pill: answered** (Lead 15): not in this PR; follow-up row UI-SHELL-A2 after #7631 merges.

Card unchanged: the frozen lines of `web/src/MODULE.md` are untouched; this PR's items are in `web/src/MODULE.rows/UI-2.md`.
Docs read: none (lucide-react 1.60.0's icon names checked in `node_modules`; Tailwind 4.3.1 behaviour read from the built CSS).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnq9JeCgrLCXoT3ULS
