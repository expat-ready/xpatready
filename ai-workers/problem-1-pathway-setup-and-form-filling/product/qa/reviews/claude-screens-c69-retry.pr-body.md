Test only: one wait in `prototype/studio/tests/check_c69_page_browser.cjs` (C6.9, the staff page "Case check from confirmed facts"). No app code, no shared contract, no migration. US$0, live AI off.

## What and why (QA1091-C69-RETRY, Major QA-1091)
`check_c69_page_browser.cjs:77` ("after Run case check, focus is on the result's heading") failed its first try in CI on 7 Dec (run [47941704802](https://github.com/expat-ready/xpatready/actions/runs/47941704802), shard 16) and 8 Dec (run [48119366374](https://github.com/expat-ready/xpatready/actions/runs/48119366374), shard 16), after QA-754's fix. Both first tries were **50/55**; the first FAIL was line 77, and every step after line 93 passed (the logs' last 40 lines), so all 5 failures sat right after Run case check.

**Root cause (evidence, not guessed; P-502).** The step read focus after `settle()`, which waits for "no `aria-busy`, no spinner" and then 300 ms. Two gaps:
1. **The run's busy state renders after `keyboard.press()` resolves.** The query library tells React about the mutation on a later `setTimeout 0` (@tanstack/query-core `notifyManager`, default scheduler `systemSetTimeoutZero`). So `settle()`'s first poll can see "not busy" before the run starts, wait 300 ms, and read focus while the POST is still in flight. Focus is then on the page (the busy button is switched off). This gives line 77's FAIL, then the result lines.
2. **The re-read after the run is not busy-marked.** `useAction` starts the re-read without awaiting it. A slow re-read therefore leaves focus right but the result not yet drawn.

Reproduced on an isolated copy of main, with a timeline recorded in the page. The run's POST was held 1 s by `p.route` (a stand-in for a slow CI runner):
```
2802 Enter · 2809 press resolved · 2819 busy=true      ← busy renders after press() resolved
3114 settle resolved · read focus: BODY                ← line 77 FAIL
3861 busy=false · 3894 result rendered · 3910 focusin result
```
The old wait, probed under a held POST or GET (1 to 3 s), failed 3 of 4 runs (line 77 and/or lines 78 and 79). It passed once, which matches CI's "sometimes".

**Fix (the wait, no retry, no sleep).** After Enter, the check waits for the run's own end:
* the button has become **Run again**, so the re-read is drawn (30 s);
* then focus is on `#result` (5 s). The result of that wait feeds the step, so a time-out fails line 77 loudly, naming where focus is (WAY-OF-WORKING "Every PR": no silent `.catch` after a wait).

`settle()` still runs after both. Nothing else changes. The app's order is unchanged and correct: focus goes to the heading 50 ms after the run, and the heading node stays when the result is drawn.

## Plan
1. Read the CI logs of both retry passes → 2. instrumented timeline on an isolated copy → 3. reproduce with held POST/GET → 4. fix the wait → 5. the same probes on the fix → 6. 5 full runs first try → 7. reviewer → 8. CI first try.

## Checks and results
* New wait under held requests: POST 1 s, 10/10 · POST 3 s, 9/9 · GET 1 s, 9/9 · GET 3 s, 9/9 · POST and GET 1.5 s each, 9/9 (steps up to line 86).
* **Done when (1):** the full check 5 runs in a row on one fresh isolated copy (`isolated.sh screens_c69r 4471 start`), first try: 55/55, 54/54, 54/54, 54/54, 54/54. Each exit 0. The setup step counts only on run 1.
* `run-suites.sh --changed origin/main..HEAD`: exit 0 (7 suites PASS, c69 55/55).
* `graph.mjs --check`: exit 0.
* `count-any.mjs --against origin/main`: 413 = 413.
* Walk at 1440 px: not applicable as a new walk (no screen change). The check itself walks the page keyboard-only at 1440, 1024 and 640 px.
* **Done when (2):** CI on this PR passes the check first try (the PR's run-suites table: `check_c69_page_browser.cjs | PASS`, not "passed on retry").

## Done when
* `node tests/check_c69_page_browser.cjs <port> <db>` passes first try 5 runs in a row on an isolated copy (done, above), and first try in CI on this PR.
* Stop after 3 tries on any failing step, then "Question for the tech lead".

Mutation: none to app code. The negative proof is the probe: the old wait fails under the held POST/GET, and the new wait passes.
Explainer: none (no screen or copy change).
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("QA-1091", "c69", "settle"), open PRs (records #6784, qa #6778), main's code and qa/BUGS.md. Found none beyond the row itself (only in records PR #6784; this spec stands in for it).
Docs read: none (no new library API). Playwright `waitFor` and `waitForFunction` are already used in this check. The query library's scheduler was read in the installed `@tanstack/query-core` 5.101.1 source (`notifyManager.js`).

## Review
Round 1 (screen-reviewer, Opus) on f3de249f14303bf7d0c630d022bcf7675513ef29: **Approve**, 0 Important, 1 Nit, 3 Pre-existing (`qa/reviews/claude-screens-c69-retry.review.md`). The reviewer reproduced the CI failure with the old wait (49/54, focus on the page body, as in CI) and confirmed that the new wait fails when focus is blocked from `#result` (53/54). The breaker was not run: there is no permissions change.
* Nit (the focus step does not say it timed out): not fixed. The step already fails loudly, and a push would need a new round.
* Pre-existing 2 (lines ~122/137, same race after Run again and Mark reviewed) and 3 (line ~151, `.catch(() => {})` after a wait): proposed as one follow-up row, below.
* Pre-existing 4 (app: a failed run leaves keyboard focus on the page body, WCAG 2.4.3, `eligibility.tsx:215-217`): proposed as a screens row.
Commits after f3de249f14 add only files under `qa/reviews/` (this body, the review, the gate lines); no code.

## Follow-ups (not in this PR, to keep its scope; for the tech lead)
The same `settle()` gap may apply to the other action steps in this check. "Run again" (line ~122) waits for the dialog to close and then for `settle()`; its re-read is not busy-marked either. They have no CI first-try failures on record. One `afterAction()` helper would close the shape everywhere (qa's report, "Later · Scaffolding"). The same follow-up row should drop line ~151's silent `.catch` (reviewer Pre-existing 3).
* Screens row (reviewer Pre-existing 4): after a failed Run case check, focus is lost on the page body. Recommendation: call `focusBack` in the run's `onError` too, with a check that makes the POST return a 4xx.

## On the demo
Nothing changes on the demo (test only).

## Questions
Question for the tech lead: shall I take the two follow-up rows above as new rows? My recommendation is yes: one test row for this check's other `settle()` reads and line ~151's `.catch`, and one screens row for focus after a failed run.

Context share: about 30 %.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouZJTrKe537mcRPFQm
