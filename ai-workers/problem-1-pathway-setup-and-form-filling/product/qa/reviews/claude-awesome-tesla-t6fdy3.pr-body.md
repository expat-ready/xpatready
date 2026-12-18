Title: screens: MINOR-BATCH-K — bulk Minor lane K (navigation and links): QA-1291 and QA-1347's booking part fixed, each with its own check

Touches: prototype/studio/web/src/modules/front-office/booking-public/frame.tsx prototype/studio/web/src/modules/front-office/booking-public/not-available.ts prototype/studio/web/src/main.tsx prototype/studio/web/src/components/link-clicks.ts prototype/studio/tests/check_minor_batch_k.ts prototype/studio/tests/check_fo3w_booking_browser.ts
(The first Touches line also named booking-public/brand.tsx, portal/frame.tsx and tests/qa/check_stray_addresses_1216.cjs: their change was taken back after review round 1, finding 1; the PR no longer changes them.)

Bulk Minor lane K (the founder's ask of 16 Dec and again 17 Dec 06:2x IST: bulk PRs so the open-bug count moves; Lead 5's brief, item none). No migration, no schema, no money or permission change, no new screen. Builders never edit `qa/BUGS.md` (P-314): qa closes the rows on its retest. **Film-first queue hold (founder, 17 Dec 06:2x IST):** this PR stays a draft and out of the merge queue until the tech lead says the Film 1 path has merged.

## Explainer
What changed: (1) QA-1347, its part (a): a booking address that finds no firm or meeting type (`/book`, `/book/<unknown firm>`, `/book/<firm>/<unknown type>`) keeps its sentence "This page is not available." and now says what to do ("The link may be old or mistyped. Ask the firm for its booking link.") with one way on, "Go to the home page". Its part (b), the portal of a firm that does not exist, is not in this PR (Questions). (2) QA-1291: a double click on any link opens it once: the second click of a quick run on a link is dropped before React or the browser act on it, so Home's "Leads" double-clicked no longer ends on Tasks.

Why: these are open Minor rows of the navigation-and-links kind (dead ends, a click that lands on the wrong page) whose files no open PR changes.

What could break: (1) nothing on the booking pages but the 404 state's body: its h1, words and `data-public-state="not-found"` stay. (2) a page that relied on a second click on a link inside a double click: none found (every `dblclick` in tests/ and acceptance/ is on a button).

