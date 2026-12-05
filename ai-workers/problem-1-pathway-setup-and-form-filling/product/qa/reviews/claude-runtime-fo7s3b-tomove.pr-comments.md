# PR #4857 (FO-7s3b part 2, To move): diff-only review, b1233354af..9f7cb05425

0 Important, 1 Nit, 0 Pre-existing

Scope (P-277, diff-only round): `git diff b1233354af..9f7cb05425` only. cdf6b5f632 adds records only (PR body, fresh review, journey report). 9f7cb05425 changes exactly the two things the Lead asked for: (1) LR-151 (flaky guard): the fixed waits in `tests/check_fo7s3b_tomove_browser.ts` and `tests/journeys/j_58.ts` now wait on a real condition; (2) LR-138: a `// utc-day:` note on `latestDay` in `web/src/modules/client-money/to-move/page.tsx` (comment only, no code change). No other code changed. Neither file has any `waitForTimeout` left.

Each replaced wait, checked to prove the same thing:
- `serious()` (axe): 300 ms became `waitForLoadState("networkidle")`. Same check; a timeout throws and the outer catch turns it into a FAIL line.
- T3: 500 ms became a wait for both lines to be `detached` (30 s). The assertion is unchanged (`!lineShown` for both) and a timeout throws, giving a FAIL.
- T7: 1500 ms after the h1 became `networkidle`. The scan and its positive `ways` check are unchanged, so a page that has not finished drawing still cannot pass without its buttons.
- T13 `refetch`: the sleep, the event and the sleep became a loop that sends `visibilitychange` until the GET goes out, and throws after 20 tries. `gone13` became a wait for `detached` (a timeout gives false and a FAIL). Before `backTicked`, the test now waits for the line to be there, and `.catch(() => null)` is gone, so a missing line throws and gives a FAIL. This makes the test stricter.
- T14: 500 ms + `isChecked()` became a wait for the unticked box (10 s), where a timeout means `still14 = true` and a FAIL. The assertion `still14 === false` is unchanged.
- K: the 20 x 100 ms poll became `waitForFunction` (5 s), where a timeout gives `backed = false` and a FAIL.
- j_58 step 4: both `500 ms; row.count() === 0` became `row.waitFor({state:"detached"})`, where a timeout gives false and the step fails. The `batches()` and `open()` checks are unchanged.

Findings
1. Nit. `tests/check_fo7s3b_tomove_browser.ts:349`, test weaker than before. The K focus check now accepts focus on any `[data-tomove-undo]`. Before, it had to be `undoK`, the CAD batch's button. In this state only one batch is shown, so the check still proves the same thing today, but it would pass wrongly if a second batch were on the page. Fix: `document.activeElement?.closest('[data-tomove-recorded="CAD"]') && document.activeElement.hasAttribute("data-tomove-undo")`.

What I ran: `zsh studio/tools/web-fresh.sh build`, then isolated copy `rv7s3d` on :4765 (AI_LIVE=off, PLATFORM_IDENTITY=local), then `npx tsx tests/check_fo7s3b_tomove_browser.ts 4765 xr_studio_rv7s3d`. Result: **32/32 passed**, after which the copy stopped and was removed. I did not re-run j_58 (the builder reports 25/25); its diff is the two detached-waits above. No new journey score: this round is a diff-only test-wait fix, and the journey score from the fresh reviewer's whole-head review of b1233354 still applies.

Verdict: Approve (no open Important).

Reviewer: Approve 9f7cb05425401d78516470b89b6d4d54429c7d92
