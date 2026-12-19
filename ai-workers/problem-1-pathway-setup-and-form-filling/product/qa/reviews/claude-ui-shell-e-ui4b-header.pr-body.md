Title: screens: R1.80 UI-SHELL-POLISH UI-4b — the header: full firm name, monogram in the firm's colour, blue unread dot, phone menu drawer with Close menu

## Explainer
What changed: the staff header now shows the firm's full name (16 px / 600 in the heading font, never cut at 1440, up to 2 lines below 1280 and at 390, with no "…") with the page's place under it in 12 px, and the firm's logo at 32 px or, without one, a monogram tile with its initials in the firm's brand colour (UI-4a's read). The bell's unread badge is an 8 px brand-blue dot, its count kept in the bell's label. Below 768 px a 44 px menu button opens a 300 px drawer (the firm on top, Search and Help, then the same side menu); it reads "Close menu" with an × while open; Escape, the scrim, the button or any entry closes it and focus goes back to the button.
Why: UI-SHELL-POLISH concept §2.1 "Phone", §2.2, §7, §8 row UI-4, §13 G7 and G10 (P-1078, P-1079, P-1107: every shell part before Film 1).
What could break: the header's firm block, the bell's badge, and the phone menu (the rows above the page are now the drawer): every check that opens a menu entry below 768 px now opens the drawer first, through `tests/lib/shell.cjs`.

## What and why
Row **UI-4b** (lane E, UI-SHELL-POLISH UI-4 part b; brief `product/night/briefs/2026-12-18-20.md` on the Lead's branch, and `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-4.md` PR 2). Item: R1.80.

**Start conditions (brief):** UI-4b waited for UI-1b (https://github.com/expat-ready/xpatready/pull/7785), UI-2 (https://github.com/expat-ready/xpatready/pull/7677) and UI-4a (https://github.com/expat-ready/xpatready/pull/7730); all three merged by 18 Dec 21:5x UTC, and the wiring moved here from `claude/ui-shell-e-ui4b-wiring-draft` (merge commit 1c074d93de; conflicts with UI-1b in `components/frame.tsx`'s doc line, `tests/lib/shell.cjs`'s header note and ADOPT-03's place check, each kept from both sides).
* Decision taken (the question on this PR; Lead 21 said yes, 18 Dec): below 768 px Find and Help move into the drawer; the person's name and Sign out stay (QA-1331) until UI-3a. Tests moved to the drawer: `tests/lib/shell.cjs` (openPhoneMenu, closePhoneMenu; openAccountSection, waitForAccountSection, readStaffMenu, staffMenuGroups open it), PF-30s F10, QA-876, PF-18s DW6, QA-1302 FF1, PF-6a DW8, UI-2 M7 (amended: the drawer's menu has icons), tab row S2, film firm pages QA-1315, ADOPT-03 (opens the drawer to read the small menu and closes it again before Try again).
* What the moved checks now prove: PF-30s F10, on a phone the drawer's Search closes the drawer and opens Find, and Find's Escape gives focus to the menu button (Find's own button is hidden there); QA-876, on a narrow screen `/` still opens Find; PF-18s DW6, below 768 px the drawer holds exactly one visible Help and it opens Help, whose Escape closes Help first.
* Found and fixed while wiring: with recording off the Sample band sits above the header, and a drawer fixed at 56 px covered Close menu; it now opens under the header's measured bottom (H5 fail case). Controls stay shrinkable so a long person name never pushes Sign out off at 768-850 px (PF-30s F12).
* Outside the brief's file list: `notifications/bell.tsx` (the badge becomes the blue dot, count kept in the label and the dot's hidden text) and `find/find-box.tsx` (one line: Close gives focus to the menu button when Find's button is in the drawer).
* Also here, at the tech lead's ask: 3ceb9aefc4, the cherry-pick of 93b8b81a39 (UI-4a's two round-1 Nits): the header route's reason names the colour (`api/src/platform/branding/routes.ts`, a permission route's text: the tech lead reads that head) and `tests/check_ui4a_header_colour_contract.ts` shows a second firm's colour never answers this firm's read (14/14). Reviewer: read that commit.

Duplicate check: searched open PRs and branches (`branding/header`, `header-firm.ts`, "UI-4", "monogram", "menu drawer", "Close menu"), `BACKLOG*.md`, main's code (`modules/platform/`, `components/frame.tsx`) and `qa/BUGS.md`, 18 Dec 20:1x IST on origin/main 05a5c7bc13ea; none (UI-4a #7730 is this lane's part a, and adds the read this part draws).