## What and why
Duplicate check: no open PR is bulk Minor lane K or of this kind (Lead 5's brief, origin/main 9787a65dd2 read at 06:21 IST 17 Dec; re-read here). Searched: the 50 open PRs' bodies (REST), the pr-body files of every origin claude/ branch with work since 13 Dec not in main (`git diff origin/main...<branch> -- product/qa/reviews/`), main's code and `qa/BUGS.md`; none for QA-1347 or QA-1291.

Step 1, the map (origin/main 9787a65dd2, by reading the code; each kept row also by its failing check): the navigation-and-links rows of the about 210 open Minor rows, and what happened to each.
* **Kept (still happens; files no open PR changes):** QA-1347 (`booking-public/frame.tsx:43` Gate draws the bare sentence; `portal/sign-in-page.tsx` draws its form for any firm key: that part left after review, below), QA-1291 (no guard; `tests/qa/m3-ui-1214/probe-a4-dblclick.cjs` ends on /tasks on main).
* **Dropped: a file its fix needs is changed by an open PR** (`touch-overlap.py` with the open PRs' files read by REST, TOUCH_PRS, since GraphQL is refused in a cloud session):
  * QA-744 (Back from Sign up loses Yearly): `signup/pricing-page.tsx`, in #6103 and #7443.
  * QA-1348 ("Open Team" links to `/settings/team`): `saas/plan-change-panel.tsx`, in #6103.
  * QA-1345 (an unknown Content address as a case person reads as refused): `App.tsx:189`, in #7355.
  * QA-1344 (a wrong id under Content, ten different messages): `pages/combination.tsx`, `ai.tsx` (#7355), `review-items.tsx` (#7485).
  * QA-509 (a submitted case's questionnaire still offers "Hand to Client A"): `runtime/cases.tsx`, in #7484.
  * QA-393 (error and permission pages: wrong words, no heading): parts (b) and (c) are in `runtime/cases.tsx` (#7484) and `App.tsx` (#7355); part (a) alone would not close the row.
  * QA-1314 (firm pages' tab title is only "ExpatReady"): the tab title is set in `components/frame.tsx`, in #7355.
* **Skipped: named by an open PR's body or an origin claude/ branch's pr-body file:** QA-854 (#7007), QA-1330 (#7453), QA-1346 (#7453), QA-1130 (claude/epic-feynman-4pokv2, claude/loving-cray-6cmdhg), QA-436 (claude/loving-cray-6cmdhg), QA-874 (claude/blissful-knuth-wzkivt), QA-804 (claude/answers-bugs-records-1214), QA-1061 (#7450). STRAY-SIGNIN-GATE owns QA-1340, 1341 and 1342 (not taken).
* **Skipped: not a Minor fix:** QA-130 (the guided path's "Draft with AI or add from the library" has no address of a Draft dialog to land on; a design question, as lane C also said), QA-346 (waits on the BR-5 question for the founder), QA-1128 (the staff navigation's grouping and a 375 px menu button: a new navigation design, larger than a Minor batch item).

**Fewer than the brief's 10 to 15:** only these two navigation rows are left once the rows in open PRs' files and the rows already named elsewhere are out. Question for the tech lead below.

Plan: one commit per row, each with its lines in `tests/check_minor_batch_k.ts` (FIX, fail side, main, WIRED), then qa's own replay of the row on a fresh isolated copy, then the reviewer agent's round.

Docs read: none (no new library API; `addEventListener` capture and `MouseEvent.detail` are DOM, React Router's `Link` as used across the app).

## Done when
* QA-1347 part (a): `tests/check_minor_batch_k.ts` QA-1347 lines pass on the branch and fail on main's screen file; `tests/qa/check_stray_addresses_1216.cjs` with `STRAY_ONLY="/book"` lists no `/book` address under QA-1347 on a fresh isolated golden copy (QA-1347 stays in its NO_ROW_YET until part (b) is ruled and fixed).
* QA-1291: `tests/check_minor_batch_k.ts` QA-1291 lines pass; `tests/qa/m3-ui-1214/probe-a4-dblclick.cjs` prints PASS (4 of 4 end on Leads) on a fresh isolated copy, where main fails 2 of 4.
* `run-suites.sh --only` for the touched areas exit 0; `npm run typecheck` no new errors; the reviewer agent's round says Approve on the head. US$0, live AI off. Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: `tests/check_minor_batch_k.ts` with main 9787a65dd2's two screen files put back (`main.tsx`, `booking-public/frame.tsx`) and this branch's rule files kept: 5/8, exit 1 (from the sixth commit on: before it the check never exited non-zero, fresh reviewer's finding 4); the 3 failing lines are this PR's (QA-1347 WIRED and fail side, QA-1291 WIRED). Restored: 8/8, exit 0.

## Checks and results
**On the merged head cc61939305 (finisher F5, 17 Dec, this cloud lane's own copies, never :4400, live AI off):**

| Row | Check | On main's code | On this head |
|---|---|---|---|
| QA-1291 (a double click on a link opens it once) | `tests/check_minor_batch_k.ts` QA-1291 lines | QA-1291 WIRED FAIL (main 00f07e28a8's `main.tsx` put back: 5/8, exit 1) | 8/8, exit 0 |
| QA-1291 | `tests/qa/m3-ui-1214/probe-a4-dblclick.cjs 4471 xr_studio_scr_k`, fresh isolated golden copy scr_k :4471 (started and stopped in one command) | FAIL, 2 of 4 end on /tasks (16 Dec qa run and this lane's first-guard run, below) | PASS, every click and double click ends on Leads, exit 0 |
| QA-1347 part (a) (/book's not-found says why, with "Go to the home page") | `tests/check_minor_batch_k.ts` QA-1347 lines | QA-1347 WIRED and fail side FAIL (main's `booking-public/frame.tsx` put back: 5/8, exit 1) | 8/8, exit 0 |
| QA-1347 part (a) | `STRAY_ONLY="/book" node tests/qa/check_stray_addresses_1216.cjs 4471` on the same copy | 16 /book and portal addresses (qa's 16 Dec run on main) | QA-1347 0 addresses; TOTAL 0 of 13 addresses show a fault; exit 0 |

* `run-suites.sh --only` (the booking pages, the workspace tabs and links, the staff menu, the not-found and front door; `main.tsx` is shared, so `--changed` selects every suite and the PR's own check runs the rest), exit 0: check_minor_batch_k 8/8, check_fo3w_booking_browser 67/67, check_fo3w_manage_browser 52/52, check_pf13c_booking_brand_browser 28/28, check_pf31_multitab_browser 76/76, check_adopt05_nav_shell_browser 43/43, check_ir12_front_door_browser 55/55.
* `npm run typecheck`: PASS, no new type errors (15 known). `graph.mjs --check`: exit 0 (G1 0, G2 0). `count-any.mjs --against origin/main`: 413 = base. `pr-body-check.py`: exit 0.

**Earlier runs (before the merge):**
* `tests/check_minor_batch_k.ts`: 8/8, exit 0 (head after round 1's fixes). 5/8 with main's screen files (the Mutation line).
* QA-1291, `node tests/qa/m3-ui-1214/probe-a4-dblclick.cjs 4471 xr_studio_scr_k` on a fresh isolated golden copy (scr_k :4471, started and stopped in one command): PASS, 4 of 4 end on Leads (click and double click, with and without the Leads code held back 2.5 s), exit 0. The same probe with the first try of the guard (stopPropagation only): FAIL, 2 of 4 end on /tasks, as on main: the workspace's own capture listener on the document (`components/workspace.tsx:244`) still ran; fixed by stopImmediatePropagation in the third commit.
* QA-1347, `STRAY_ONLY="/book /portal" node tests/qa/check_stray_addresses_1216.cjs 4471` on the same kind of copy, with round 0's head (booking and portal parts): 0 of 33 addresses failed, exit 0 (qa's 16 Dec run on main: 16). The booking part is unchanged since; the portal part is taken back.
* `npm run typecheck`: PASS, no new type errors (15 known). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `pr-body-check.py`: exit 0.
* Card unchanged (web-shell, `web/src/MODULE.md`): `main.tsx` still mounts the app; the guard adds no entry point, table or invariant beyond its own file. Card unchanged (web-components, `web/src/components/MODULE.md`): `link-clicks.ts` is a helper used only by `main.tsx`.
* `run-suites.sh --only "check_minor_batch_k.ts check_fo3w_booking_browser.ts check_fo3w_manage_browser.ts check_pf13c_booking_brand_browser.ts check_pf31_multitab_browser.ts check_adopt05_nav_shell_browser.ts check_ir12_front_door_browser.ts"` (the booking pages, the workspace tabs and links, the staff menu, the not-found and front door; `main.tsx` is shared, so `--changed` selects every suite and the PR's own check runs the rest) on 07b01d889c: 6 PASS, 1 FAIL. `check_fo3w_booking_browser.ts` BR-2 pinned the 404 page's whole text to the bare sentence, the dead end QA-1347 names. BR-2's rule is that every not-found reads the same (a hidden or retired type looks like one that never existed); the line now checks that rule and the new words, in the fifth commit. Re-run: `check_fo3w_booking_browser.ts` 67/67, exit 0. The others: `check_minor_batch_k.ts` 8/8, `check_fo3w_manage_browser.ts` 52/52, `check_pf13c_booking_brand_browser.ts` 28/28, `check_pf31_multitab_browser.ts` 76/76, `check_adopt05_nav_shell_browser.ts` 43/43, `check_ir12_front_door_browser.ts` 55/55.

## Review round 1 (f4ecdc6d316013843f3c532867c02e0fa1343f4e): Reviewer Changes
* Finding 1, Important (any 404 of the open branding read taken as "no such firm"): right. `publicFirm` (`api/src/platform/branding/images.ts:94`) answers 404 for every firm not ACTIVE or TRIAL, and clients of a firm on hold may still sign in; my body's "its sign-in would be refused anyway" was wrong. Resolved by the reviewer's option (b): the portal part is taken back (`brand.tsx`, `portal/frame.tsx` as on main; QA-1347 back in the stray check's NO_ROW_YET). Option (a) needs the server to tell "no firm has this key" from "a firm that is not public", which says whether a firm key exists: a ruling for the tech lead (Questions).
* Finding 2, Nit (the "main" lines tested strings written in the test): fixed; they are gone. The main side is the Mutation line (the WIRED lines on main's files).

## Review round 2 (07b01d889c17f59f5ff3a491324668e73f2bd57e, diff since f4ecdc6d31): Reviewer Approve
* Findings 1 and 2: resolved (the reviewer checked brand.tsx, portal/frame.tsx and the stray check are byte-for-byte main's, and re-ran the Mutation line: 5/8).
* Nit 3 (the suites result was a placeholder): filled in above. The run found the BR-2 line in `check_fo3w_booking_browser.ts`, changed after round 2 (a test file only); a fresh reviewer's whole-head review follows (REVIEW.md §6), as a third round on the diff needs the Lead's line.

## Fresh reviewer (whole head 3199aa8716e00362fa1089c0b5ac543f8a316459): Changes
* Finding 4, Important (test proves nothing: the exit code was ignored): right. `check_minor_batch_k.ts` ended with a bare `summary();`, which never exits, so run-suites would pass it even with every line FAIL, and my "5/8, exit 1" was untrue (it exited 0). Fixed: `process.exit(summary() ? 1 : 0);`, as `check_minor_batch_b.ts` does. Re-run: head 8/8 exit 0; with main's `main.tsx` and `booking-public/frame.tsx` put back, 5/8 exit 1.
* The BR-2 test change, the link guard and the other body claims: held by the fresh reviewer.

## Fresh reviewer round 2 (diff since 3199aa8716): Approve ee17eff6b2cec96d432d48f90b7ca19917f9360c
* Finding 4 fixed at the root; exit codes checked by the reviewer (head 8/8 exit 0; Mutation 5/8 exit 1). Nothing new.
* The commit after it holds records only (this body, the review file and `pr-comments.md` under `product/qa/reviews/`); no code or test changed after the Approve.
* **Held as a draft (film-first, founder 17 Dec 06:2x IST):** not readied, labelled or queued until the tech lead says the Film 1 path has merged.

## Fresh reviewer 2 (whole head bb9abee666a4cda1ccbc14deff391d1ceb53442b): Approve
* At the tech lead's ask (Lead 8 on this PR, 17 Dec 09:4x IST: a fresh reviewer's Approve on the exact head). 0 Important, 0 Nit, 0 Pre-existing. The reviewer re-ran the check (8/8, exit 0) and the Mutation line (5/8, exit 1).
* The commit after it holds records only (this body, the review file and `pr-comments.md` under `product/qa/reviews/`).
* The tech lead's answers (Lead 7, 17 Dec 07:5x IST): question 1, this PR goes as it is, and a second lane-K PR takes the seven rows once #7443, #7355, #7485 and #7484 merge (QA-744 and QA-1348 wait for PRICING-APPLY). Question 2, an open read may tell an unknown firm key apart from a firm that is not public now; a later lane-K item. Film-first stands: this PR stays a draft until the Film 1 path has merged.

## Fresh reviewer (finisher F5; whole head 85c716e24073c6ec92233e2152e8a94b5e29f012, after the merge of main 00f07e28a8): Approve
* 0 Important, 2 Nit, 0 Pre-existing; journey 9/10 (`claude-awesome-tesla-t6fdy3.review.md`, last section). It re-ran on its own fresh golden copy: the check 8/8, probe-a4 PASS (4 of 4 on Leads), the /book stray replay 0 of 13; walked /book with an unknown firm and meeting type at 1440 and 375 px (mouse, keyboard, double click).
  * Nit 1 ("Go to the home page" leads to `/`, not the firm): kept; BR-2 forbids saying a firm or meeting type exists.
  * Nit 2 (the guard also drops a second quick Ctrl/Cmd click on a link): harmless; left as is.
* `Fresh reviewer: Approve 85c716e24073c6ec92233e2152e8a94b5e29f012` (REVIEW.md §6); commits after it are this PR's records only.

## Lint fix after the fresh reviewer's Approve (Desk 4 for Lead 9, 17 Dec): 383ab19e2d3e1203b027661cc429230d80f57614
* `gates` was red on 7eae1cd38a: eslint, 5 findings beyond the baseline, all in `tests/check_minor_batch_k.ts` (line 30 `'_sel' is defined but never used`; lines 35 and 36, 4 × `Unexpected any`). Fixed in 383ab19e2d: the fake click and the fake document get a type (`FakeClick`, `Pick<Document, "addEventListener">` through `unknown`), the unused parameter is dropped. Test file only; no app code, no behaviour change.
* After the fix: `npx eslint . --pass-on-unpruned-suppressions` + `eslint-report.py`: PASS, no finding beyond the baseline. `tests/check_minor_batch_k.ts` 8/8, exit 0; the Mutation line still 5/8, exit 1 (main's `main.tsx` and `booking-public/frame.tsx` put back, then restored). `npm run typecheck`: PASS, no new type errors (15 known).
* Review: a diff-only round 2 on `git diff 85c716e24073c6ec92233e2152e8a94b5e29f012..383ab19e2d3e1203b027661cc429230d80f57614` is asked of the tech lead (a push after Approve counts as a round, REVIEW.md §6).

## Hand-over (finisher F5, founder full-power run, 17 Dec 15:45 IST)
* State: main 00f07e28a8 merged in at cc61939305 (clean, no conflict; main changed none of this PR's files). Every check under "Checks and results" re-run on that merged head. Fresh reviewer 2's Approve (bb9abee666) predates the merge, so a fresh reviewer (no earlier round on this PR) reviews the whole head; its line is under "Fresh reviewer (finisher F5)".
* Next step: the ready opener (P-1018) and the tech lead's gate lines (`claude-awesome-tesla-t6fdy3.pr-comments.md`, P-911); nothing is marked ready by hand. Later lane-K items as before: the seven rows in open PRs' files, and QA-1347 part (b) (Lead 7's ruling).

## Questions
* Question for the tech lead (QA-1347 part (b), review round 1): may the open branding read (or another open read) tell "no firm has this key" apart from "this firm is not public now" (on hold, provisioning, closed), so a made-up firm's portal shows Page not found while a firm on hold keeps its Sign in and a closed one its "Portal closed"? It tells anyone whether a firm key exists; firm keys are already in the portal's and booking's public addresses. Recommendation: yes, with its own problem code for the unknown key only; a later lane-K item, with checks that a firm on hold still shows Sign in.
* Question for the tech lead: this lane found only 2 open navigation-and-links Minor rows in files no open PR changes (the brief asks 10 to 15). Seven more (QA-744, 1348, 1345, 1344, 509, 393, 1314) are dropped for #6103, #7443, #7355, #7484 and #7485. Recommendation: ship these 2 now; a second lane-K PR takes the seven once those PRs merge (#6103 has been open since early December; is it still alive?).

Cost: US$0 (no model call).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJprRzxJYLrtSKAZRDG
