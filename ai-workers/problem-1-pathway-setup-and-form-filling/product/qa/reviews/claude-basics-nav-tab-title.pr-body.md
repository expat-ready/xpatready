Title: screens: BASICS-SWEEP-NAV N2 (QA-1314) — every signed-in firm and Sales page names the browser tab "<page> · ExpatReady"

Item: none (qa basics sweep, lane BASICS-SWEEP-NAV). No migration, no shared contract, no schema, no money or permission change, no new screen.

## What and why
**N2 = QA-1314 (Minor, open, no open PR).** Every signed-in firm page (Home, Tasks, Reports, Clients, Cases, Settings and its sections, My account) and every Sales page named the browser tab "ExpatReady", whatever the page; only Trust named itself. Two browser tabs of the firm could not be told apart, and the tab never matched the heading. The full sweep list is in `product/qa/basics-sweep/BASICS-SWEEP-NAV.md` (on the lane's first PR, branch `claude/basics-nav-clients-crumb`). #7355 fixed the Studio's titles only; #7494 names this row as "in #7355", which it is not: main b2b78f4d31 still shows "ExpatReady".

**Cause.** `Frame` (`components/frame.tsx`) names the tab only for the case area (`area === "cases"`, BK-384). The firm's frame (`PlatformFrame`) and the Sales frame are `area="outside"` with `workspace`, so nothing named their tab.

**Fix (1 app file, 1 new check, 1 check updated).**
* `components/frame.tsx`: a staff workspace outside the case area (`area === "outside" && workspace`: the firm's frame and the Sales frame once someone is signed in) names the tab `<last item of the place line> · ExpatReady`, Trust's own form. Only the shown workspace tab names it; leaving gives the tab back "ExpatReady", as before. Signed out (no workspace: the sign-in card) is unchanged. The lines #7525 and #7572 change in this file (the logo's label, the menu wrapper) are not touched.
* New `tests/check_basics_nav_tab_title_browser.ts`.
* `tests/check_bk384_names_browser.ts` N4: leaving Content for the signed-in staff Home now gives "Home · ExpatReady" (was "ExpatReady"); the rule it guards, never "· Content" after leaving, is unchanged.

Duplicate check: searched the open PRs (REST: titles, bodies, changed files) for QA-1314, `document.title` and "tab title": none fixes it (#7494 points to #7355, merged, Studio only). `qa/BUGS.md` QA-1314: Open.

## Done when, with evidence
Isolated copies, never :4400, cloud session, 17 Dec. US$0, no model call.
* `tsx studio/tests/check_basics_nav_tab_title_browser.ts <port> <db>`
  * on a build with main's `components/frame.tsx` (:4470): **22 FAIL**, 4/26 passed (every title "ExpatReady"; Trust and the not-found page pass).
  * on this head's build (:4477, `xr_studio_basicstitle`): **26/26 passed, exit 0**: Owner on Home, Tasks, Clients, Team, Profile, Trust, Leads; Case officer on Home, Cases, Firm profile, Notifications; the title follows a click on the Home workspace tab; a page not found still reads "Page not found · ExpatReady".
* On the same head copy: `check_bk384_names_browser.ts` 35/35, `check_ir12_front_door_browser.ts` 55/55, `check_pf6a_frame_browser.ts` 52/52, `check_adopt05_nav_shell_browser.ts` 43/43, `check_bk3_frame.ts` 156/156; `tsc -p web` clean; eslint clean on the changed files (no explicit `any`).
* qa's own `tests/qa/check_qa_film_path_1215.cjs` QA-1314 line should pass on retest (not run here: it needs the golden demo).

## Screenshots (1440 px, the Owner on Leads; the grey bar shows the browser tab's title as read)
Before: ![before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-tab-title/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n2-before-leads-title%401440.png)

After: ![after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-tab-title/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n2-after-leads-title%401440.png)

## On the demo
Sign in as the Owner and open Home, then Tasks: the browser tab reads "Home · ExpatReady", then "Tasks · ExpatReady".

Cost: US$0. Module card (web-components): the row fragment `components/MODULE.rows/BASICS-SWEEP-NAV-N2.md` names the new check.

## Questions
None.

Question for the tech lead: fresh reviewer please

Hand-over: state: draft, built and checked on isolated copies, not reviewed; what ran: the new check on main's frame (22 FAIL) and on this head (26/26), five frame suites on the head; next step: a fresh reviewer's verdict on this head, then the ready opener; qa retests QA-1314.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs8gceD5d3xY9W4oCs
