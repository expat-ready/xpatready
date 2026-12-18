Title: tests: NIGHTLY-RED-1218 (PF-5t) — DW9 follows Sign out to the front door, as SIGNIN-LANDING made it

Fixes red 2 of 7 in nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e, suites shard 21). Test only: `tests/check_pf5t_terms_browser.ts`. US$0, live AI off. No product change.

## Explainer
What failed: PF-5t DW9 timed out after 15 s: "waiting for getByRole('heading', { name: 'Sign in to your firm' }) to be visible". It happens right after Sign out is clicked on the terms page.

Root cause (the test is out of date):
* #7604 SIGNIN-LANDING (R1.80, P-1073; commit 9d08906547, merged 17 Dec 23:25 UTC, the nightly's head) made firm staff Sign out open the front door `/`, no longer the sign-in card.
* The terms page's Sign out button calls the same `signOut` as the frame's (`web/src/modules/platform/frame.tsx:215`, passed to `TermsPage` at line 274).
* That PR amended AUD-4s DW1b and PF-31 B1 to follow the front door (commit e4621b23b3). It missed this check.

The product does what P-1073 decided, so the check follows it.

Which merge made it red: #7604 (9d08906547).

The fix: DW9 waits for the front door (`[data-door-sign-in]`, the same marker AUD-4s uses), and its pass now also asserts that the address is `/`. The 401 on the old token and the "accepted nothing" fail case are unchanged. Nothing is loosened: the new pass checks one thing more than the old one did.

## Plan
1. Duplicate check. 2. Reproduce on main. 3. Follow the front door as in e4621b23b3. 4. Two runs. 5. Review.

## Done when; stop after 3 tries
`run-suites.sh --only check_pf5t_terms_browser.ts` exits 0 twice, where main exits 1 at DW9. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* Main: **exit 1**, `TimeoutError` waiting for "Sign in to your firm" at DW9 (the nightly's failure).
* This PR, run 1: **35 PASS, 0 FAIL, exit 0**. DW9 pass `{"url":"http://localhost:4544/"}`.
* This PR, run 2: **35 PASS, 0 FAIL, exit 0**.

Mutation: main's DW9 (waits for the sign-in card heading) on main's product → exit 1 TimeoutError; this PR's DW9 → exit 0
Duplicate check: searched BACKLOG.md, open PRs, qa/BUGS.md and main's tests for "Sign in to your firm" after a Sign out; AUD-4s and PF-31 already follow the front door (e4621b23b3); none open for PF-5t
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
