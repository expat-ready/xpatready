# Review: UI-SHELL-TESTS (PR #7731), round 1 (fresh reviewer)

Head reviewed: `4a9739ed7fbce732a2912c06c9e46a512a015bd2` (branch `claude/ui-shell-tests-helpers`), diff `origin/main...HEAD`.
Rules: root `REVIEW.md` (severity, rounds), `.claude/skills/screen-review`, `.claude/skills/journey-test`.

**1 Important, 2 Nit, 0 Pre-existing**

## What was checked
* Every changed line of the 62 converted files, read against the old line: same element, same strictness, same counted set.
* `tests/lib/shell.cjs` against today's markup: `web/src/components/frame.tsx:73-90` (where-line: one `[data-where]`,
  one `nav[aria-label="Path"]`, `[data-where-back]`, `[data-where-area]`), `:141` (the frame's one `<header>` holding
  Sign out; `PageScaffold`'s `<header data-page-scaffold>` and the terms page's Sign out, `terms-gate.tsx:119`, hold none
  in a header), `:155-157` (the menu slot comes before `<main>`, so `[data-staff-menu]` is first in the page and
  `nth(1)` / `.first()` over all `[data-account-section]` picked the wide menu's entry at 1440, as the PR body says),
  `modules/platform/frame.tsx:168-173` (wide and small menus).
* Viewports of the files where a strict wide-menu read replaced a `.first()` or `:visible` read (pf4br, pf10s, su_step_up,
  qa860, j_75, tk6, route_error_residuals): all at 1440 or unchanged in meaning.
* Imports: TS files `import shell from ".../lib/shell.cjs"`, CJS `require`; relative depths right for `tests/`,
  `tests/qa/`, `tests/qa/m3-ui-*/`, `tests/journeys/`, `tests/demo/`. `node --check` on every changed .cjs: clean.
  `require("./tests/lib/shell.cjs")` loads, 26 exports. Type check: `PASS no new type errors (15 known, 0 fixed)`.
* Scope: only `tests/**` and the PR body changed; no app file. Left-out files untouched: `check_bk3_client_browser.cjs`,
  `check_bk3_links_browser.cjs`, `check_stray_signin_gate_browser.ts`, `check_pf4bs3b_set_password_page.ts`,
  `qa/basics_audit_1218/portal-walk2.cjs`.
* Counts kept: `signOutCount(p, { exact: false })` where the old line was a plain `getByRole` (fo4_sales:225, j_6:247),
  exact where it was exact (signin_landing:208/212). Strict clicks stay strict or got stricter (`.first()` dropped).

## Findings

**1. Important: helper misapplied, a check broken for two of its cases (bug class: wrong argument kind / test proves nothing).**
`tests/check_adopt03_error_boundary_browser.ts:102`: `await p.locator(c.menu.link).first().click()` became
`await openAccountSection(p, c.menu.link)` for every case in `CASES`, but only the staff case's `menu.link` was changed to
an address (`:66`, `"/home"`). The public case (`:70`, `"[data-route-error-home]"`) and the Content case (`:72`,
`'nav[aria-label="Studio"] a[href="/library/sections"]'`) still hold CSS selectors, so the helper now looks for
`[data-account-section="[data-route-error-home]"]:visible`, which never exists: the click times out and throws, and the
two "a link in the frame still moves … and the error state goes" checks for /pricing and /library/fields no longer run.
No CI workflow names this check, so a green CI does not show it.
Fix: keep the helper for the staff case only, e.g. `c.staff ? await openAccountSection(p, c.menu.link) : await
p.locator(c.menu.link).first().click();` (or give `menu` an `open(p)` function per case), and run the check once at 1440.

**2. Nit: `openAccountSection`'s strictness claim (bug class: comment overstates).** `tests/lib/shell.cjs:38-41` decides
with an instant `isVisible()`; right after `goto`, before the frame has drawn the menu, it takes the `:visible`.first()
path. At 1440 that still resolves to the wide entry, so no verdict changes, but the PR body's "click exactly one element"
holds only once the menu is drawn. Fix: wait for either menu first (`page.locator(WIDE).or(page.locator(NARROW)).first().waitFor()`), or reword the comment.

**3. Nit: header-text Sign out reads left unconverted and unnamed (bug class: incomplete inventory).**
`tests/check_qa1302_firm_frame_browser.ts:92` and `tests/qa/check_qa1302_retest_1216.cjs:35` assert `/Sign out/` in the
header's text; UI-3 (Sign out into the user menu) will break them, yet the PR body's "Helpers cannot cover" list names
only qa1331 and pf6a DW8. Fix: add both to that list (or read them through `signOutShown`).

## Questions for the tech lead (left-out work, P-582: an X-row, a row left out so it is not lost)
* The two header-text reads in finding 3 need a home in UI-3's row if they stay as they are.
* `readStaffMenu`, `waitForStaffMenu`, `waitForAccountSection`, `whereText`, `waitForCrumbs` have no caller yet; fine as
  API for UI-1b/UI-3, noted only so nobody counts them as tested.

## Journey score
Not scored: this PR changes tests only (no screen, no user-facing change), and the caller ruled out starting the studio
or running browser suites on this machine. The one journey score for this check falls to PR 2 (UI-1b), where the crumbs
move. Could not check: the converted suites' run on this head (CI's result is the evidence for "suite stays green").

## Verdict
Changes: one Important (finding 1) with a clear one-line fix; the rest of the conversion asserts what it asserted before.

Reviewer: Changes 4a9739ed7fbce732a2912c06c9e46a512a015bd2
