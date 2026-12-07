# Review round 2: claude/fervent-tesla-o9wvd8 (QA-866, the open line menu closes when another line's upload ends)

Head reviewed: `066e5633f66560395cb8a3f2f7f567d9a58bcba3`. Round 1 reviewed: `ae55956fd543ee126e13ec46ec31b8a0b6c76a83` (`review-r1.md`). Diff only (P-277, REVIEW.md round 2): `git diff ae55956fd..066e5633f`, one commit (`066e5633f6`). It changes 4 files: `tests/check_qa866_upload_menu_focus.ts` (+15/-8), `web/src/runtime/checklist.tsx` (1 line), the PR body (1 line), and it adds `review-r1.md`. I did not run the app or the check. The builder reports 6/6 with exit 0 on a fresh isolated copy. With the mutation (follow: backIfHere → back) it reports 4/6, and F1 fails with the same evidence as in round 1. tsc and eslint exit 0. Risky PR (REVIEW.md §5)? No, same as round 1.

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff; round 1's P1-P3 stand as written for the Lead's rows)

## (1) I1 (silent waits): resolved

* **`held`** (now :80): `within("F1: line 1's upload sends its PATCH", 30_000, held)`. If no PATCH comes, the check fails after 30 s and names the step.
* **`idle()`** (now :64): every use goes through `within("<step>: no request left in flight", 30_000, …)` and names its step: `"F1"` (:85), `"F2 setup"` (:98) and `"F2"` (:101). None is left without a limit.
* **History click** (now :90-91): the `.catch(() => undefined)` is gone, so a click timeout now throws Playwright's TimeoutError. The dialog check is now `waitFor({ timeout: 5_000 }).then(() => true, () => false)`, which feeds `ok(...)` and becomes a named FAIL line. This is the form round 1 asked for, and the one-frame-late false failure is gone too.
* No `.catch(() => undefined)` follows any wait anywhere in the file now. The only `catch` left is :29, around the setup `execFileSync` calls. That is not a wait, round 1 had it already, and the check verifies its result on the next line (:30).
* `within` itself (:53-57) is sound. `t` is assigned inside the Promise executor, which runs synchronously, so the `finally` always clears the timer. A wait that wins the race leaves no timer behind to keep the process alive.

## (2) N1 and N2: answered

* **N1** (the request hand-back is not tested): answered by narrowing the claim, which was one of the two fixes round 1 offered. The PR body's mutation line now names only the upload's hand-back (`follow`). The check's header (:10-11) says outright that the request's hand-back takes the same guard and that no step holds a request. That is honest about what the check proves. The call site at `checklist.tsx:177` stays unpinned, but it has been disclosed, so it is not hidden.
* **N2** (`!a.isConnected` can never be true): the clause is dropped at `checklist.tsx:169`, with a comment that a removed node's focus falls to the body. The behaviour is the same. The `a === document.body` test covered that case already.

## (3) Anything new? The `within` error under run-suites

When `within` times out, it rejects with `Error("QA-866 <step>: not within 30 s")`. The rejection passes through the `try/finally` at :41-107, so `browser.close()` still runs, and then it reaches the top-level `await`. Node prints the uncaught error and exits 1. `process.exit(rec.summary() …)` at :108 is never reached, so no summary line is printed. The `ok` lines already written stay in the log.

Under `product/tools/run-suites.sh`, exit 1 is a FAIL row. `why()` (:291) first looks for `^(FAIL|STOP)` lines and otherwise takes the first `Error: ` line. On a timeout with no earlier FAIL line, the row therefore reads `exit 1: Error: QA-866 F1: line 1's upload sends its PATCH: not within 30 s` (cut to 80 characters). The job log's `::group::` (:477-479) shows the last 40 lines with the stack. The failure ends within 30 s, at the step that caused it, and does not run on to the 1200 s limit as exit 124. That is exactly what I1 asked for.

**Acceptable.** The rule (`WAY-OF-WORKING.md:39`) asks for a loud, named failure, not a particular form of it. This crash is the same form that every Playwright `waitFor({ timeout })` in the file already takes (`ended()` at :49-50 and the page load at :67), so the file stays consistent. One small difference: a timeout from `within` does not appear in `rec.summary()`'s pass/fail counts. Exit 1 and the named error line are enough for CI and for a person reading the log, so I raise nothing.

Nothing else in the diff is new. The `checklist.tsx` change removes only a dead condition. The PR body change only narrows the mutation line.

## Carried over from round 1 (not findings; merge preconditions round 1 already named)

* The PR body still has `RESULTS_PENDING` (line 26) and `RUNS_PENDING` (line 37) for the j_70 walks with the fix, and `Reviewer: REVIEW_PENDING` (line 42). The builder fills them in before the `review: approved` label counts for the merge.
* Round 1 asked that the PR's "Questions for the tech lead" name Pre-existing P1 (`focusCard` after a 401 in the middle of an upload). That section is outside this diff. The Lead should carry P1-P3 into rows (P-582).

## Journey score

I gave no journey-test score: round 2 is diff only and the caller said not to run the app. The builder's scripted check results are quoted above as reported, not as my own run.

Reviewer: Approve 066e5633f66560395cb8a3f2f7f567d9a58bcba3

**Verdict: Approve**
