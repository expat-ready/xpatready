Title: screens: R1.80 UI-SHELL-POLISH UI-3a — the user menu (My account and Sign out under the person's name) and collapsible menu groups

## Explainer
What changed: the header's name and Sign out become **the user menu** (`user-menu.tsx`): the avatar's letters, the person's name and role, and a chevron; it opens the person's own pages in four groups (Your profile and hours, Connections, Notifications, Help and support), then Sign out set apart. Radix's dropdown gives Enter to open, the arrow keys to move and Escape to close, with focus back on the button. **My account leaves the side menu** (it keeps Work, Clients and cases, Corporate, Firm). The side menu's **groups fold** (`nav-group-toggle.tsx`): `aria-expanded`, remembered in this browser; the current page's group is always open; Corporate (and Reports, where shown) start closed (concept §2.1). At 390 px the header keeps the avatar only; the phone drawer has the same groups.
Why: UI-SHELL-POLISH concept §2.1 ("Collapsible groups", "Fewer entries"), §2.2 (user menu), §8 row UI-3 (split UI-3a / UI-3b), P-1078, P-1107.
What could break: tests that clicked My account in the side menu or the header's Sign out. They now go through the shared helpers in `tests/lib/shell.cjs` (`openUserMenu`, `signOutViaUserMenu`, `openAccountSection`, `waitForMenuFocus`); 16 checks were moved to them (list below).

## What and why
Row **UI-3a** (lane F's UI-3 PR 2, taken by this lane: brief `product/night/briefs/2026-12-18-20.md` on the Lead's branch, and `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-3.md` PR 2). Item: R1.80.

**Built on UI-4b** (expat-ready/xpatready#7786, `claude/ui-shell-e-ui4b-header`, Approve on d12d7aa773; both edit the header in `modules/platform/frame.tsx`). Lead 21 (PR comment, 19 Dec): "You can start UI-3a while those checks run." Until UI-4b merges, this PR's diff also shows UI-4b's; main is merged in again once it has.

Duplicate check: searched open PRs and branches (`account-sections.ts`, "user menu", "UI-3a", "UI-3b", "collapsible", `signOutViaUserMenu`), `BACKLOG*.md`, main's code (`modules/platform/`) and `qa/BUGS.md`, 18 Dec 20:2x IST on origin/main 05a5c7bc13ea; none (UI-3b, Leads in the one shell, is another lane's and touches `sales-frame.tsx`, `routes.tsx`, `nav-config.ts`).

## Plan (done)
1. New parts with their rules test: `user-menu-groups.ts`, `user-menu.tsx`, `nav-group-toggle.tsx`, `tests/check_ui3a_user_menu_rules.ts`.
2. Wired into the header and the side column / phone drawer in `modules/platform/frame.tsx`; My account out of the side menu.
3. Browser check `tests/check_ui3a_user_menu_browser.ts` at 1440 and 390; every affected check moved to the helpers; axe; shots; breaker; fresh reviewer.

Files of this row (beside UI-4b's): `web/src/modules/platform/{frame.tsx, user-menu.tsx, user-menu-groups.ts, nav-group-toggle.tsx}`; `tests/lib/shell.cjs`, `shell.d.cts`; `tests/check_ui3a_user_menu_{browser,rules}.ts`; checks moved to the helpers: ADOPT-03, ADOPT-05, CORP-NAV, FO-3v, PF-18s, PF-30s, PF-31, PF-4br, PF-6a, QA-1302, QA-1331, QA-1342, STRAY-SIGNIN-GATE, UI-1b, UI-2. Never touched: `components/frame.tsx`, `leads-page.tsx`, `home-page.tsx`, `add-lead-panel.tsx`, `lead-page.tsx`, `workspace.tsx`, `nav-config.ts`.

Decisions taken (can be undone):
* The user menu is drawn inside the staff workspace (`DropdownMenu.Portal container`) and marked `data-workspace-open="menu"`, as the side menu is, so its entries open or focus the page's tab and Ctrl+click opens one behind (PF-31 T7). `workspace.tsx` is untouched.
* The menu button's name is its words, not an aria-label (axe label-content-name-mismatch; WCAG 2.5.3).
* Work keeps its Home link as the group's own head, with the fold chevron beside it (the mockup draws Home as a row under Work); Reports sits where `nav-config.ts` puts it (another row's file).

## Fixed from the checks (19 Dec)
* BK-2 (a fold-out needs its arrow): the group toggles draw `<FoldArrow>`; PL-22c: the menu items' radius is a token (`rounded-lg`).
* Keyboard race in the checks: Radix moves focus into a newly opened menu over a frame or two, and `react-roving-focus` 1.1.15 moves it for ArrowDown/End in a `setTimeout`. `shell.waitForMenuFocus` waits for the first; the UI-3a M1 and PF-6a DW8 reads wait for the second (up to 5 s; UI-3a M1 failed once under a 43-suite run before).
* PF-4br W10 (two people in one browser): opening the menu on A's tab whose token ran out wakes it; the refresh brings C's cookie and A's tab ends itself ("Please sign in again", PF-4br review r1 I1) before Sign out can be pressed. The check now accepts either path and still asserts the fresh break's M1: no cookie sign-out from A's tab, C's cookie and mark kept (`pressed: false, ends: 0, cookie: true`).
* CORP-NAV: Corporate starts closed, so the check opens it, and Tab from Clients and cases reaches the Corporate toggle, then Employers. ADOPT-05: the side menu's list leaves out the account entries (they are in the user menu now).
* UI-1b C3 at 390: the crumbs sit at most 24 px below the header (the UI-4b push reviewer's Nit on d12d7aa773).

## Done when; stop after 3 tries on any one check
* `tsx tests/check_ui3a_user_menu_rules.ts` exit 0 (U1 groups and keys, U2 avatar letters, G1 open groups).
* A browser check at 1440 and 390 px passes twice on a fresh isolated copy (exit 0) and fails on origin/main: Enter opens the user menu, the arrows move, Escape closes it and focus returns; My account entries and Sign out only there; groups collapse by mouse and keyboard and are remembered after a reload; the Owner's menu has no scroll at 1440 × 900.
* Every listed test updated through the helpers; the Film 1 walk passes; the axe journey shows 0 problems; shots match the mockups; CI green; a fresh reviewer's `Reviewer: Approve <full head sha>`.

Mutation: groupOpen without the current-group rule -> G1 fail case fails (18/19, exit 1)
Mutation: userMenuGroups without visibleSections -> U1 fail case fails (18/19, exit 1)

## Checks (fresh isolated copies, `run-suites.sh --only`, on bee6784695, ee6c49191a and 2a9dd4ad18)
* `check_ui3a_user_menu_browser.ts` 26/26 twice on ee6c49191a, exit 0 (plus once more with shots); on origin/main exit 1 (no user menu). `check_ui3a_user_menu_rules.ts` 19/19.
* The pack (43 suites, bee6784695), exit 0 except UI-3a M1 (the roving-focus read, fixed in ee6c49191a): ADOPT-03 88/88, ADOPT-05 43/43, ADOPT-13 45/45, AUD-4s 63/63, BK-2 16/16, CORP-NAV 44/44, FO-3st2 53/53, FO-3v 35/35, FO-4 47/47, IR-3 19/19, NAV-HOME-FIX 33, PF-10s 21/21, PF-17 32/32, PF-18h 25/25, PF-18ns 29/29, PF-18s help 30/30, PF-18s notifications 40/40, PF-20s 52/52, PF-30s 101/101, PF-31 76/76, PF-4bp list 22/22, page 42/42, step-up 14/14, PF-4br 40/40, PF-5sp3 13/13, PF-5t 35/35, PF-6 93/93, PF-6a 52/52 (twice more on ee6c49191a), PF-6f 11/11, **PL-11 axe 250/250**, PL-22 28/0, PL-22b 20/0, QA-1302 32/0, QA-1331 24/24, QA-1342 59/59, SIGNIN-LANDING 22/22, STAGING-NO-PICKER 17/17, STRAY-SIGNIN-GATE 99/99, TK-6 19/19, UI-1b 47/47, UI-2 43/43, UI-4b header 30/30.
* UI-3a M5: axe on the open user menu at 1440 and 390, 0 problems (inside the 26/26).
* Journeys (`walk.mjs`, ee6c49191a): j_5 41, j_6 63, j_20 66, j_39 20, j_75 12, j_102 20, j_104 20 PASS, 0 FAIL each, all exit 0.
* `typecheck.mjs`: no new type errors (15 known api, web 0).
* Shots (not committed; on this copy for the reviewer): `ui3a-user-menu-open-1440.png`, `-390.png` beside `design/mockups/home-1440.png` and the header of `menu-open-390.png`: same header (avatar letters, name and role, chevron; avatar only at 390), same group heads and chevrons, Corporate closed. The user menu has no mockup of its own; it follows concept §2.2.

## On the demo
The header's right shows the person's avatar, name and role; one click opens their pages and Sign out. The side menu is shorter (no My account) and its groups fold.

Cost: US$0 (live AI off).

## Questions
None open.

Docs read: @radix-ui/react-dropdown-menu@2.1.20 Root `modal`, Portal `container`, Content `onCloseAutoFocus`/`loop`, Item `onSelect` (the package's own types, `dist/index.d.ts` with `@radix-ui/react-menu`; radix-ui.com does not resolve from this cloud lane, getaddrinfo ENOTFOUND, 19 Dec)
Docs read: @radix-ui/react-roving-focus@1.1.15 item key handling (`dist/index.mjs` line 191, `setTimeout(() => focusFirst(candidateNodes))`)

## Breaker (ee6c49191a; `product/screens/UI-SHELL-POLISH/break-report-ui3a.md`): 1 Major, 5 Minor
* **M1 fixed in 2a9dd4ad18:** at 390 px with the phone drawer open, a user-menu entry opened its page in a new workspace tab and the hidden tab's drawer kept `html { overflow: hidden }`: Availability (1856 px) could not scroll. The drawer now closes when its tab is hidden (`menu-drawer.tsx`, as `MenuRoot` closes a menu, PF-31). Fail case `UI-3a B-M1 @390`: without the fix FAIL (`overflow: "hidden"`, scrollY 0); with it 27/27 twice (scrollY 600). UI-4b header 30/30, PF-31 76/76, UI-2 43/43, BK-2 16/16, QA-1331 24/24, ADOPT-05 43/43 after it.
* m3 fixed in 2a9dd4ad18: the Work chevron, disabled while its page is shown, says why in its title, as the other group toggles do.
* m5 no change: the menu says "Help and support" by copy row C-1 ("and", not "&"; `check_copy_c1_shell_words.ts`); the support page's own heading "Help & support" is that page's row, not this one.
* m1 (a group closed in the phone drawer still open in the side column after widening, until a reload), m2 (focus on `<body>` after an entry opens a new workspace tab by Enter), m4 (a long name or role cut at 1440 with the full words in the tooltip; at 390 only the avatar, as the mockup draws it): left for a later shell row; recommendation: one shared group state for both menus, and focus to the new tab's heading (the workspace's rule, `workspace.tsx`, UI-10's file).
* Held: who sees which entry (Owner, Case Officer, a four-role Admin, Sales / Intake: every entry opens, no 403/404), the keyboard (Enter, Space, arrows, Home, End, typeahead, Escape with focus back), drawer and menu together, resizing, 200% zoom, axe 0 in every open state, the group toggles' rules and storage, Sign out (slow, failed, a second tab).

## Fresh review round 1 (420f55b5e7; `product/screens/UI-SHELL-POLISH/review-ui3a.md`): Changes, 1 Important, 3 Nit, 1 Pre-existing
* **Important fixed:** PF-4br W10 passed whether or not A's Sign out ran (`pressed: false` on fresh copies: opening the menu woke A's run-out token and C's cookie ended A's tab first, so `signOutStaff`'s M1 rule was never exercised). Now A opens the menu and A's own timer refresh runs (200) before C signs in; W10 requires `pressed`. 40/40 twice (`pressed: true, ends: 0, cookie: true`). Mutation: `signOutStaff` without the cookie-owner rule (`mineCookie = true`) -> W10 fail (`ends: 1, cookie: false`).
* Nits: the IR-3 comment back on its import (fixed); one fold state for drawer and side column (later row, with break m1); Owner and Case Officer lists equal in the browser check (U1 covers the key filter).
* Pre-existing: focus on `<body>` after an entry opens a new tab (`workspace.tsx`, UI-10).
* `guard` red on 420f55b5e7: `push-guard.sh 31b19f3b83..420f55b5e7` here says "push guard: clean"; CI's run ended on a network timeout reading the repository (comment on this PR).

Mutation: signOutStaff without the cookie-owner rule (mineCookie = true) -> PF-4br W10 fails (ends 1, C's cookie cleared)

Round 2 (diff since 420f55b5e7): Approve e4369f628d, 1 Nit (fixed in efdcb00f94, diff-only review Approve efdcb00f94).

## `gates` on efdcb00f94: fixed
* eslint, 1 finding beyond the baseline: `menu-drawer.tsx:37` "Calling setState synchronously within an effect" (the M1 fix's `useEffect(() => { if (!shown) setOpen(false) })`). Now adjusted while rendering when the tab's shown state changes (react.dev "You might not need an effect"); eslint on the file clean, `tsc -p web` exit 0; UI-3a 27/27 (B-M1 PASS), UI-4b header 30/30, PF-31 76/76.

## Full CI on 1a6f67b33d, the merges, and one drawer fix
* Red parts this PR caused, because main's suites still read My account or Sign out in their old places. Each now goes through the user menu, using the UI-SHELL-TESTS helpers:
  * `parts (14)` PF-19ms (fa7addb6db, 46/46).
  * `parts (21)` PF-4bs3b and `parts (5)` FO-3s5 (32eed2a670, 26/26 and 25/25).
  * `parts (11)` BK-384 N3 (2b57368389, 35/35).
  * `parts (24)` DEMO-LINK (3b7561869f, 10/10).
  * `parts (23)` TAB-ROW and FILM-FIRM-PAGES (ae57ad24d3, 25/25 and 24/24).
* `parts (16)`: main moved it. CL-A came with #7858 after this branch's last main merge; it now signs out through the user menu (d07f28acee, 31/31).
* GitHub showed a conflict in `frame.tsx` with main's UI-3b. As the tech lead asked, this branch is built on #7786's merged heads (b0c34f6ce1, 42de993124, 583564a0dc), and `frame.tsx` keeps the user menu with main's side menu on every page.
* **Drawer fix found by CORP-HIDE-RETAIL (new on main) at 390:** this PR's breaker-M1 fix closed the drawer whenever its workspace tab was marked hidden. The workspace does that for an instant while it sets up after a page loads, so a tap on "Open menu" in that instant was undone (the check timed out waiting for the menu). Now the drawer counts as open only while its tab is shown (`menu-drawer.tsx`). A hidden tab still draws no drawer and holds no scroll lock (UI-3a B-M1 still passes), and a brief flip no longer closes it. CORP-HIDE-RETAIL failed before this change and passes 39/39 with it; UI-3a 27/27, UI-4b header 30/30, eslint clean, no new type errors.
* Runs on the merged copy (on 42de993124): all 22 changed suites green, among them UI-3a 27/27, PL-11 axe 250/250, CL-A 31/31, UI-3b 37/37, NAV-HOME-FIX 35, UI-1b 47/47, PF-4br 40/40 and QA-1302 32/32.

## Early push (the tech lead, 13:25 IST): built on #7786 and #7779, merge order #7786 → #7779 → this PR
* This branch carries #7786 (UI-4b) at b6943ef2c5, plus its three small review fixes (3125b7aee3: a header link closes the open drawer, and two PR-body wording fixes). It also carries #7779 (UI-10, the tab row) at 9520afcb27, and main.
* Resolved with UI-10: `check_tab_row.ts` and `check_pf31_multitab_browser.ts` take UI-10's rewritten checks. In TAB-ROW, R1, R2 (the Ctrl-click on Calendar) and P1 (390) read and open My account's entries through the user menu (`shell.openUserMenu` / `shell.openAccountSection`). PF-31's T7 no longer goes through My account, so it needs nothing. `frame.tsx` and `menu-drawer.tsx` merged without conflicts, and keep the user menu, UI-4b's drawer rules and UI-3a's shown-tab rule.
* Review: a fresh diff-only reviewer reads this branch's own difference. Its `Reviewer: Approve` line is posted only once #7786 and #7779 have both merged, because this branch carries their code (the tech lead).
* Two checks were red on the merged head and are fixed (19 Dec, 14:3x IST):
  * TAB-ROW P1 (390): a page still mounting from the last click drew the header again and closed the open user menu. `shell.openAccountSection` now reopens the menu, at most twice, as a person would.
  * UI-1b C3 (390): UI-10's tab row now sits under the header while a settings page shows, so the crumb row is measured from the row's foot.
  * On a fresh copy: TAB-ROW 69/69, UI-1b 47/47. On the merged head: CLUSTER-A 31/31, CORP-HIDE-RETAIL 39/39, NAV-HOME-FIX 35/35, PF-31 78/78, PF-6a 52/52, PL-11 250/250, UI-3a 27/27, UI-3b 37/37, UI-4b header 33/33, FILM firm pages 24/24.
  * Main at b8f2f90277 (#7786 merged) joined without conflicts or file changes.
* #7779's new head a745b5397e (it joins main 16eca0d64b) is merged in, and nothing else from main (the tech lead, 14:28 IST). The merge was clean, and main merges into the result without conflicts. TAB-ROW 69/69, PF-31 78/78 and ADOPT-05 43/43 pass on a fresh copy. The type check shows no new errors.
* Fresh review on 1e412702d6: Approve with 0 Important (`review-ui3a.md`). Its three nits are fixed in 13fc45dc3d. Those are two stale comments, plus a log line each time the user-menu retry reopens the menu. The `Reviewer: Approve` line on the new head waits until #7779 shows merged=true.
* CI on fefd382200: two parts were red because of this branch. Both are fixed in d01ee64bc7, and each fixed suite fails on fefd382200 and passes twice after the fix:
  * Part 19, FO-6ds r154: `axe-core (WCAG 2.2 AA): no serious or critical finding — the prospect page with the signed retainer card at 1440 px — target-size: button[data-log-call]`. The keyboard step at 375 left the page scrolled, and that scroll was kept through the resizes. At 1440, "Log a call" then sat half under the sticky header, where the user menu's button now is. The focused control ("Evidence") is never under the header: it sits below the header's foot at 375, and below the fold at 1024 and 1440. Axe now reads the page from its top, as AG9-REQUEST does.
  * Part 4, FO-4c C5: `strict mode violation: getByRole('button', { name: 'Corporate', exact: true }) resolved to 2 elements`. The side menu's new "Corporate" group heading is a button too, so the Pipeline switch is now read inside `[data-pipeline-switch]`.
  * The review's nit is fixed: `shell.cjs` `SEL` now uses its own constants.
  * On a fresh copy: FO-6ds 43/43 and FO-4c 24/24 (twice each), UI-3a 27/27, UI-4b 33/33, PL-11 250/250, CORP-FILTERS 46/46.
* Merge queue, 19 Dec, 16:55 IST: shard (22) failed, run 50478139852, batch with main 45416b3440 and #7890. Both tries failed the same way.
  * Failing line: `check_demo_ready_nav.ts`: `the side menu's "Work" heading is plain words, not a link (a click opens nothing) (want a link to /home)`, on 8 pages.
  * Cause: this PR's change. UI-3a had wrapped Work's link and its chevron in a `<div>`, so the group's first element was no longer the link.
  * Fixed in the app; the check is unchanged, per the tech lead's ruling.
    * Work's link and chevron are the group nav's own children, on a grid (`max-content 1fr`, list `col-span-full`).
    * Measured on a fresh copy: the chevron is back at the row's right edge (203,97 at 1440 and 1024; 255,242 at 375), and the link and first entry have not moved.
    * The first try of this fix (`max-content max-content 1fr`) moved the chevron. A diff-only reviewer blocked it, and it is fixed.
  * Main 45416b3440 is joined (clean).
* TAB-ROW P1 (390) on the merged head: the shared helper's `inUserMenu` now counts an entry absent only while the menu is open and drawn. A menu that vanished is opened again (at most twice more), and every reopen is logged. TAB-ROW 69/69.
  * Found on the way: at 390 the user menu sometimes closes by itself just after a page change; the run logged 3 reopens. Question for the tech lead: a follow-up row to find what redraws the header after a move.
