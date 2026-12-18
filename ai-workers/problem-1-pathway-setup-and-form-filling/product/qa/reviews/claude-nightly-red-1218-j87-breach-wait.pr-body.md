Title: tests: NIGHTLY-RED-1218 (J-87) — W2 counts firm A's line once the breach page has drawn from its read, not while the list's link still shows

Fixes red 6 of 7 in nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e, walks batch 4, job 154768945951). Test only: `tests/journeys/j_87.ts`. US$0, live AI off. No product change.

## Explainer
What failed: J-87 W2 (`"opened":true,"firmA":"0"`), and W5 at 1440, 1024 and 400 px. W5 fails only because of W2: it looks for W2's line by the id W2 found, and W2 found none (`"shownAll":false`).

Root cause (the walk is wrong):
* W2 decides the breach page is open when "the URL moved and the description shows" (`getByText(DESC).first()`). Then it waits for `networkidle` and counts firm A's OUR_STAFF lines.
* The breach page loads on first use: ADOPT-04 `lazyPage`, since 13 Dec. Until its chunk has loaded, **the list page is still on screen, and its link is the description text**.
* So on a slow machine, all three conditions can hold before the breach has been read at all: the URL has moved, the description shows (in the list's link), and the network is idle while the chunk is parsed. The count then finds 0.

The product is right. `SystemAccessLines` (`api/src/platform/audit/access/lines.ts`) commits firm A's line in the same transaction as the read, before it answers.

Evidence:
* Main's walk under parallel load (two suites running beside it) failed W2 in 1 of 3 runs (12/13, exit 1).
* With the breach page's JS chunk held back 3 s (a temporary `page.route` delay, not committed), main's walk gives **exactly the nightly's result: 9 PASS, 4 FAIL (W2, W5 ×3), exit 1**.
* The same delay on the API read instead does not fail it, because the page shows a loading state, not the description. So the window really is the chunk.

Which merge made it red: none. The window has been open since ADOPT-04 (d9b9738c2b, 13 Dec), and it shows only on a slow runner.

The fix: W2 also waits for `[data-breach-status]`, the status line that only the breach page draws, and only from the breach's own read. After that the line is committed, so the count is exact. Nothing is polled or retried, and the assertion is unchanged.

## Plan
1. Duplicate check. 2. Reproduce under load, then deterministically. 3. Wait for the page's own marker. 4. The forced run and three loaded runs on the fix. 5. Review.

## Done when; stop after 3 tries
`walk.mjs j_87` runs 13/13 three times under load, and passes with the page chunk delayed 3 s, where main fails with the nightly's 9/13. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* Main, under load (`run-suites.sh --only "check_screen01_api.ts check_as2cs_share_browser.ts"` running beside it):
  * run 1: **12 PASS, 1 FAIL, exit 1**: "FAIL J-87 W2 … "firmA":"0"".
  * run 2: **13/13, exit 0**.
  * Unloaded run: **13/13, exit 0**.
* Main with the breach page chunk delayed 3 s: **9 PASS, 4 FAIL, exit 1**, the nightly's shape.
* This PR with the chunk delayed 3 s: **13 PASS, 0 FAIL, exit 0**.
* This PR under load (three suites running beside it), runs 1, 2 and 3: **13/13, exit 0** each. W2: `"firmA":"1","firmB":"0"`.

Mutation: main's "opened" condition (URL + description text) with the page chunk delayed 3 s → W2 FAILs (firmA 0) and W5 ×3 with it, 9/13 exit 1; this PR's condition on the same run → 13/13 exit 0
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs, main's code, qa/BUGS.md for J-87 W2 and breach read lines; none
Docs read: none (no new library API; Playwright locator.waitFor and page.route as already used in this repo)

On the demo: nothing changes.
Cost: US$0.

## Review
Not yet.

## Questions
None.

## Hand-over
Hand-over: fix and checks done on this branch; next step is the review, then the label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAy1LJseuJRq7cYHW