## Plan
1. New files with their tests (done): `header-monogram.ts`, `firm-mark.tsx`, `menu-drawer.tsx`, `tests/check_ui4b_header_rules.ts`.
2. When UI-1b, UI-2 and UI-4a have merged: wire the header in `components/frame.tsx` (header part only: firm mark slot, full firm name 16 px / 600 heading font, never cut at 1440, up to 2 lines below 1280 and at 390 with no "…", the area line in 12 px, menu button slot) and `modules/platform/frame.tsx` (FirmMark with the read's colour; the phone drawer with the firm and Search on top replacing the rows above the page; the unread dot in brand blue, its count in the bell's label).
2b. At the wiring, after UI-4a (#7730), UI-2 (#7677) and UI-1b (#7785) are on main: cherry-pick 93b8b81a39beaaece205c7506808024355b5e652 (UI-4a's two round-1 Nits, from `claude/ui-shell-e-ui4a-nits`, asked by the tech lead on 18 Dec): the header route's reason names the colour (`api/src/platform/branding/routes.ts`, a permission route's text, so the tech lead reads that head too), and `tests/check_ui4a_header_colour_contract.ts` shows that a second firm's colour never answers this firm's read. Reviewer: read that commit.
3. Browser check `tests/check_ui4b_header_browser.ts` at 1440 and 390 (fails on origin/main), axe journey, shots beside `home-1440` and `menu-open-390`; fresh reviewer on the head.

## Done when; stop after 3 tries on any one check
* `tsx tests/check_ui4b_header_rules.ts` exit 0 (T1 initials, T2 tile and letter colours with 4.5:1, T3 brand primary equals tokens.css and the read's fallback).
* A browser check at 1440 and 390 px passes twice on a fresh isolated copy (exit 0) and fails on origin/main: full firm name with no "…" at 1440 and on at most 2 lines at 390; logo or monogram in the firm's colour; unread dot in brand blue with its count in the label; the menu button reads "Close menu" while the drawer is open, Escape and the scrim close it, focus returns to the button.
* The axe journey (`check_pl11_a11y.ts`) shows 0 problems; the shots match `design/mockups/home-1440.png` and `menu-open-390.png`; CI green; a fresh reviewer's `Reviewer: Approve <full head sha>`.

Mutation: initialsOf without the company-suffix filter -> T1 "Acme Ltd." and the "Acme Inc." fail case fail (21/23, exit 1)
Mutation: monogramColours always white letters (>= 0) -> T2 light-colour fail case fails (22/23, exit 1)

## Checks
**Current code, 166f1fd5fc** (fresh isolated copies, `run-suites.sh --only`): `check_ui4b_header_browser.ts` 30/30 twice, exit 0 (fails on origin/main 24eef51c18, exit 1, as below; its review and breaker fail cases fail on 0202463293 and a00252d368); `check_pl11_a11y.ts` (axe journey) 250/250; adopt03 88/88, fo4 47/47, ir3 19/19, pf18s help 30/30, pf30s 101/101, pf6a 52/52, qa1331 30/30, tab_row 25/25, film_firm_pages 24: all exit 0; `check_ui4b_header_rules.ts` 24/24 (at 2b1ed7b836; unchanged since).

Earlier, on fresh isolated copies, each by its usage line (`run-suites.sh --only`, head 3ceb9aefc4; `--changed` selects every suite because `tests/lib/shell.cjs` changed, so CI runs the rest):
* `check_ui4b_header_browser.ts` 23/23 twice, exit 0; on origin/main 24eef51c18 exit 1 (H1 the name 14 px, no place line; H3 no monogram; H4 a 20 px pill; H5 Search and Help in the header at 390).
* `check_ui4b_header_rules.ts` 23/23; `check_ui4a_header_colour_contract.ts` 14/14.
* adopt03 88/88, fo4 47/47, ir3 19/19, pf113 40, pf18h 25/25, pf18ns 29/29, pf18s help 30/30, pf30s 101/101, pf6 93/93, pf6a 52/52, qa1302 32, qa1331 30/30, qa876 3, tab_row 25/25, ui2 43/43, film_firm_pages 24: all exit 0.
* `graph.mjs --check` exit 0 (G1 0 · G2 0 · G4 0 · G5 0); `count-any.mjs --against origin/main`: 413, as at the base.
* Shots (Sample-seeded copy, recording on, the film's view), in `design/built/`: `ui4b-home-1440-after.png` beside `mockups/home-1440.png` (firm tile, full name, "Home" under it, Find, the blue dot, Help; the user menu and the groups' chevrons are UI-3a, the page body UI-5/UI-7); `ui4b-menu-open-390-after.png` beside `mockups/menu-open-390.png` (the firm on top, Search, the menu; Help in the drawer as decided; the name and Sign out stay until UI-3a); `ui4b-home-390-after.png` is the film firm's name at 390, on 2 lines, whole (Lead 21's ask). `-before` shots are origin/main.

## Review round 1 (fresh reviewer, Changes on 020246329330d4ab1e77b44f8e6f6ef94f8735dc; `screens/UI-SHELL-POLISH/review-ui4b.md`)
* I1, phones lost Find and Help on area pages (Money: no drawer there): fixed in 2b1ed7b836; Find and Help are hidden in the header only where the drawer exists (`modules/platform/frame.tsx`, `drawerOn`). Fail case H5 (390, `/money/invoices?recording=on`).
* I2, a long firm name made the page scroll sideways from 1280: fixed in 2b1ed7b836; the firm block shrinks at every width and the name keeps 2 lines with its full text in the tip (`components/frame.tsx`). Fail case H1 (a 110-character name at 1280 and 1440).
* N1, a mid-grey brand colour got the worse letter colour: fixed in 2b1ed7b836; white unless the dark letter reads better (`header-monogram.ts`); rules T2 grey #7a7a7a case.
* N2, the PF-18s DW6 title: fixed in 2b1ed7b836.
* The new fail cases fail on round 1's head 0202463293 (23/26, exit 1: H5 and both H1 lines) and pass on 2b1ed7b836.
* Re-run on fresh copies at 2b1ed7b836: `check_ui4b_header_browser.ts` 26/26, `check_ui4b_header_rules.ts` 24/24, pf18s help 30/30, pf30s 101/101.

## Breaker (`screens/UI-SHELL-POLISH/break-report-ui4b.md`, started on 0202463293, re-run on a00252d368)
* Its two Majors on 0202463293 (no Search or Help on area pages at 390; a 120-character name pushed the controls off from 1280) are review I1 and I2, fixed in 2b1ed7b836; it found no Blocker or Major on a00252d368.
* B1 (Minor), "Sample immigration firm" cut mid-word at 768-880: fixed in 166f1fd5fc; the firm block keeps at least 144 px from 640 px and the person's name in the controls gives way first. Fail case H1 at 768 and 820 (words whole, no sideways scroll, every header control on screen).
* B3 (Minor), a gap between the header and the drawer after a resize: fixed in 166f1fd5fc; the drawer and scrim follow the header's bottom while open. Fail case H5 (390 -> 740 with the Sample band).
* B4 (Minor), focus lost to the page when widened past 768 with the drawer open: fixed in 166f1fd5fc; focus goes to the header's home link. Fail case H5 (keyboard, 390 -> 1024).
* The new cases fail on a00252d368 (26/30, exit 1: H1 at 768 and 820, H5 resize, H5 focus) and pass on 166f1fd5fc (30/30).
* B2 (Minor), a 120-character name is cut at 390, 768 and 1024 (whole in its tip and in the drawer): no code fits it in 2 lines at 390; question below.
* B5 (Minor), Back at 390 leaves the page rather than closing the drawer first: the concept does not say; question below.

## Review round 2 (Approve on a4908370db, `screens/UI-SHELL-POLISH/review-ui4b.md`; 0 Important)
* I1, I2, N1 and N2 resolved; B1, B3 and B4 hold (its own probe: 13 widths from 360 to 1920, the Sample name and a 200-character name, no sideways scroll, no header control off screen).
* N4, the browser check's comment said 112 characters for a 110-character name: fixed in the next commit (comment only).
* N3, at 768-780 px the person's name in the header shrinks to "E…" (whole in its tip), a side effect of B1's 144 px floor: left to UI-3a, which replaces the header's name and Sign out with the user menu (lane F, #7789).
* Its question: at 1440 a name over about 165 characters is cut after 2 lines (the API allows 200, sign-up 120); the concept line from B2 covers up to 1024. Question for the tech lead: recommendation, taken (can be undone): the same rule at every width (2 lines, then "…", whole in its tip and drawer); no code change.

## Full CI on 5fba15b0a1 (after the Approve), fixed
* `walk j_87` at 400 px: `tests/lib/settings-hub.ts` openHub clicked the side menu's Settings entry, which is in the phone drawer below 768 px now; it opens the drawer first (`openAccountSection`), b93aeba928. J-87 13/0 locally; the other journeys that open the hub below 768 px pass too (j_20 66/0, j_21 18/0, j_35 21/0, j_46 22/0, j_92 24/0).
* `fast`, BK-2: the phone menu button has `aria-expanded` and no fold arrow; listed in `NOT_FOLD_OUTS` as a menu button (it opens the drawer, not a fold-out section), 5bd2e22af1. 16/16.
* `fast`, PL-22c: `header-monogram.ts` wrote hex colours; they come from `styles/tokens.tokens.json` now (5bd2e22af1, its import with `type: "json"` for the api project's NodeNext check, faae3fb780). The dark letter colour is now the token's `--erv2-neutral-900` #2d2d2d (it said that token and wrote #111827). PL-22c 28/0, PL-22b 20/0, rules 24/24; `typecheck.mjs` no new errors (15 known, web 0); `vite build` exit 0.
* At 5bd2e22af1 on a fresh copy: `check_ui4b_header_browser.ts` 30/30, `check_pl11_a11y.ts` 250/250.
* `wip-cap`: not this lane's (asked on the PR).

## Full CI on c311467ec7, fixed in 04cf1d754e
Four more checks still read the phone menu as rows above the page; each now reads the drawer, and here is what each proves now:
* `check_nav_home_fix_browser.ts` §4 at 390: opens the drawer (`waitForStaffMenu`) before reading it; still proves the menu's one /home link is the "Work" heading, current on /home only. 33/33.
* `check_corp_nav_browser.ts`: `menuReady` opens the drawer below 768 px (it waits for the side column or the menu button, whichever is shown); still proves no Corporate section or Employers link on a plan without it, at 1440 and 375. 44/44.
* `check_adopt05_nav_shell_browser.ts` at 375: opens the drawer; BR-1 still proves every entry the person may see is there once, in its group's landmark; "each group is one line" (a property of the old rows) becomes "every group of the drawer's menu fits inside the drawer", with no sideways scroll. 43/43.
* `check_ui1b_crumbs_browser.ts` C3 at 390: "below the menu rows" becomes "under the header with no menu rows above the page" (the drawer is closed there); "Settings" still sits 12 px over the title. 47/47.
* `check_c95_release_update_browser.ts` failed twice in part 3 on axe `target-size` for `a[href$="#readiness-h"]` (the case page's readiness link, which UI-4b does not touch). It passes on today's main 79ca422458 (65/65) and on this branch merged with that main (65/65); not changed here. Question for the tech lead if it shows again.

## On the demo
After merge: http://localhost:4400/home signed in as the Sample firm's Owner, at 1440 and at 390 (open the menu).

Cost: US$0 (live AI off).

## Questions
* Question for the tech lead (break report B2): concept §2.2 cuts a firm's name only at 375 px or less, but a name near the 120-character sign-up limit cannot fit 2 lines at 390-1024. Recommendation, taken (can be undone): the promise holds for names up to about 40 characters; a longer one shows 2 lines, then "…", and is whole in its tip and in the drawer, as now. Answered (tech lead, 19 Dec): yes; the line is in concept §2.2 (0790480cb7).
* Question for the tech lead (break report B5): should Back close an open phone drawer before it leaves the page? Recommendation, taken (can be undone): no, not in UI-4b; Back keeps its usual meaning and the drawer closes with the page change. Answered (tech lead, 19 Dec): yes, leave it as it is.

Docs read: none at the first build (no new library API; lucide-react icons already used, `inert` is the DOM's own property); the react-router lookup for b6943ef2c5 is below

Breaker: yes (keyboard, focus return, drawer at 390), with the fresh reviewer.

## Merge queue on d12d7aa773: `shard (45)` red, fixed
* Mergify tested this PR alone on main and `check_ui_a2_tasks_pill_browser.ts` (UI-SHELL-A2, merged to main after this PR's last main merge) failed T2/T3 at 390: it read the Tasks pill in the side menu, which below 768 px is now the phone drawer's content (UI-4b), closed until opened.
* Fixed: main merged in (no conflict) and the check opens the drawer first at 390 through `shell.openPhoneMenu` (UI-SHELL-TESTS helper). UI-A2 7/7 (T2 PASS, axe 0 at 390), UI-4b header 30/30.

## Conflict with main after UI-3b merged (08d1dddfc2 → b0c34f6ce1)
* GitHub showed a conflict (P-270): UI-3b (Leads, Prospects and Bookings in the one staff shell) changed the same lines of `frame.tsx`. Every signed-in page, an area's too, now has the staff side menu (main's `menu=`), and main drew the narrow menu above every page below 768 px.
* Resolved: the narrow menu stays in UI-4b's drawer (not above the page), and the drawer now opens on every signed-in page (`drawerOn = !!pageWho`), area pages included. Before, an area page had no drawer because its own menu replaced the side menu, which UI-3b ended. `check_nav_home_fix_browser.ts`: both sides' imports kept.
* H5 changed with it: at 390 an area page (Money) now has the drawer, Find and Help leave its header, and the drawer holds the side menu. (The old H5 asserted no drawer there, which UI-3b made untrue.)
* Two of main's checks read the narrow menu on an area page at 390, which is now in the closed drawer: `check_ui3b_leads_shell_browser.ts` L4 and `check_nav_home_fix_browser.ts` 1. Both now open it first (`shell.openPhoneMenu` / `waitForStaffMenu`).
* Runs on the merged copy: UI-3b 37/37, NAV-HOME-FIX 35/35, UI-4b header 30/30 and rules 24/24, UI-A2 7/7, UI-1b 47/47, UI-2 43/43, ADOPT-05 43/43, ADOPT-03 88/88, CORP-NAV 44/44, QA-1302 32/32, QA-876 3/3, TAB-ROW 25/25, FILM-FIRM-PAGES 24/24, PF-6a 52/52, PF-30s 101/101, FO-4 47/47, CL-A 31/31.

## Full CI on 42de993124: `walk j_6` red (main moved it), fixed in 35ea8f2c1f
* `getByRole("heading", { name: "Leads" })` is a loose match. Since UI-5 merged, the empty unassigned queue draws a second heading, "No unassigned leads", so the match finds two (strict mode). Now matched exactly in j_6 (lines 96, 141), j_26 (lines 93, 160) and j_36. Local walks: j_6 63/0, j_26 18/0, j_36 31/0. `check_fo4_sales_browser.ts` has the same loose match but is green (47/47), so it is left as is.

Batch failures covered: `shard (45)` (merge queue on d12d7aa773: UI-A2's Tasks pill read at 390 in the closed drawer; fixed by opening it with `shell.openPhoneMenu`, UI-A2 7/7), `walk j_6` (on 42de993124: the loose "Leads" heading match, fixed in 35ea8f2c1f) and `shard (39)` (merge queue on 42de993124: CORP-HIDE-RETAIL, new on main, read the narrow menu at 390 in the closed drawer; main merged in, and it now opens the drawer with `waitForStaffMenu`, 39/39).

## Merge queue on 42de993124: `shard (39)` red, fixed
* `check_corp_hide_retail.ts` (CORP-HIDE-RETAIL) came to main after this PR's last main merge. At 390 it waited for the staff menu's rows, which UI-4b puts in the drawer, closed until opened. Main merged in (no conflict); the check opens the drawer first (`shell.waitForStaffMenu`, narrow). CORP-HIDE-RETAIL 39/39, UI-4b header 30/30.

## Full CI on 583564a0dc: `parts (20)` CORP-HIDE-RETAIL at 390, a real drawer race, fixed
* On CI's slower runner, a tap on "Open menu" straight after `/cases` loads was undone: the drawer closed on any change of the tab's location key. The page settles its own address with a same-page replace an instant after it loads (seen as a `replaceState` to `/cases` about 1 ms after the tap locally), so a tap that landed before that replace was taken back, on a slow phone as on the runner.
* Fixed in `menu-drawer.tsx`: a replace that keeps the page is not a move (`useNavigationType()` is `REPLACE` and the pathname is the same). A push, Back, or a replace to another page still closes it. A plain click on a link in the drawer now closes it directly, so the entry for the page already shown, which the router makes a replace, still closes it.
* New H7 in `check_ui4b_header_browser.ts`, at 390 with the CPU slowed 6x: the tap straight after `/cases` loads keeps the drawer open. It failed before the fix: twice in the builder's runs and 2 of 3 in the reviewer's (`expanded: false, drawer: 0`). It is timing-bound, so it does not catch the old behaviour every time. After the fix it passed every run (2 builder, 4 reviewer). A second check: the Cases entry on `/cases` still closes the drawer.
* Runs after the fix: UI-4b header 32/32 twice, CORP-HIDE-RETAIL 39/39 twice, and UI-3b 37/37, NAV-HOME-FIX 35, UI-A2 7/7, ADOPT-05 43/43, PF-30s 101/101, TAB-ROW 25/25, UI-1b 47/47, UI-2 43/43, rules 24/24. eslint is clean.

Docs read: react-router@7.18.7 useNavigationType and Action (POP, PUSH, REPLACE) (node_modules/react-router/dist/development/index.d.mts, the package's own docs for the pinned version)

## Review round on b6943ef2c5 (Approve, 0 Important, 3 Nit): the Nits, fixed after it (they ride with UI-3a, so this head is unchanged)
* N2: on Home with the drawer open, a tap on the header's home link (the page already shown, which the router makes a same-page replace) left the drawer open. Now a plain click on any header link closes it while it is open (`menu-drawer.tsx`). New H7 check: it fails without the fix (`drawer: 1`) and passes 33/33 twice with it.
* N1 and N3: the PR body wording above (H7 is timing-bound; the first "Docs read" line is dated to the first build).
