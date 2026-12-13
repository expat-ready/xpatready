# Review: QA314-JOIN-RACE, round 1

Branch `claude/screens-qa314-join-race`, head `aa40113201a1f7b3176817ab67ee19afdab2f42d`, base origin/main `017dfa78b7`.
Diff: test only, `prototype/studio/tests/check_forms_qa206_name_browser.cjs` (+10 −2). Not risky (REVIEW.md §5).

**0 Important, 2 Nit, 1 Pre-existing**

## What the diff claims, checked
1. **"No async name check; a reached, enabled Accept always decides on Enter": correct.** `web/src/pages/proposals.tsx:177-178`:
   `named` is worked out from `name` state as the person types (no request). The Accept's `disabled` (line 194) depends only on
   local state. `Button` (`web/src/components/ui/controls.tsx:38`) sets the native `disabled` (also while `busy`), so a
   disabled Accept is out of the Tab order: the check's Tab loop (line 96) can only reach it when it is enabled, and Enter
   on a focused native button clicks it. Nothing in the product can drop that Enter.
2. **The real race is the stale list, a test race.** `useAction` (`web/src/lib/api.ts:106`) fires `invalidateQueries`
   without awaiting it, shows the toast, then `onDone` closes the panel (`proposals.tsx:106`). Until the list refetch
   lands, the decided part still shows as the first "Unnamed section"; the pre-20 Nov check opened it and decided an
   item already decided, so the "joins" toast never came. Both CI failures (8 Nov run 42473396955, 16 Nov run
   43958582809) predate the 20 Nov settle wait (lines 86-88) already on main.
   **Fix PR, root cause or symptom:** the root-cause fix (wait for the list to settle) is on main since 20 Nov; this PR
   adds no fix, it makes the race happen on every run so a regression of that wait fails at once. That is the right
   outcome for the row ("shows the test race").
3. **The 1.5 s hold is a faithful stand-in.** Line 77's regex needs the `/api/` prefix and ends at `?` or end of URL,
   so it holds only `GET /api/review/proposals[?group=…]`, the one list read (`api/src/review-proposals.ts:186`). It does
   not hold the page navigation `/review/proposals?…`, the `POST …/decide` or `…/undo` (method guard and path end), nor
   the other invalidated reads (review-queue, catalogue …). `p.request` (the setup API calls) is not routed. It widens
   exactly the window CI hit.
4. **Mutation proves the hold bites (independent run).** On my own copy (`isolated.sh rv_qa314 4475`, stopped after),
   the builder's pre-20 Nov shape with the hold (`/tmp/claude-0/s/759109127812/scratchpad/_qa314_nosettle.cjs`, the
   branch file minus the settle wait) exited 1 with the CI's `TimeoutError` at the "joins" wait.
5. **CPU=4 is correct for Playwright 1.64.1 Chromium.** `context.newCDPSession(page)` +
   `Emulation.setCPUThrottlingRate {rate}` is the documented route. I checked it survives navigation, including the
   cross-site process swap the check does (about:blank → app): a 3e7 sqrt loop took 54 ms at rate 1 and 237 ms at
   rate 4 after two navigations (`/tmp/claude-0/s/759109127812/scratchpad/cpu.cjs`).
6. **Branch check, CPU=4, on 4475:** 2 of 2 runs `16 passed, 0 failed`, exit 0.

## Could it still flake?
* The settle poll (line 87) waits up to 30 s for `unnamed.count() === 1`; with the hold the list lands about 1.5 s
  later (about 6 s at CPU 4x), well within. The count cannot reach 1 early: the stale list shows 2.
* The "joins" toast is pushed in `onSuccess` straight from the POST answer (not held) and lives 4.5 s; the 20 s
  `waitFor` polls, so it is caught even on a slow part.
* I found no other window. The remaining risk is a CI part slower than 30 s on the settle, which would fail at a
  named step ("B78 setup"), not as a silent timeout.

## Findings
1. **Nit** · comment narrower than the code (bug class: stale comment) · `check_forms_qa206_name_browser.cjs:73-77`.
   The comment says "the list's read after this accept is held", but the route is never removed, so every later list
   read (after the second decide too) is also held 1.5 s. Harmless today. Fix: `await p.unroute(/…/)` after the settle
   step (line 88), or say "every list read from here on" in the comment.
2. **Nit** · silent option fallback (bug class: unchecked input) · line 25. `CPU=4x` or `CPU=four` gives `NaN`, so the
   page runs unthrottled while the PR evidence says "CPU throttled 4x". Fix: print the rate in use (for example
   `step("setup: CPU throttled ${rate}x", true)`), or refuse a CPU value that is not a number.
3. **Pre-existing** · lost tally on a thrown wait (bug class: error swallows summary) · line 106. A `TimeoutError` from
   any `waitFor` exits through `.catch` without printing the `N passed, N failed` line, so failed steps before it do
   not show in the summary. This is how QA-314 reached CI as a bare TimeoutError. For a later row; not this PR.

## Screen-review and journey-test scope
Tooling row ("Item: none (tooling)"): no screen, concept, words or API change. D1–D20, the BIC scorecard
(`EXPERIENCE.md` §6) and the graph are N/A: no element or route changes. **Journey score (reviewer, the one score for this
check): 9/10**, limited to the journey the check walks: the publisher names an unheaded IMM 5475 part, then names a
second part what the library holds, by keyboard alone, and is told it joins. Evidence: my 2 runs at CPU 4x (task
completed, correct data via the check's SQL, plain words in the toast, axe on the panel, keyboard path, no page
errors). Half points: speed (not timed here) and screen sizes (1440 only). I did no headed walk: no UI changed. Report:
`journey-test-reviewer-2026-12-13.md` beside this file.

## Questions (left out, for the Lead)
* The PR body still has `RESULTS_PLAIN`, `RESULTS_CPU` and `RUN_SUITES` placeholders. The row's Done when ("exits 0 on 10
  runs in a row and with CPU throttled 4x") is shown only when those carry 10/10 counts. This Approve covers the code
  at this SHA. Merge only once they are filled with 10 of 10 exit 0 each, or the Approve does not stand.
* QA-314's line in `product/qa/BUGS.md` stays Open; the PR recommends qa closes it (test race, fixed 20 Nov, forced now).
* Pre-existing finding 3 needs a row if the Lead wants it.

**Verdict: Approve**
Reviewer: Approve aa40113201a1f7b3176817ab67ee19afdab2f42d
