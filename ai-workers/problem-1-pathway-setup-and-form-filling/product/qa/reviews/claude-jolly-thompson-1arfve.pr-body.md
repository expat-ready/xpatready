screens: PL-11 — WCAG 2.2 AA pass over the demo screens and client pages (1440 and 375 px), keyboard walk, public /accessibility statement

**PL-11 (CR-355; research G8, A11Y-22; P-944), screens lane, size L, US$0, live AI off.** No migration. No shared contract changed. One new public route, `/accessibility`, added in `modules/platform/routes.tsx` (PF-1's module seam; App.tsx untouched).

## Explainer
What changed: before, axe ran inside single journeys but never as one pass over the whole demo path and every client page. Now one check opens 25 pages (the signing page in its three steps), each at 1440 px and at 375 px, as the person who uses it. On each it runs axe-core with the WCAG 2.0/2.1/2.2 A and AA rules (2.5.8 target size is among them). It walks every tab stop with the keyboard and checks that no focused control is entirely hidden under the "Sample data" ribbon, a sticky header or another fixed element (2.4.11). It also checks that the codes and passwords a client types accept a paste (3.3.8). There is also a public accessibility statement at `/accessibility`, linked from the public footer.
Why: row PL-11. The production-look research (G8) found no app-wide accessibility pass and no statement.
What could break: (1) The public footer has one more link, "Accessibility", after Status. IR-13's footer check lists the links exactly, so its expected list gains `/accessibility` (one line). (2) No API, schema or data change. (3) Two small screen fixes from the breaker's round 1: on the case page, the case index's current link ("Overview") uses `text-text-link` in place of `text-primary`, so it is readable in dark mode (it was 1.39:1). Closing the Case team dialog now puts focus back on "Case team". In light mode, `text-text-link` is the darker blue used for every other current chip.

## What and why
* `tests/check_pl11_a11y.ts` (new): the journey. A1 axe (light and dark theme), A2 focus not hidden, A3 the keyboard walk (each page's stops, in order), A4 paste, A5 the statement, A6 the mutation run inside the check every time.
* Pages walked (the research's 10 demo screens, while DEMO-SCRIPT is not on main, plus every client page):
  * Public: Pricing, Sign up, Trust (public), the statement.
  * The firm: Home, Pipeline, a prospect (conflict check), a retainer, a client's record (Portal access), a case, a combination's release (release pin), My account › Trust.
  * The client: the retainer signing page (`/sign/:token`: send a code, type the code, agree to sign electronically), the questionnaire, the client's own link before the code, with the code field, and with their questions (`/link`).
  * The client portal: Set up your portal, Home, a case, page not found, Sign in, Forgot password.
* `web/src/modules/platform/accessibility/statement.ts` and `statement-page.tsx` (new): the statement, from one typed list. It has its "As of" date, the standard aimed for (a goal, not a certified claim), what was checked, how, two known exceptions, and how to report a barrier. It is marked Sample wording, "Unconfirmed: no counsel".
* `web/src/runtime/case-index.tsx`: the current link's colour (dark-mode contrast, 1.4.3). `web/src/runtime/team.tsx`: focus back to "Case team" on close (2.4.3), through the shared Dialog's `returnFocus`; the check covers Escape and the Close button.
* `web/src/components/public-footer.tsx`: the "Accessibility" link. `web/src/modules/platform/routes.tsx`: the route.
* `tests/check_ir13_legal_browser.ts`: L4's expected footer list gains `/accessibility`.
* `product/screens/pl-11/keyboard-walk.md`: the keyboard walk the check recorded (every page, both widths, each stop by role and name).
* Module card rows: `web/src/MODULE.rows/PL-11.md`, `web/src/components/MODULE.rows/PL-11.md`, `web/src/runtime/MODULE.rows/PL-11.md`. `qa/built/PL-11.md`.

## Plan
1. Duplicate check (below). 2. The journey over every page at both widths (done). 3. Fix what it finds: nothing serious or critical, so nothing to fix. One 2.4.11 overlap from a toast is listed as an exception (below). 4. The statement page (done). 5. Mutation (done). 6. Fresh reviewer on the exact head, then the breaker (screens).

## Done when; stop after 3 tries on any failing check
`tests/check_pl11_a11y.ts` exits 0 on an isolated copy (usage line in the file):
* "the journey shows 0 serious or critical axe issues on every demo-script screen and client page at both widths": A1, 100 checks (25 pages × 2 widths × light and dark theme); a last check fails if any of the 25 pages was not reached.
* "a keyboard-only walk of the demo path is recorded (steps and focus order in the PR)": A3, each stop visible; the order is in `product/screens/pl-11/keyboard-walk.md` (summary below).
* "focus is never hidden under the ribbon (a check per screen)": A2, one per page per width.
* "`/accessibility` is live with its date and exceptions": A5. It is public, answers 200, has its h1, "As of 12 December 2026" and at least one exception, and the public footer links to it in the same tab.
* 3.3.8: A4, on the signing page's and the link's code fields and the portal's set-up and sign-in password fields.

Mutation: `web/src/modules/portal/sign-in-page.tsx` with its email `<label>` line deleted → "PL-11 A1: Portal: Sign in … at 1440 px" and "… at 375 px" fail with `critical label (1): #_r_0_` (19/21, exit 2; restored after). The check also runs the same mutation in the page every time (A6: the label removed in the browser → axe finds a critical "label" violation).

## Checks and results (on 30378d13cc plus the IR-13 line)
* `tests/check_pl11_a11y.ts 4447 xr_studio_screens_pl11`: **250/250 passed, exit 0** on the final head (249/249 on 9e1bae6a, the fresh reviewer's run too) (round 1 head 657947e0: 154/154; the reviewer reran it: 154/154). In light mode axe found no violation of any impact on the 50 page-widths.
* Dark mode proven: with the case index's old `text-primary` put back, "Case … at 1440 px, dark theme" and "… at 375 px, dark theme" fail with `serious color-contrast (1): .text-primary` (exit 3; restored).
* Runtime suites for the two runtime files, each on a fresh copy: c611_team_browser 22/22, ir6_case_overview_browser 46/46, c611_ja2_browser 19/19. c611_imm5476_browser 5/6: its "Client A" tab matches 4 elements (strict mode). It fails the same way with both runtime edits undone, so it is not this PR's.
* `run-suites.sh --changed` chose ALL (a new web file: "no route found"), so per `/next` §4 I ran the suites of the files I touched. Each exits 0:
  * Static: b148_words 13/13, bk3_frame 156/156, bk2_fold_outs, bk4a, bk4b_handoffs, bk4c, contract_seams 131, demo_link, ir12_root_links, ir9_plain_words, pfle_libraries, pl20_new_tab_guard, pl5_trust_extras, qa182_no_box_words, stand_ins, fo7r_statement (names a `statement.ts`) 46, pf1_module_routes 28/28, b170c_xfa_adapter.
  * Browser, each on a fresh isolated copy: ir13_legal_browser 43/43 (after its footer line), pl8_public_status_browser 22/22, pl20_same_tab_browser 48/48, bk13_zero_code_run 45/45.
  * The PR's GitHub check runs the rest.
* `npx tsc -p web/tsconfig.json --noEmit`: exit 0. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 (base 413).
* `module-cards.py pr`: FAIL only on `api/src/MODULE.cases.md: 41 lines, over 40`. That is already on main (the same failure shows with this branch's changes stashed). This PR does not touch that card.

Keyboard walk, summary (stops at 1440 / 375 px; counts depend on the copy's data, e.g. the pipeline's prospects):
* Pricing 15/15 · Sign up 17/17 · Trust 4/4 · Statement 8/8
* Home 50/50 · Pipeline 32/32 · My account › Trust 48/48 · Prospect 31/31 · Retainer 28/28 · Client record 16/16 · Case 129/126 · Combination 42/29
* Signing page: step 1 2/2, the code 4/4, agree 3/3 · Questionnaire 36/36 · Link before code 2/2 · code 4/4 · questions 35/35
* Portal: Set up 3/3 · Home 2/2 · Case 24/24 · Not found 2/2 · Sign in 5/5 · Forgot password 1/1

On the demo path, the order runs header, the "where am I" line, the page's tabs, then the content, top to bottom. Example, the case at 1440 px: Cases home, Cases, Clients, the person picker, Back: Cases, …, Overview, People, Documents, Forms, Review, Submission and fees, Steps, Notes, then the overview's controls.

Known exceptions (on the statement):
* Toasts: a toast in the bottom corner (gone after 4.5 s, 9 s for an error; Dismiss closes it) can sit over a control near the bottom of a firm screen. The first run caught this on the retainer at 375 px ("Download version 1" under the toaster, just after Prepare retainer). The check waits for the toast stack to empty before each walk and says so in a comment.
* No review by a daily assistive-technology user yet.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PL-11, A11Y-22, "accessibility statement", WCAG), the open PRs and branches (pl-11, a11y, accessib, wcag; #6469 PL-9 is help, not accessibility), main's code (per-journey axe lines only, no app-wide pass, no `/accessibility` route) and qa/BUGS.md; none.
Docs read: none (no new library API; `@axe-core/playwright`'s `AxeBuilder.withTags().analyze()` as already used in `tests/check_pl9_help.ts`-style checks and `tests/journeys/j_102.ts`; axe-core 4.14 rule tags read from the installed package, `axe.getRules(['wcag22aa'])` → `target-size`)
Card unchanged: the web-shell and web-components cards' invariants are unchanged; this row's test is in their `MODULE.rows/PL-11.md`.
Waits on: DEMO-SCRIPT is not on main yet, so the pages are the research's 10 screens plus every client page (the row's own fallback, as PL-9 did). A screen DEMO-SCRIPT adds is one more `page(...)` line in the check.

## On the demo
At :4400 after merge, open `/accessibility`, or follow "Accessibility" in the footer of `/pricing`. To rerun the pass, use the usage line in `tests/check_pl11_a11y.ts`.

Cost: US$0 (no model call, no paid run). Context share: one cloud builder session.

## Review round 1 (657947e0, Changes): each finding answered
* I1 (signing page only half checked): fixed in the next commit. The journey now sends the code, runs axe, the walk and the paste check on the code step, types the emailed code, and runs axe and the walk on the consent step.
* I2 (two checks could be skipped silently): fixed. The link's "send a code" and the portal case each fail in words when missing, and a last check names any of the 25 pages not reached.
* Nit (statement: "copy a code by hand"): fixed. It now reads "can be pasted, or filled in by the browser or a password manager".
* Nit (the loose h1 ready check): fixed by a guard. Each page fails if it shows the app's Not found or "Something went wrong" (not on the portal's own Not found page). The signing page's steps wait on their own markers.
* Nit (Pipeline 47 against 50 against 32): the counts depend on the copy's data. The summary now says so and quotes this run.
* Pre-existing (toasts): agreed, it is listed as an exception. The follow-up question is below.

## Review round 1, breaker (657947e0, Changes): each finding answered
* M1 (dark-mode contrast on the case index, missed because the check ran in light only): fixed (`case-index.tsx`). The check now runs axe again in the dark theme on every page at both widths, and the mutation above proves it catches the old colour.
* m1 (Case team close sends focus to the body): fixed (`team.tsx`), with a check. Pipeline's "Move to…" menu shows a serious `aria-hidden-focus` from axe only while it is open. The menu is Radix's modal dropdown: it hides the page with aria-hidden and keeps focus inside, so a keyboard user never reaches the hidden controls. It is not changed here (shared menu primitive) and is listed for the follow-up question.
* m2 (statement opens at the bottom from the footer; `#a11y-known` does not scroll): fixed, with two checks.
* m3 (check paths that pass without testing): the silent skips are fixed (round 1 reviewer I2; the link's button is now waited for, not counted), and so is the loose h1 (page guard). The link's consent card is posted by API as a stand-in: the link's three walked states are before the code, the code, and the questions. The paste check proves only that the paste is not blocked, which is 3.3.8's ask.
* m4 (`/trust`, `/trust/security`, `/sign-up/verify` have no footer link to the statement): not changed. Those pages have no public footer today, and adding one is outside the touch list. The statement is linked from every page that has the footer.

## Review round 2 (404b01ec): reviewer Approve, breaker Approve
* Reviewer nit (the pages-walked guard compared counts only): fixed in 83afc297. It now checks that each named page was reached.
* Breaker m5 (dark theme: the focus ring on the case index links is about 1.15:1, WCAG 2.4.7): older than this PR. The same `focus-visible:ring-primary/40` pattern is in 7 more places, among them the shared Back link in `components/frame.tsx`. It is listed on the statement as a known exception (`dark-focus`) and raised as a question below. axe does not test whether focus can be seen.
* Breaker n1 (on `/accessibility`, the page's own footer link does nothing when scrolled to the bottom): not changed. A link to the page you are on is a no-op, as on the other public pages.

## CI on 9e1bae6a and the fresh reviewer's nits
* `types` failed. Two `until(() => …)` waits in the check passed a function returning a boolean where `until` wants a Promise (TS2322, lines 222 and 301). Fixed by making both `async`. `node product/tools/typecheck.mjs` now gives "PASS no new type errors (15 known, 0 fixed)".
* The fresh reviewer's 3 nits, done in the same push:
  * `team.tsx` uses the shared Dialog's `returnFocus` in place of the hand-written focus call.
  * The statement now says "the keyboard walks every tab stop in order".
  * The `dark-focus` exception names the case page's two other links.
* c611_team_browser 22/22 after the change.
* `parts (3)` on 9e1bae6a: run-suites could not read the check's usage line (it wants `isolated.sh <name> <port> start [KEY=V ...] && tsx studio/tests/<file>`), so the suite was refused. Fixed: the line has that form now. `run-suites.sh --only "check_pl11_a11y.ts check_ir13_legal_browser.ts"`: PASS 250/250 and 43/43, exit 0. `ci` on 9e1bae6a was the roll-up of `types` (fixed).

## Questions
* Question for the tech lead: should a toast give way to keyboard focus? For example, Escape could dismiss the newest toast, which the WCAG 2.4.11 Understanding text accepts for author-dismissable content, or the toast stack could keep clear of the focused control. Recommendation: a small follow-up row for `components/frame.tsx`'s Toaster (shared, every lane), then drop the toast exception and the check's wait. The same row could make Pipeline's "Move to…" menu non-modal, or check it open, so axe stays clean with the menu open. It is outside this row's touch list, so it is not done here.
* Question for the tech lead: should a follow-up row give the dark theme a visible focus ring? The breaker's round-2 m5 found `focus-visible:ring-primary/40` (about 1.15:1 in dark) on the case index and 7 other places, the shared Back link among them. Recommendation: one shared focus-ring token for the dark theme in the same follow-up as the toast row, then drop the `dark-focus` exception.
* Question for the tech lead: the statement says "A public contact address for accessibility is not published yet". Recommendation: the founder names one, or the support address once PL-4's mail domain is live.
