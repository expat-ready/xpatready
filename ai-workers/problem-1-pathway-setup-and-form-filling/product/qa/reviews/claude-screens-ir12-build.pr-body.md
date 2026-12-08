Title: screens: IR-12 — a real front door at `/`, Content's home at `/content`, one not-found page and one error page

**IR-12 build (second track; the hold lifted by the founder, P-942, 8 Dec; Lead 56's rulings).** Built to the merged concept `product/screens/IR-12/concept.md` (round 2, https://github.com/expat-ready/xpatready/pull/5636) and Lead 52's answers to its questions 1-3. Router, shell and new pages only: no migration, no API change, no shared contract changed. App.tsx's pill and footer lines (IR-1's) are untouched; the frame header is untouched (IR-3, https://github.com/expat-ready/xpatready/pull/5772, changes `frame.tsx` lines 89 and below; this PR changes one link at line 66); `workspace.tsx`'s `PUBLIC` line (IR-8, https://github.com/expat-ready/xpatready/pull/5631) is untouched (the front door is added on the line that reads it). Whichever lands second merges main.

## Explainer
What changed: the root address used to open the internal Content tool. Now:
* `/` is a branded landing page for a visitor who is not signed in: Sign in, Start free trial and Pricing, four cards that say what the product does, a "Your firm's data" line, a closing "Try it with your own firm", and the site footer (IR-13). It is static: it makes no `/api/` call, so it opens with the API down.
* A signed-in person who opens `/` goes to their own home before anything is drawn: firm staff (a session, or only the "signed in" mark while the token comes back) → `/home`; our console → `/system`; a Content person → `/content` (the query kept); a case person → `/cases`; an unknown stored person → `/sign-in?unknown=1`. Back never returns to `/`.
* Content's home (Immigration programs) moved to `/content`. Its other addresses (`/c/…`, `/library/…`, `/review…`, `/structure`, `/start`, `/release`, `/releases`, `/ai…`, `/activity`) are unchanged, so bookmarks, kept tabs and tests still land. A fresh browser at `/content` is still the Configuration author (P-484 (3)). Every in-app link to `/` meaning Content now points at `/content`.
* One not-found page for every address no area knows: the address asked, "It may have moved, or the link may be old.", and one way on ("Go to the home page" and Sign in when signed out; "Go to your home" when signed in). Inside Content, the same body with "Back to Immigration programs".
* One error page, app-wide (the workspace's existing boundary, which already wraps every route): "This page could not be shown", Reload, the way home, and a reference line (time and address) to quote to support; never a stack.
* Every product sentence on the landing comes from one file, `front-door/claims.ts`; a check holds it to rows `qa/CAPABILITIES.md` shows as Works (15 rows, all Works).

Why: the investor-ready audit's IR-12: the root should be the product's front door, not the configuration tool.
What could break: a test that opened `/` with no stored person and expected Content (it now sees the landing), or asserted the path `/` for Immigration programs. Found by the concept's grep and by the 14 files that open `/` without a stored person; each now opens or asserts `/content` (listed below).

## Plan
1. Claims file and its check (done). 2. Root decision, landing, not-found and error components (done). 3. Wiring: route table, Content's home, links, workspace (done). 4. Root-links scan and the browser check, with a mutation (done). 5. Touched tests to `/content`; their suites by usage lines (done). 6. Fresh reviewer and breaker last, on the exact head.

## Done when; stop after 3 tries on any failing step
* `tests/check_ir12_front_door_browser.ts` passes on an isolated copy (48 checks, exit 0): the landing at 1440, 1024 and 400 px (no sideways scroll), its words from the claims file, no `/api/` request (and the watch does see Content's), the links, the footer, keyboard reach, axe WCAG 2.2 A/AA; each BR-1 hand-over (firm session, the mark alone, firm session plus Content person, Content person with the query, case person, unknown person); nine old Content addresses still open Content; not-found signed out, signed in and inside Content, with its tab title and where-line and axe; the Local-only `/_throw` error page, cleared by moving on, and the not-found page where `/api/demo` is not served.
* Every old link to the content tool lands: `tests/check_ir12_root_links.ts` (20 checks: no `/` link meaning Content left in `web/src`, a planted one of each form found, BR-1's order as a pure function) and the browser check's BR-4/BR-5 lines.
* `tests/check_ir12_claims.ts` (9 checks): every claim on a Works row; a planted Partial and a missing row refused.
* The reviewer approves.

Mutation: BR-1's firm-session branch removed (`if (f.staff || f.mark)` → `if (f.mark)` in `front-door/root.ts`) -> `tests/check_ir12_front_door_browser.ts` fails (run here, web rebuilt: 46/48, "a firm staff session at / lands on /home" and "m5: a firm session and a Content person: / opens /home"); `tests/check_ir12_root_links.ts` fails too (17/20).

## Checks and results
* `check_ir12_front_door_browser.ts` 55/55 (exit 0, after review round 1; 48/48 before it) on an isolated copy at 1440, 1024 and 400 px (it is also the walk at 1440 px: landing → Start free trial and Sign in links, each signed-in hand-over, Content's addresses, not-found, the error page); `check_ir12_root_links.ts` 27/27; `check_ir12_claims.ts` 9/9; web `tsc --noEmit` exit 0; `graph.mjs --check` G1 0, G2 0, G4 0, G5 0; `count-any.mjs` 413, the same as the base.
* `run-suites.sh --changed` selects every suite (a touched test is used by the runner), so the touched files' 22 suites ran by their usage lines with `run-suites.sh --only` (exit 0 each, final runs): `check_bk3_frame.ts` 156/156, `check_bk3_frame_browser.cjs` 431/431, `check_bk4a_browser.cjs` 48/48, `check_bk4b_handoffs_browser.cjs` 45/45, `check_c10_1_browser.cjs` 12/12, `check_c1116_one_way_in_browser.cjs` 31/31, `check_d1_reset_to_six_browser.cjs` 25/25, `check_demo_menu_browser.ts` 9/9, `check_fo6cs_signing_page_browser.ts` 86/86, `check_forms_focus_landings_browser.cjs` 26/26, `check_ir2a_sample_ribbon_browser.ts` 39/39, `check_pf1_module_routes.ts` 28/28, `check_s7_dialogs_browser.cjs` 12/12, `check_screen01_browser.cjs` 116/116, `check_w1_programs_r3.cjs` 26/26, `check_w1_programs_s2.cjs` 90/90, `check_w1_s1s2_fix.cjs` 30/30, `check_w1_start_setup_browser.cjs` 43/43, and the three IR-12 checks. `check_catalogue_scale.cjs` is on the runner's skip list (not a regression suite); its two `/` addresses changed to `/content`. The `tests/qa/` scripts are qa's, run by qa.
* First runs found four failures, each fixed with the test or the code: the combination page's path links still built `/?…` (now `/content?…`; the root-links scan now catches `/?` and `/#` links), two tests opened `/` meaning Content, BK-3 used `/no-such-page` as a Content address, and the outside not-found page said "Page not found" in both the line and the notice (the line now says "No such page", as Content's always did; BK-3's rule).
* Merged origin/main (no conflict; no app file changed by it); the fast checks re-ran after it: root links 22/22, claims 9/9, bk3 frame 156/156, tsc exit 0.

Duplicate check: searched BACKLOG*.md and `history/BACKLOG-done-*.md` (only IR-12 names the front door; PF-31, FD-3, IJ-6 and FD-8 own sign-in, the walk and the demo chrome), `qa/BUGS.md` (none on `/`, not-found or the error body), open PRs (#5772 IR-3, #5631 IR-8, #5849 records: none builds a landing, a not-found or an error page) and main 471857333f (no `front-door` module; `/` was the Programs page). Found: none.
Docs read: none (no new library API: react-router-dom `Navigate`, `Routes`, `useLocation` and `@axe-core/playwright` as already used in this app).
Cards: `web/src/MODULE.rows/IR-12.md`, `web/src/components/MODULE.rows/IR-12.md`.

Touched files (under `prototype/studio/`): new `web/src/modules/front-door/{claims.ts,root.ts,root-route.tsx,front-door-page.tsx}`, `web/src/components/{not-found-page.tsx,error-page.tsx}`, the two card rows, `tests/check_ir12_{claims,root_links,front_door_browser}.ts`; changed `web/src/App.tsx` (the route table: `/`, `/_throw`, Content-or-not-found as the catch-all; Shell's `/content` route, nav item, `home`, inner `*`, the demo's two `navTo`/`nav` hand-overs; not the pill or footer lines), `web/src/components/workspace.tsx` (the front door kept public; TabBoundary renders `ErrorPage`), `frame.tsx` (the Cases area's Content link), `where.ts` (Content's home and crumbs at `/content`; no crumb at `/`), `web/src/modules.tsx` (`APP_ROUTES`), `web/src/lib/simulated-people.ts` (`homeOf`), `web/src/modules/platform/session.ts` (one additive export, `signedInMarkHeld()`), `web/src/pages/{programs,structure,start,release,to-review,combination}.tsx` (one link or path each); tests changed to `/content`: `check_bk3_frame.ts`, `check_bk3_frame_browser.cjs`, `check_bk4a_browser.cjs`, `check_bk4b_handoffs_browser.cjs`, `check_c10_1_browser.cjs`, `check_c1116_one_way_in_browser.cjs`, `check_catalogue_scale.cjs`, `check_d1_reset_to_six_browser.cjs`, `check_demo_menu_browser.ts`, `check_fo6cs_signing_page_browser.ts`, `check_forms_focus_landings_browser.cjs`, `check_ir2a_sample_ribbon_browser.ts`, `check_pf1_module_routes.ts`, `check_s7_dialogs_browser.cjs`, `check_screen01_browser.cjs`, `check_w1_programs_r3.cjs`, `check_w1_programs_s2.cjs`, `check_w1_s1s2_fix.cjs`, `check_w1_start_setup_browser.cjs`, `tests/qa/check_qa22_author_flash.cjs`, `tests/qa/check_qa_am_r3_1028.cjs`, `tests/qa/check_qa_explore_1029.cjs` (22 test files, under the concept's ~25).

On the demo: open http://localhost:4400/ in a private window: the landing page; Start free trial → Sign up; Sign in → the firm sign-in. Open `/content` for Immigration programs, and `/no-such-page` for the not-found page.
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 70%.

Not built (concept §6b): a real HTTP 404 status (the server answers 200 for every path), client error reports to our logs, a product picture, the IR-14 coverage link, moving every Content address under `/content/…` (Lead 52, Q1), BR-8's demo link (Lead 52: added with one constant when IR-1 lands), the `/trust` link (once IR-8 is on main).

Pre-existing: `module-cards.py pr` fails `api/src/MODULE.cases.md` at 41 lines (over 40), on main since 43d0f6b0 (FO-8-f2), not touched here.

## Questions for the tech lead
1. **Content addresses in one list.** The concept asked for Content's prefixes "listed explicitly in the top route table". Content's Shell renders absolute inner routes, so it must stay mounted at `*`; the prefixes are one explicit list instead (`CONTENT_ADDRESS` in `App.tsx`), and any other address is the not-found page. Recommended: keep.
2. **The outside not-found page's where-line says "No such page"**, not the concept's m3 "Page not found": BK-3's rule is that the line never repeats the notice's words (`check_bk3_frame_browser.cjs`), and Content's not-found already reads that way. The tab title still says "Page not found · ExpatReady". Recommended: keep.
3. **`/_throw`'s local check.** IR-1's switch is not on main, so `/_throw` uses DEMO-MENU's `useDemoOn()` (the Demo menu's own local test: `/api/demo` served). Recommended: keep; IR-1 can point it at its switch in one line.

4. **Breaker m6: the not-found and error pages send the Configuration author with no stored person to the landing**, as BR-1b says (only `/` changed for that browser). Recommended: keep (a chosen Content person goes to `/content`); a demo copy picks a person first.
5. **Reviewer Nit 3: the landing's and not-found page's header read "ExpatReady | ExpatReady" over an empty where-line.** Left as is: the header is IR-3's (https://github.com/expat-ready/xpatready/pull/5772); a later look-pass row can drop the area name on outside pages. Recommended: a small row after IR-3.

Review and break (Opus, fresh contexts; `screens/IR-12/review.md`, `screens/IR-12/break-report.md`, `screens/IR-12/journey-test-reviewer-2026-12-08.md`):
* Round 1 on f219563e: reviewer **Changes** (3 Important, 3 Nit, 1 Pre-existing; journey score 8.5/10), breaker **Changes** (2 Major, 5 Minor).
* Fixed in 32121642 and the commits after it, each with a check line in `check_ir12_front_door_browser.ts` (now 55/55) or `check_ir12_root_links.ts` (now 24/24):
  * I1 / Major 2: Cases' and Clients' unknown addresses use the one not-found body, each with its own way back.
  * I2 / m3: the landing, not-found and error pages give the browser tab back its name on leaving; the error page names the tab.
  * I3: seeded kept tabs prove no ghost tab at `/` (the live strip, not only the stored list) and that another tab keeps its typing while one shows the error page.
  * Major 1 / Nit 2: the error reference drops the query and hash and masks a signing or pay link's token (`referenceOf`, a pass and a fail).
  * Nit 1: no import cycle (`front-door/target.ts`).
  * m4: `/` is never a kept workspace tab, and takes over the shown tab only when it hands over (the landing never replaces a Content tab). A first version that never took over left one extra tab per visit to `/`; `check_bk3_frame_browser.cjs` caught it at 375 px, and the final rule passes it.
* After round 1 the suites the fixes touch re-ran by usage lines (exit 0 each): `check_ir12_front_door_browser.ts` 55/55, `check_bk3_frame_browser.cjs` 431/431, `check_bk4a_browser.cjs` 48/48, `check_fo6cs_signing_page_browser.ts` 86/86, `check_screen01_browser.cjs` 116/116, `check_w1_start_setup_browser.cjs` 43/43, `check_pf1_module_routes.ts` 28/28, `check_bk3_frame.ts` 156/156, root links 24/24, claims 9/9.
  * m5: `/_throw` fails on purpose only when the demo status answers OK, and draws nothing until it answers.
  * m7: `/content/` marks Immigration programs in the menu.
* Pre-existing (reviewer): the error page replaces the whole frame, strip included (PF-31's one router per tab); Back reaches the other tab. A later row.

* Round 2 (diff only) on d1f6b97d: reviewer **Block** (2 Important, 1 Nit; REVIEW.md §6.3). Every round-1 Important but I3(b) confirmed fixed; m6 and Nit 3's reasons accepted.
  * I1 (I3(b) still proved nothing: the search box draws from the address): the check now marks the input element and requires the same element after the other tab's error page. Mutation: a remounting key on the tab boundary (`<TabBoundary key={tab.nav}>`) → `check_ir12_front_door_browser.ts` fails (run here: 54/55, that line).
  * I2 (the portal activation token reached the reference): `referenceOf` reads one list of token addresses (`TOKEN_ADDRESSES`: signing, paying, the web form, portal activation) and also masks any other long segment that is not a record id; a check reads every `:token` route in `web/src` and fails on one the list misses. Mutation: the portal pattern removed → `check_ir12_root_links.ts` fails (25/27).
  * Nit: the error page uses `APP_NAME`.
  * After the fixes: `check_ir12_front_door_browser.ts` 55/55, `check_ir12_root_links.ts` 27/27, claims 9/9, web tsc exit 0.

Review round 3: a fresh reviewer's whole-head review (REVIEW.md §6, after two rounds), on the exact head.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowHPYvf7wT34N8bJRr
