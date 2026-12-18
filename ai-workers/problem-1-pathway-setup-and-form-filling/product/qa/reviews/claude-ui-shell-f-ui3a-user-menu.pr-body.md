Title: screens: R1.80 UI-SHELL-POLISH UI-3a — the user menu (My account and Sign out under the person's name) and collapsible menu groups

## Explainer
What changed (so far): new parts, **not wired yet**: the user menu (`user-menu.tsx`: the avatar's letters, the person's name and role; it opens the person's own pages in four groups, then Sign out set apart; Radix's dropdown gives Enter to open, the arrow keys to move, Escape to close with focus back on the button), its pure rules (`user-menu-groups.ts`: the groups from account-sections.ts with the same key rules, the avatar's letters, and which side-menu group is open), and the collapsible group header (`nav-group-toggle.tsx`: `aria-expanded`, remembered in this browser, the current page's group always open). Nothing on screen changes until the wiring commit.
Why: UI-SHELL-POLISH concept §2.1 ("Collapsible groups", "Fewer entries"), §2.2 (user menu), §8 row UI-3 (split UI-3a / UI-3b), P-1078, P-1107.
What could break: nothing yet (new files only). After wiring: My account's entries and Sign out leave the side menu and the header for the user menu; every test that clicks them moves to the shared helpers in `tests/lib/`.

## What and why
Row **UI-3a** (lane F's UI-3 PR 2, taken by this lane: brief `product/night/briefs/2026-12-18-20.md` on the Lead's branch, and `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-3.md` PR 2). Item: R1.80.

**Start conditions:** UI-3a is wired only after UI-4b (`claude/ui-shell-e-ui4b-header`) has merged: both edit the header in `modules/platform/frame.tsx`. It uses UI-SHELL-TESTS' helpers in `tests/lib/` (`signOutViaUserMenu`, `openAccountSection`, `readStaffMenu`; lane D). Until then this branch holds new files and their tests only.

Duplicate check: searched open PRs and branches (`account-sections.ts`, "user menu", "UI-3a", "UI-3b", "collapsible", `signOutViaUserMenu`), `BACKLOG*.md`, main's code (`modules/platform/`) and `qa/BUGS.md`, 18 Dec 20:2x IST on origin/main 05a5c7bc13ea; none (UI-3b, Leads in the one shell, is another lane's and touches `sales-frame.tsx`, `routes.tsx`, `nav-config.ts`).

## Plan
1. New files with their tests, unwired (this commit): `user-menu-groups.ts`, `user-menu.tsx`, `nav-group-toggle.tsx`, `tests/check_ui3a_user_menu_rules.ts`.
2. After UI-4b merges: wire the user menu into the header (replacing the name and Sign out) and the toggles into the side column and the phone drawer in `modules/platform/frame.tsx`; My account leaves the side menu (`account-sections.ts` / `release-one-menu.ts` as needed); the helper bodies in `tests/lib/` and the tests the helpers did not cover.
3. Browser check `tests/check_ui3a_user_menu_browser.ts` at 1440 and 390 (keyboard rules, remembered groups, Owner's menu with no scroll at 1440 × 900; fails on origin/main), axe journey, shots beside the mockups, breaker run (keyboard, focus, who sees which entry), fresh reviewer on the head.

### Wiring draft (18 Dec, 18:1x UTC): `claude/ui-shell-f-ui3a-wiring-draft` (9836bcbc5b), on UI-4b's wiring draft; moves here after UI-4b merges
* Wired: the user menu replaces the header's name and Sign out; My account leaves the side menu (it keeps Work, Clients, Firm, Reports, Corporate); the side menu's groups have toggles (Work keeps its Home link with a chevron beside it).
* Decision taken (can be undone): the user menu is drawn inside the staff workspace (`DropdownMenu.Portal container`) and marked `data-workspace-open="menu"`, as the side menu is, so its entries open or focus the page's tab and Ctrl+click opens one behind (PF-31 T7 caught a browser tab before). `workspace.tsx` is untouched.
* Fixed from the checks: the menu button's name is its words, not an aria-label (axe label-content-name-mismatch; WCAG 2.5.3); a race in PF-6a's keyboard step (End pressed before Radix moved focus to the first item).
* Helpers (`tests/lib/shell.cjs`): Sign out and My account through the user menu (`openUserMenu`, `closeUserMenu`); a frame with no user menu (the Sales area's) keeps its own Sign out, so `signOutControl` and `signOutViaUserMenu` fall back to it.
* Tests updated: QA-1331 (now the user menu's button at 320-1440 px), PF-6a DW6/DW8, PF-30s F10, PF-18s DW1, PF-31 T7, QA-1342, STRAY-SIGNIN-GATE, PF-4br, QA-1302 FF5, FO-3v V1, ADOPT-03.
* Runs (fresh copies, `run-suites.sh --only` or the usage line): `check_ui3a_user_menu_browser.ts` 26/26 twice, exit 0; on origin/main exit 1 (no user menu). PF-31 76/76, PF-6a 52/52, QA-1331 24/24, ADOPT-13 45/45, FO-3v 35/35, PF-18s 30/30, PF-30s 101/101, QA-1342 59/59, SIGNIN-LANDING 22/22, STRAY-SIGNIN-GATE 99/99, TK6 19/19, ADOPT-03 22/22, AUD-4s 63/63, FO-3st2 53/53, FO-4 40/40, PF-4br 29/29, PF-5t 35/35, STAGING-NO-PICKER 17/17; journeys j_5 41, j_6 63, j_20 66, j_39 20, j_75 12, j_102 20, j_104 20, all exit 0.
* Still to do on the final branch: axe journey, shots beside the mockups, breaker, fresh reviewer.

## Done when; stop after 3 tries on any one check
* `tsx tests/check_ui3a_user_menu_rules.ts` exit 0 (U1 groups and keys, U2 avatar letters, G1 open groups).
* A browser check at 1440 and 390 px passes twice on a fresh isolated copy (exit 0) and fails on origin/main: Enter opens the user menu, the arrows move, Escape closes it and focus returns; My account entries and Sign out only there; groups collapse by mouse and keyboard and are remembered after a reload; the Owner's menu has no scroll at 1440 × 900.
* Every listed test updated through the helpers; the Film 1 walk passes; the axe journey shows 0 problems; shots match the mockups; CI green; a fresh reviewer's `Reviewer: Approve <full head sha>`.

Mutation: groupOpen without the current-group rule -> G1 fail case fails (18/19, exit 1)
Mutation: userMenuGroups without visibleSections -> U1 fail case fails (18/19, exit 1)

## Checks
* `tsx tests/check_ui3a_user_menu_rules.ts`: exit 0, 19/19. `tsc -p web/tsconfig.json --noEmit`: exit 0. eslint on the new files: exit 0.

## On the demo
Nothing yet (unwired).

Cost: US$0 (live AI off).

## Questions
None yet.

Docs read: none yet (Radix dropdown-menu is used as the case header already uses it; the version's docs are read before wiring)

Breaker: yes after wiring (keyboard, focus, who sees which entry).
