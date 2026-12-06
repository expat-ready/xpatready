# FO-7m (monthly trust check, R1.58): diff-only review after merge-queue batch #5035

Reviewer: Opus 5.5. I did not build this. 5 Dec 2026. PR #4888, branch `claude/beautiful-ramanujan-ohnzcn`, head `09e4145113196d5d3c8726f8ed1b5f10b726e44f`. The last approved code head was `03436b06c9fe15f5840ced33481eb43ba2b58e07` (`review-ciguards-1.md`). This is a diff-only review of the push after that Approve (REVIEW.md §6, P-293: a push after Approve gets a diff-only review). It covers three commits. `1ebe58fa34` adds records only. `4f1838a591` merges origin/main. `09e4145113` is the lane's fix. **Risky PR** (money, schema, migration), so REVIEW.md §5 (LR-133, risky pull requests) applies. This diff changes no money logic, permissions, schema, migration or CI files.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What changed
* `prototype/studio/tests/check_fo7s5_statements_browser.ts:134-137`. Check K no longer reads `document.activeElement` the moment the statement panel detaches. It now waits up to 5 s with `page.waitForFunction` until the focused element carries `data-send-statement`. It then also requires `focused(open)`, which tests that the focused element is the exact opener node.
* `product/qa/reviews/claude-beautiful-ramanujan-ohnzcn.pr-body.md` gains a `Batch failures covered:` line. It names batch #5035, run 47464236135, the failing check, the root cause and the fix. The line matches the code.

## Root cause, checked against the source
* `studio/node_modules/@radix-ui/react-focus-scope` is version 1.1.12. In `dist/index.mjs:87-98`, the effect cleanup of `FocusScope` runs on unmount. It dispatches `focusScope.autoFocusOnUnmount` and calls `focus(previouslyFocusedElement)` inside `setTimeout(() => …, 0)`. Focus therefore comes back one macrotask after the content leaves the DOM. Playwright's `waitFor({ state: "detached" })` can resolve inside that gap. On a busy batch runner it did, twice. The lane's claim holds, so **this fixes the root cause**: the check now waits for the event it means to test. It is not a symptom patch.
* The app's return target is correct, so the wait hides no app bug. `web/src/components/ui/controls.tsx:129`: Radix calls `Panel`'s `onCloseAutoFocus` from that same unmount event. It focuses `returnFocus()` and prevents the default. `web/src/modules/client-money/statements/send-statement.tsx:83-84`: `returnFocus` is `() => opener.current`, the "Send statement…" button. That button sits outside the conditional `{open ? <StatementPanel…/> : null}`, so it stays mounted while the panel unmounts. If `opener.current` were ever null, Radix's fallback would be `previouslyFocusedElement`. Check K opens the panel by Enter on the opener, so that element is the same button. Focus therefore does return, and to the right control. A user sees it at once: a 0 ms timer is not a perceivable delay.
* **The check still fails if focus does not return.** If focus goes elsewhere or stays on `body`, `waitForFunction` times out after 5 s, and `.then(() => true, () => false)` turns the timeout into `false`. `ok(…, backOnOpener && …)` then fails. A wrong element that also carried `data-send-statement` would fail too, because `focused(open)` compares the exact node. The bound is 5 s and the check never retries, so a real regression is still caught. `flaky-guard.sh 4f1838a591..HEAD` prints "no wait, retry or skip added to a test" here: the new code waits for a condition, not for a fixed time.
* Same pattern as the merged `tests/check_aud4s_activity_log_browser.ts:225`.

## Could this PR's own changes affect the party page's panel?
No. The PR's app changes are one menu item in `web/src/modules/client-money/area.tsx` ("Monthly check", trust-gated), one route in `web/src/modules/client-money/routes.tsx` (`/money/monthly-check`), and new files under `monthly-check/`. None of them touches `statements/`, `controls.tsx`, the party page (`trust/party`) or focus handling. The failing step runs on the party page after a keyboard open and Escape, which never reaches the new route or menu item. The failure is explained by the Radix timer race alone.

## The merge is pure
* `git log -1 --format=%P 4f1838a591` gives `1ebe58fa34` and `5372156084` (origin/main).
* `git diff 1ebe58fa34 4f1838a591 --stat`: 24 files, all product records and tools (BACKLOG, STATE, RULES, DECISIONS, qa reports, history files, `qa-pr-opener.sh`, `check-qa-pr-opener.sh`). It includes no app code. None of these files overlaps any file this PR changes against its base (intersection empty). No FO-7m file is changed.
* `git diff 5372156084 4f1838a591 --stat` (24 files, 1972 insertions) equals the PR's own diff before the merge. The merge brought nothing else in.

## Re-run here
* `run-suites.sh --only check_fo7s5_statements_browser.ts` (PATH with `studio/node_modules/.bin`) on commit 09e4145113: **PASS, 30/30, 29 s**, on an isolated `runtime_*` copy (ports +14000), never :4400.
* `flaky-guard.sh 4f1838a591..HEAD`: "flaky guard: no wait, retry or skip added to a test".
* I did not re-run static-sweeps, migration-slots or pr-body-check. The lane reports all three green. This diff is one test line block and one body line.

Journey score: not re-run in this diff-only round. This diff changes no screen or flow, only a test of another feature (FO-7s5) and the PR body. The reviewer journey score stays the one in `journey-test-reviewer-FO-7m-2026-12-04.md` (9 / 10).

Rounds note for the tech lead: this is another post-Approve diff-only check, named like `review-ciguards-1.md` and `review-merge-1.md`. Counting rounds and any `Lead allows round 3:` line is the tech lead's call (REVIEW.md §6).

Risky-path note (LR-133): no Important is open. This diff touches no money logic, permissions, schema, migration or CI files.

**Verdict: Approve 09e4145113196d5d3c8726f8ed1b5f10b726e44f**
