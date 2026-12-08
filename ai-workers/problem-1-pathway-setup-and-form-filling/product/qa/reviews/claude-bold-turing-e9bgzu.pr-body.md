tools: ready-opener — a person's approved draft gets a warning, not a refused App call; the refusal names both causes

**READY-OPENER-AUTHOR (Lead 63, 8 Dec; started by Founder desk 7).** Gate file (`product/tools/`): this PR stays a draft and the founder merges it (P-188). No app code. Live AI off, US$0.

## Explainer
What changed: `ready-opener.sh` now reads the PR's author (`.user.login`, `.user.type`) along with the fields it already reads from the PR. After every judging rule (1-5, including the head re-read just before the call) has passed, a draft whose author is not a Bot does not get the mark-ready call. Instead it gets one line: `::warning title=ready-opener::#N is authored by <login>, not the qa PR opener App; GitHub lets the App mark only its own drafts ready. Approve is on the head (<head>): the desk marks it Ready in the browser.` The run then exits 0. If GitHub still refuses the call, the error no longer blames only the key. It names both possible causes: the author is not the App, or the App's permission or key.
Why: the desk found this on 8 Dec (~10:2x IST). ready-opener.yml has 573 successful runs. All 3 of the 8 Dec failures (#5895, #5894, #5884) were drafts the founder's account authored, while drafts the App authored (#5900, #5902, #5892) went through. GitHub refuses `markPullRequestReadyForReview` with the App token on a draft the App did not author, and the old message sent people looking for a key fault that was not there. No key reset is needed.
What could break: (1) a person's approved draft is no longer turned red. It stays a draft with a yellow warning, and the desk marks it Ready by hand, as it does today. (2) Any Bot author still gets the call (reviewer nit 2). Another bot's draft on a `claude/**` branch would still go red, now with the two-cause message.

## What and why
* `product/tools/ready-opener.sh`: the author fields are added to the tab-separated read (both default to `-`). The author rule sits after the rule-5 re-read and before the mutation. The refused-call `::error` names both causes, and it still names `QA_PR_APP_PRIVATE_KEY` / `QA_PR_APP_ID`. One header line states the author rule.
* `product/tools/check-ready-opener.sh`: the fixture PR now has a `user`, which defaults to `qa-pr-opener[bot]` / `Bot`, so every existing case runs the same path as before. There are 3 new cases: (a) a person's approved draft: no mutation, one warning naming the author, rc 0; (a2) a person's draft not approved on the head: no warning, the usual reason; (b) a Bot's approved draft: marked ready as before. The refused-App case also checks that the author cause is named.

## Checks and results (on 6006490514b1efb79ab9e13cc9434301fdab5bb3)
* `bash product/tools/check-ready-opener.sh`: **exit 0, 57 passed, 0 failed** (before: 54). The reviewer ran it on its own extracted copy and got 57/57 with rc 0.
* Mutation: with the author rule disabled (`if false; then`), "a person's approved draft -> no mark-ready call, one warning …" fails (56 passed, 1 failed).
* `bash -n ready-opener.sh` passes.
* The guard suite ran only in this copy (no other copy was touched).

Reviewer: round 1 on 6006490514, the Opus reviewer **Approve 6006490514b1efb79ab9e13cc9434301fdab5bb3**: 0 Important, 3 Nits. Nit 1 (header line 184 chars long): kept, because the brief asked for one line. Nit 2 (any Bot counts as the App): kept on purpose. Comparing against the App's own login would hard-code a name that the workflow does not pass, and other bots do not open drafts on `claude/**`. Nit 3 (the test pins the warning text): intended. No breaker (per brief). Every later commit is records only (this file), and each one gets a diff-only re-review.

Cost: US$0.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoww5CV3opbzB26BPfq
