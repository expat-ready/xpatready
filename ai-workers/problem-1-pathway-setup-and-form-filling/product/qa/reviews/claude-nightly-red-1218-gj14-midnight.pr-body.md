Title: tests: NIGHTLY-RED-1218 (GJ14) — the status-expiry date field's "today" is the browser's day when the dialog opens, not the script's start day

Fixes red 1 of 7 in nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e, suites (21), job 154768752891). Test only: `tests/check_gj14fix_status_expiry_browser.ts`. US$0, live AI off. No product change.

## Explainer
What failed: "GJ14-FIX e4 pass: the date field offers from today to 10 years ahead (breaker m2)", which got `["2026-12-18","2036-12-18"]`.

Root cause (the test is wrong): the suite started at **23:58:04 UTC on 17 Dec** (job log: "check_gj14fix_status_expiry_browser.ts starts, 883 s into this part"). It ran for 162 s, so it reached e4 after midnight UTC.
* The script works out `today = inDays(0)` once, at its start, in UTC: 2026-12-17.
* The dialog works out its own day when it opens, from the device clock (`milestones.tsx` ExpiryDialog: `new Date().toLocaleDateString("en-CA")`): 2026-12-18. That is right.
* So the field was correct, and the expected value was a day old.

The same mismatch also happens every night on a Mac in IST before 05:30, because there the browser's day is ahead of UTC.

Which merge made it red: none. The e4 line came with GJ14-FIX. Tonight's shard happened to start this suite 2 minutes before midnight UTC.

The fix: the check reads the browser's day just before and just after it opens the dialog. min must equal one of those two days exactly, and max must equal that same day plus 10 years. The check stays as strict as before. The only case it now allows is a midnight that falls between the two reads, where either day is correct.

## Plan
1. Duplicate check. 2. Reproduce: main's test with the browser in a zone whose date differs from UTC. 3. Fix the check. 4. The same forced run on the fix. 5. The suite twice as CI runs it. 6. Review.

## Done when; stop after 3 tries
`check_gj14fix_status_expiry_browser.ts` passes twice in a row (`run-suites.sh --only`). Main's check fails, and the fixed check passes, with the browser's date one day off the script's UTC date. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* Reproduction: main's test with the browser context at `timezoneId: "Pacific/Pago_Pago"` (UTC-11, still 17 Dec at 01:4x UTC on 18 Dec) gave **22/23, exit 1**. "FAIL GJ14-FIX e4 pass … — ["2026-12-17","2036-12-17"]" is the nightly's failure, one day shifted.
* The fix under the same forced zone: **23/23, exit 0**: `{"min":"2026-12-17","max":"2036-12-17","dayBefore":"2026-12-17","dayAfter":"2026-12-17"}`. The zone line was temporary and is not committed.
* `run-suites.sh --only "check_gj14fix_status_expiry_browser.ts"`, run 1: **23/23, exit 0**. Run 2: **23/23, exit 0**.

Mutation: main's judge (the script's UTC start day) against a browser one day off → e4 FAILs (22/23, exit 1); this PR's judge on the same run → 23/23, exit 0
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs, main's code, qa/BUGS.md for GJ14-FIX e4 and "10 years ahead"; none
Docs read: none (no new library API)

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
