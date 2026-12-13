Title: screens: C3.4, C4.1 — QA-314 the "joins" check holds the list read 1.5 s on every run (a test race, the product keeps Enter)

Test only: `studio/tests/check_forms_qa206_name_browser.cjs` (no app code, no migration, no shared contract). US$0.

## Explainer
QA-314 (Bug · Major): the browser check for naming an unheaded section (B78) twice failed its first try on CI (runs 42473396955, 43958582809) waiting for "The library already holds a section of that name, so this part joins it". The row asked which race it was: the check pressing Enter too early, or the page dropping an Enter while a name check is pending.

It is the **test race**, and the 20 Nov change already on main is the fix: after the first part is accepted, the list's refetch lands late on a slow part, so the decided part still shows as the first "Unnamed section"; the old check opened it, decided an item already decided, and the "joins" words never came. The page has no pending name check: `named` in `web/src/pages/proposals.tsx` is worked out in the browser as the person types, and a disabled Accept cannot be reached by Tab, so a reached Accept always decides on Enter.

This PR makes that race happen on **every** run, so the check can no longer pass by luck: the list's read after the first accept is held 1.5 s (as LR-110 did for C6.9), Enter is pressed at once on the reached Accept, and `CPU=4` throttles the page 4x (Chrome DevTools `Emulation.setCPUThrottlingRate`).

## Plan
1. Duplicate check (below). 2. Hold the read in the check; reproduce on the old shape (done). 3. 10 runs plain and 10 runs with CPU throttled 4x (done). 4. Opus reviewer on the exact head.

## Done when; stop after 3 tries on any step
The row's own Done when, word for word: "A step that holds the name-check read 1.5 s (as LR-110 did for C6.9) and presses Enter at once FAILS on main 96c929c9b if the product drops it, or shows the test race; after the fix the suite exits 0 on 10 runs in a row and with CPU throttled 4x."
* Held read on main 96c929c9b's page (proposals.tsx and the check are the same on 96c929c9b and origin/main 017dfa78b) with the old check shape (no wait for the list to settle, as before 20 Nov): **exit 1, TimeoutError waiting for "The library already holds a section of that name, so this part joins it"**, the CI failure exactly: it shows the test race.
* Held read with the check as on main (it waits for the list to settle): **exit 0, 16 passed, 0 failed**: the product does not drop the Enter.
* After the change, on one isolated copy (`zsh studio/tools/isolated.sh screens_qa314 4471 start`, then `node studio/tests/check_forms_qa206_name_browser.cjs 4471 xr_studio_screens_qa314`): **10 of 10 runs in a row exit 0, 16 passed, 0 failed each** (no retry).
* With CPU throttled 4x (`CPU=4 node …`): **10 of 10 runs in a row exit 0, 16 passed, 0 failed each** (no retry). Copy stopped after.

Mutation: the check's wait for the list to settle removed (the pre-20 Nov shape), with the 1.5 s hold → exit 1, TimeoutError at the "joins" words (above); put back → exit 0.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md, open PRs (records PRs too), origin branches, main's code and qa/BUGS.md for QA314, QA-314 and JOIN-RACE; found only the row itself and the QA-314 bug line; none.

## Checks
* `node P/tools/graph.mjs --check`: exit 0.
* `node studio/tools/count-any.mjs --against origin/main`: exit 0 (413, unchanged).
* `bash P/tools/run-suites.sh --changed origin/main..HEAD` on aa40113201: exit 0 (check_forms_qa206_name_browser.cjs PASS 16/16; the other chosen suites PASS; check_screen01_api.ts quarantined, P-205).

Docs read: playwright@1.64.1 page.route / Route.continue, BrowserContext.newCDPSession (the package's own types.d.ts in node_modules/playwright-core); Emulation.setCPUThrottlingRate (playwright-core's protocol.d.ts, Chrome DevTools Protocol).
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes.

## Review
Round 1 (screen-reviewer, Opus, on aa40113201a1f7b3176817ab67ee19afdab2f42d): **Approve**, 0 Important, 2 Nit, 1 Pre-existing; it re-ran the old shape with the hold itself (exit 1, the CI TimeoutError) and the branch at CPU=4 (2 of 2 exit 0, 16/16). Report: `screens/QA314-JOIN-RACE/review.md`.
* Nit 1 (the hold stays for every later list read, the comment says "after this accept"): kept as is, no new commit: holding the later reads too only makes the check harder; the 20 runs are on this exact file.
* Nit 2 (`CPU=4x` would run unthrottled silently): kept as is: CPU is a hand-run option named in the file's header; the CI run does not set it.
* Pre-existing 3 (a timed-out wait exits without the PASS/FAIL count): left for a later row, as the reviewer says.

## Questions
None. QA-314 can be closed by qa after this merges (recommendation: Closed, test race, fixed on main 20 Nov and now forced on every run).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovBoAoFA2dxhbNxHTv
