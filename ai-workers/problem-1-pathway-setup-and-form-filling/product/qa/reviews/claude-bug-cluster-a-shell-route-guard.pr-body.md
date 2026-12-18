Title: screens: CL-A — bug cluster A, the Shell's route guard: a case person's stray Content address is Page not found, Sign out lands on the front door, no 403 on every page (QA-1345, QA-1330, QA-1351)

**Bug cluster A (P-1114: before Film 1; R1.80).** Root cause (`reports/2026-12-18-bug-clusters.md`, cluster A): `App.tsx` still mounts the old demo frame and the simulated-person picker with no real session check, so wrong-role addresses open firm pages, and signing out lands on an error. Rows still open after the retest round on https://github.com/expat-ready/xpatready/pull/7756: QA-1345, QA-1330, QA-1351 (QA-1340 and QA-1341 closed there; QA-1342 is https://github.com/expat-ready/xpatready/pull/7630's).

## Plan (written before the build)
1. **The guard, once (new file `web/src/lib/shell-route-guard.ts`).** `STUDIO_PAGES` (the Shell's route table's paths) and `shellView(pathname, casePerson)`: a case person's "This page is for the configuration people" notice only on a Content page that exists; any other address Page not found with "Go to your home".
2. **QA-1345** through it: `App.tsx` Shell draws `NotFoundBody` (no `back`, so "Go to your home" from IR-12 BR-1's target) for `view === "not-found"`; the tab keeps "Page not found · ExpatReady".
3. **QA-1330**, two causes, both traced in a browser on main 05a5c7bc13 (each half alone still lands on `/cases`: proved by taking either out, below):
   * `web/src/runtime/session-restored.tsx` `useFirmFrame`: after an explicit Sign out the case and client area keeps the firm's frame at that address until the front door replaces the page (workspace.tsx startAlone, SIGNIN-LANDING). It dropped the firm's frame at once and drew the local copy's simulated case area for a moment, whose first render chose the Case officer for a browser with no person (`runtime/cases.tsx` SimulatedCaseArea stores `xr-actor` user-O), so `/` handed the signed-out person on to `/cases`.
   * `web/src/lib/api.ts` `releaseKept`: an explicit Sign out (drafts.tsx `onForget`) ends every kept person (QA-1302 option 1's keeping holder), so `/`, read in the render that swaps the tab, finds no chosen person. A session that ends by itself still keeps its page.
   Now Sign out on a case page lands on the front door `/` with **Sign in**.
4. **QA-1351** (`api/src/main.ts`, one decorator): `GET /api/demo/status` is a case read (`@CaseRead()`): any known person, a case person too, gets the demo's state; nobody and an unknown name keep their 401 (the error page's test switch reads it). It was a configuration read: a case person got 403, one console error on every page. Local copy only (off one, every `/api/demo/*` is a bare 404 first, DEMO-OFF). The many suites that stand in for "off a local copy" by answering `/api/demo/status` with 404 keep working, as the address does not change.
5. New check `tests/check_cluster_a_shell_route_guard.ts` (browser, 1440 and 390 px, axe), one line per row; it fails on main.

Fixes QA-1345
Fixes QA-1330
Fixes QA-1351

## Done when
* `tsx studio/tests/check_cluster_a_shell_route_guard.ts <port> <db>` passes twice (exit 0) on a fresh isolated copy at 1440 and 390 px, axe 0 serious or critical, and fails on main.
* The breaker has no open Must; CI green on the head; `Reviewer: Approve <full head sha>` on the head from a fresh reviewer.
* Stop after 3 tries on any step; a refused text goes on this PR word for word.

## Review
* **Round 1, fresh reviewer on 532a29b3ad: Approve, 0 Important, 2 Nit, 1 Pre-existing** (`screens/CL-A/review.md`). n1 the check asserted the not-found link's address, not its words → fixed: it asserts "Go to your home". n2 `leftAt` in `useFirmFrame` was never cleared → fixed: another address or a new sign-in ends it. Pre-existing: the Content shell's own reads (`/api/runs`, `/api/draft`, `/api/review-queue`) are refused to a case person on any Content address, on main's `/content` too: a follow-up row, not this cluster.
* **Breaker on 532a29b3ad: 0 Must, 1 Should, 2 Minor** (`screens/CL-A/break-report.md`). The off-local proof the tech lead asked for holds: on a copy run as staging, `GET /api/demo/status` is a bare 404 (0 bytes) for every caller and header tried. S1 (a simulated person picked before the firm sign-in still hands `/` on to their own simulated home after Sign out, local copy only), S3 (a client's "Go to your home" leads to `/cases`, pre-existing IR-12 target): **row CL-A2 after Film 1, the tech lead's decision (comment 7845749938)**. S2 (a client reads the local demo's status): no new reach, no change.
* **Round 2, fresh reviewer on fcdbe72f69 (the diff since 532a29b3ad): Approve, 0 Important, 2 Nit.** n1 the S1 deferral was not in the repository → named here: CL-A2 (Lead 21). n2 the tech lead's line signs in again on a fresh page, so it does not exercise the `leftAt` clearing; left as is (optional; the reviewer traced the clearing by hand: on the Sign out address `leaving` turns false only with a new sign-in, which sets the firm frame in the same render). Check 28/28 twice on the reviewer's own copy.
* **Tech lead (Lead 21, comment 7845538196): keep both files beyond the brief.** Added the asked line: sign out on a case, sign in again as the same person, open the same case: the firm's frame, no simulated person (both widths). The breaker is asked to prove `/api/demo/status` is a bare 404 for a case person on a copy run as staging.

* **CI part 13 on 9ac9abb0ea (a code cause, fixed):** `check_bulk_minor_messages_f_panel.ts` failed twice: `ReferenceError: Cannot access 'forgotten' before initialization` at `lib/api.ts:63`. `api.ts` called `onForget` while modules load; `drafts.tsx` imports `session.ts`, which imports `api.ts`, so a suite that loads `session.ts` first reached `drafts.tsx`'s listener set before it was made. Fix: the listener is registered with the first kept person (`actAsSession`), never at load. The suite: exit 1 on 9ac9abb0ea locally, 5/5 exit 0 with the fix; the cluster check 28/28 twice on fresh copy cla6; `check_qa1302_firm_frame_browser.ts` 32/32 and `check_signin_landing_browser.ts` 22/22 again.

## Checks
* **New check, fresh isolated copy built from the branch** after review round 1 and the tech lead's line (`zsh studio/tools/isolated.sh cla5 4476 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local`): **run 1 28/28, exit 0; run 2 28/28, exit 0** (1440 and 390 px; axe 0 serious or critical on the Case officer's Page not found and on the front door after Sign out; no sideways scroll; no page error). Round 1's 26-line check: 26/26 twice on copy cla3 (head df8c1a64f2).
* **Fails on main** (05a5c7bc13, copy screens_cla 4471): **exit 9, 13/22**: every row line fails at both widths (QA-1345 ×2, QA-1351 API + ×4, QA-1330 ×2); only G, the fail sides and K pass.
* **Mutation** (`onForget(releaseKept)` taken out, copy cla4 4475): **exit 2**: both QA-1330 lines fail (lands on `/cases`). The useFirmFrame half alone was try 2's state minus the reverted flag: also `/cases` (run on copy cla2, exit 2).
* Tries on QA-1330: 3 of 3 used (try 1 `releaseKept` alone; try 2 a "leaving" mark in `components/frame.tsx`, reverted: the area's own arrival effect clears it on mount; try 3 the `useFirmFrame` half, passes).
* `tsc --noEmit` (web): exit 0. ESLint on the 6 touched files: exit 0. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0 (413, unchanged).
* Neighbour suites, each on its own fresh copy built from head 532a29b3ad (`run-suites.sh --changed` selects all: `App.tsx` and `lib/api.ts` are shared): `check_qa1302_firm_frame_browser.ts` 32/32 exit 0; `check_signin_landing_browser.ts` 22/22 exit 0; `check_stray_signin_gate_browser.ts` 99/99 exit 0; `check_ir12_front_door_browser.ts` 55/55 exit 0; `check_adopt03_error_boundary_browser.ts` 88/88 exit 0; `check_demo_menu_browser.ts` 9/9 exit 0; `check_staging_no_picker_browser.ts` 17/17 exit 0; `check_bk4a_browser.cjs` 48/48 exit 0. The PR's own checks run the rest.
* Module cards: `MODULE.cases.md: 41 lines, over 40` fails on main already (not touched here).

Duplicate check: searched open PRs (53: titles and branches), origin branches, `qa/BUGS.md` and main's code for QA-1345, QA-1330, QA-1351, cluster A, route guard, `App.tsx`, `lib/api.ts` at 20:1x IST 18 Dec; none for this cluster. Overlap: https://github.com/expat-ready/xpatready/pull/7751 (CL-B, approved) edits the same `App.tsx` line (the case person's notice); this PR wires its line last and merges main on conflict. Two files beyond the brief's list (`api/src/main.ts`, one decorator; `web/src/runtime/session-restored.tsx`): a Question for the tech lead on this PR, recommendation taken.
Docs read: react-router@7.18.7 matchPath and PathPattern (the package's own type declarations, node_modules/react-router/dist/development/*.d.ts).
Card unchanged: the cards' invariants hold; this row's entry points and its check are on the row files `web/src/MODULE.rows/CL-A.md`, `web/src/runtime/MODULE.rows/CL-A.md`, `api/src/MODULE.core.rows/CL-A.md`.
Breaker: yes (sign-in and permissions).
Cost: US$0 (no model call; live AI off).
On the demo: as the Case officer open `/library` (Page not found, Go to your home); signed in as the Owner, open a case and press Sign out (the front door with Sign in).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTRXEKVnu2pRKRFHuP
