Title: qa: retry fix check_csc1s_decision_browser.cjs

**FLAKY-CSC1S** (a fix to the test only, so it may merge ahead of the queue, P-214). The lead-watch check (8 Dec 06:5x IST) listed this suite as retry-only: 21 first tries failed, each passed on retry, and no fix PR was open. Live AI was off; cost US$0.

## Root cause (P-502)
* **Logs read:** 7 first-try logs from `suite-retries-<part>` artifacts of merge-batch runs: 47911157686, 47936592614, 47943693793, 47943734815, 47951693440, 47951427517 and 47958359384. All 7 fail the same way: `locator.click: Timeout 30000ms exceeded` waiting for the dialog's "Close the case" button at `tests/check_csc1s_decision_browser.cjs:210:68` (break M2). The call log reads "element is not stable … element was detached from the DOM". Each API log shows the test's `POST /platform/session/sign-out` (200), then within about 130 ms a staff read from the case page answers **401**. That read is always `GET /runtime/cases/:id/timeline`; some runs also have `tasks/on` or `milestones`.
* **Cause:** the walk opens Close and signs out while the case page's own first reads, sent with the staff token, are still on their way.
  * One of them reaches the API after the sign-out and gets a 401.
  * `staffApi` ends the session on any 401 for the current token (`web/src/modules/platform/session.ts:267`).
  * The panel then keeps the act and the typed text as `lost` and takes the dialog away (`web/src/runtime/case-decision.tsx:105`).
  * So the walk's click waits 30 s for a dialog that is gone. It only loses when the click is slow (the dialog is still animating) on a busy runner.
* **The product is right:** it shows the very notice the test checks ("Close the case was not sent: nothing was recorded", `case-decision.tsx:126`). The fix is in the test.

## Fix
* The walk now keeps a list of the requests the page sent with a staff token that have no answer yet. The list is reset when the page navigates.
* Before the sign-out it waits until every one of them has its answer (`staffReadsAnswered()`). That way the session ends while nothing is in flight, and the walk's own click is what meets the ended session.
* The wait is for a state, not a time. Its 30 s limit only fails loudly, naming the reads still unanswered.
* No assertion changed and no sleep was added. The diff adds 13 lines of setup and 1 line in the walk (`:222`). ESLint on the file: exit 0.

## Evidence (isolated copy csc1s on :4491, `AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`, this cloud container)
* **Before the fix (main 8dcbd8138):** 52 passed, 0 failed (exit 0). The first run on a fresh copy includes the setup line.
* **Reproduced:** a throwaway copy of the test held the case timeline read until after the sign-out, then let it answer before the click. It printed "repro: held read answered 401", then failed with CI's error at line 210. That copy was deleted and never committed.
* **20 runs in a row** of the fixed test on the same copy: 20 of 20 passed, each "51 passed, 0 failed" with exit 0 (runs 1–20: 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0). There are 51 lines rather than 52 because the configured checkpoint was already loaded. Run 1 used the file before a comment-only edit; its code was the same as 2c2bfb6259.
* **Mutation:** a harness delays the timeline read 1 s on its way to the API, then waits for its answer after the sign-out.
  * With the fix it passes (exit 0, 51/51): no timeline read is in flight at the sign-out.
  * With `await staffReadsAnswered();` removed it fails (exit 1): "repro: timeline reads unanswered at sign-out: 1 · the late read answered 401", then `locator.click: Timeout 30000ms exceeded` at line 210, CI's failure.
  * The line was then put back.

## Review
* A fresh reviewer (a separate context that did not write the fix) agreed the root cause is in the test, not the product: `session.ts:258` and `case-decision.tsx:105`/`:125-126` work as designed. It found the wait sound, no assertion weakened and ESLint clean.
* It noted one gap it judged very unlikely: a read that starts after the wait (the 5-minute banner poll, `platform-banner.tsx:22`, or a re-read when the window gets focus). No change was needed.
* Nit: the comment at `:62` names "notes" as an example read, but the logs show timeline, milestones and `tasks/on`. Not fixed: it is only a comment.

Reviewer: Approve 2c2bfb6259e6c15f3ba863f0a9ae53d7913c7eee

Later commits on this branch are records only (this file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotPKuZqjyvpZZBPHUC
