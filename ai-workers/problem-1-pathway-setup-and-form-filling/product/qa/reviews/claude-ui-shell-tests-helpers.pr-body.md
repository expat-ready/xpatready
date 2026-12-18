Title: tests: UI-SHELL-TESTS — shell helpers in `tests/lib/shell.cjs` (Sign out, My account, staff menu, crumbs and Back); the checks call them

Row UI-SHELL-TESTS (brief UI-1b, PR 1 of 2; concept `product/screens/UI-SHELL-POLISH/concept.md` §8 rows UI-1b and UI-3, §13 G8). Tests only: no app file changes, no breaker.

## What and why
UI-1b moves the crumbs into the page header and UI-3 moves My account and Sign out into a user menu. Today ~74 checks read those parts with their own selectors, so each move would have to edit every check. This PR puts the reads in one place, `tests/lib/shell.cjs` (types in `shell.d.cts`), written against **today's** UI, and converts the checks to call it. UI-1b and UI-3 then change only the helper bodies.

Helpers: `signOutViaUserMenu`, `signOutControl`, `signOutCount`, `signOutShown`; `openAccountSection`, `accountSection`, `visibleAccountSection`, `accountSections`, `visibleAccountSections`, `accountSectionCount`, `waitForAccountSection`; `readStaffMenu`, `staffMenu`, `shownStaffMenu`, `staffMenuLink`, `staffMenuGroups`, `waitForStaffMenu`; `readCrumbs`, `goBack`, `backLink`, `whereLine`, `crumbTrail`, `whereText`, `otherAreaLink`, `waitForCrumbs`; `SEL` (the selector strings, for axe `include` and in-page reads).

## No test weakened
Each converted line asserts what it asserted before: the same element, the same strictness (a strict click stays strict: `signOutViaUserMenu` and `openAccountSection` at 1440 click exactly one element), the same counts (`signOutCount(p, { exact: false })` where the check used a plain `getByRole`, exact where it used exact). Where a check used `.first()` among both menus, the helper reads the wide menu's entry, which is the first in the page.

## Left out
* Files open PRs edit: `check_bk3_client_browser.cjs`, `check_bk3_links_browser.cjs`, `check_stray_signin_gate_browser.ts` (#7679), `check_pf4bs3b_set_password_page.ts` (#7678), `qa/basics_audit_1218/portal-walk2.cjs` (#7725).
* Not the staff shell (grep hits only): the console's Sign out (`check_pf17_console_browser.ts`), the client portal's Sign out (`qa/qa_r162_walk.cjs`, `check_pf4ps_portal_browser.ts`, `check_cp1_password*.ts`), "Sign out everywhere" (`check_pf4r_lockout_race.ts`, `j_5.ts` comments), the WherePanel's `data-where-panel` (`check_c119_library_items_browser.cjs`, `check_w1_structure_browser.cjs`, `qa/m3-ui-1214/walks-k4.cjs`), the staging stubs' own markup (`check_film_staging_signin.ts`, `check_phone_staging_walk.ts`).
* Helpers cannot cover (UI-3/UI-4b rewrite them): `check_qa1331_phone_name_browser.ts` (the header's Sign out geometry), `check_pf6a_frame_browser.ts` DW8 keyboard (Tab reaches "Sign out").

## Duplicate check
Open PRs and branches searched for `signOutViaUserMenu`, "UI-1b", `WhereLine`, `tests/lib`: no overlap (UI-1a #7631 and UI-2 #7677 name UI-1b only as later work).

## Status
See the Hand-over comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnkPp3RgiA47HRbg3T
