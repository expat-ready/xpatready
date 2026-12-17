Title: screens: BASICS-SWEEP-NAV N1 — Clients and Cases name their own page in the place line and the workspace tab

Item: none (qa basics sweep, lane BASICS-SWEEP-NAV). No migration, no shared contract, no schema, no money or permission change, no new screen.

## What and why
The basics sweep of navigation and the frame (every staff page in the menu, Owner and Case officer; the full list is in `product/qa/basics-sweep/BASICS-SWEEP-NAV.md`, added here) found one Major with no open PR:

**N1 (Major).** On Clients and Cases the place line read "Clients and cases" alone. It never named the page, so its last item did not match the heading (ADOPT-05 BR-5), and the workspace tab takes its name from that last item: with both open, the strip showed two tabs both called "Clients and cases".

**Cause.** Both pages sit inside one `PlatformFrame` for the whole case area (`runtime/clients.tsx`, `runtime/cases.tsx`) with no crumbs of their own, so `Place` (`modules/platform/frame.tsx`) drew only the group crumb from `placeCrumb`.

**Fix (2 app files, 1 new check).**
* `modules/platform/nav-config.ts`: `pageCrumb(pathname)` returns the menu entry's own words for an address that IS a menu entry, when they differ from the group's crumb ("Clients", "Cases"); `null` for the Settings hub (entry and crumb are both "Settings"), for an address no entry names, and for any page that already gives its own crumbs.
* `modules/platform/frame.tsx` `Place`: when the page gives no crumbs and is not in an area frame, the trail is the group crumb, then `pageCrumb`. Every other page's trail is unchanged. The import is on a line of its own, because #7525 changes the `nav-config` import line.
* New `tests/check_basics_nav_page_crumb_browser.ts`.

Duplicate check: searched the open PRs (REST, all titles, bodies and changed files), `qa/BUGS.md` and main's code for "Clients and cases", the crumb trail and tab names: none. #7525 and #7540 change other lines of `modules/platform/frame.tsx`; #7572 changes `components/workspace.tsx` (not touched here).

## Done when, with evidence
Isolated copy `qanav` on :4470 (own database `xr_studio_qanav`, never :4400), cloud session, 17 Dec. US$0, no model call.
* `tsx studio/tests/check_basics_nav_page_crumb_browser.ts 4470 xr_studio_qanav`
  * on main's web build (b2b78f4d31): **6 FAIL**, 14/20 passed. Trail `["Clients and cases"]` with heading "Clients" (Owner and Case officer, both pages); tabs `["Clients and cases","Clients and cases"]`.
  * on this head's web build: **20/20 passed, exit 0**.
* The fail guards in the same check: Home ("Work › Home"), Tasks, Unmatched, the Settings hub ("Settings" alone) and Firm profile keep their trails.

## Screenshots (1440 px, the Owner; before above, after below)
Clients then Cases from the side menu: the tabs and the place line.

Before: ![before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-clients-crumb/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n1-before-tabs-cases%401440.png)

After: ![after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-clients-crumb/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n1-after-tabs-cases%401440.png)

The Case officer on Clients, before and after:
![officer before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-clients-crumb/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n1-before-officer-clients%401440.png)
![officer after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-clients-crumb/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n1-after-officer-clients%401440.png)

## On the demo
Sign in as the Owner, click Clients, then Cases in the side menu: the place line reads "Clients and cases › Cases" and the two tabs read "Clients" and "Cases".

Cost: US$0. Module card (web-shell): the row fragment `web/src/MODULE.rows/BASICS-SWEEP-NAV-N1.md` names `pageCrumb` and the new check.

## Questions
None for this fix. The findings list names N4 (menu "Prospects" opens "Pipeline"), N5 ("Sales" first crumb) and N6 (Bookings › Calendar) for the tech lead's call; recommendation: one name per page, the menu's.

Question for the tech lead: fresh reviewer please

Hand-over: state: draft, built and checked on an isolated copy, not reviewed; what ran: the new check on main's build (6 FAIL) and on this head (20/20), the walk of 49 addresses in two roles; next step: a fresh reviewer's verdict on this head, then the ready opener.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs8gceD5d3xY9W4oCs
