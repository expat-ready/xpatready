Title: pipeline: OPENER-ROOT-BODY — the opener names the right path for a body file at the repo-root qa/reviews/

**OPENER-ROOT-BODY (tooling; pipeline paths, so the founder merges, P-950 (g)).** Live AI off, US$0.

## Explainer
What changed: a builder lane that writes its PR body file at the repo-root `qa/reviews/<branch>.pr-body.md` now gets one line in the opener's run log that names the right path. Before this change it got nothing, because the trigger did not fire for that path.
Why: on 8 Dec, three builder branches never got a PR for this reason: `claude/ecstatic-wright-ds3t1d` (PL-1), `claude/clever-einstein-yb93wb` (QA-flaky r1d) and `claude/determined-cannon-b34az1` (PL-15). `git log` on each branch shows the file was first added under the root `qa/reviews/`. The first two later moved it with a `records: … PR body to product/qa/reviews` commit.
What could break: nothing opens that did not open before. The new trigger path only starts main's opener, and the opener still judges every file of the branch.

## What and why
* `.github/workflows/qa-pr-trigger.yml`: the push filter also lists `qa/reviews/**`.
* `product/tools/qa-pr-opener.sh`, builder rule: when `product/qa/reviews/<branch>.pr-body.md` is not a regular file at the commit but `qa/reviews/<branch>.pr-body.md` exists, the run exits 0, opens no PR, posts nothing and prints one line: `qa-pr-opener: no PR — body file is at qa/reviews/<b>.pr-body.md; move it to ai-workers/…/product/qa/reviews/<b>.pr-body.md`. No other rule changed.
* Not built: opening the PR from the root path. The task allowed this option. Reasons against it: the root `qa/` is outside the product's record paths, so P-915 would class the branch as non-records anyway. Every rule and record (WAY-OF-WORKING step 5, `ready-opener.sh`, the review files) names the product path. A second accepted place would let the two drift apart.
* `product/tools/check-qa-pr-opener.sh`: four new cases. Pass: a body file only at the root gives no PR, nothing posted, and exactly the one line. Fail cases: with files at both paths, the product file opens the draft and the root file is not named; another branch's root file is not named and the usual skip appears. WORKFLOW: a push touching the root `qa/reviews/` runs the trigger, then the opener, which opens nothing and names the path.

## Done when; stop after 3 tries on any step
* `bash product/tools/check-qa-pr-opener.sh` → **83 passed, 0 failed, exit 0** (on 0dc4976dd).

Mutation: opener's root-path skip removed -> "body file only at the repo-root" and "WORKFLOW: a push touching the repo-root" fail, 81 passed 2 failed, exit 1; trigger's `qa/reviews/**` line removed -> the WORKFLOW case fails ("not triggered: paths"), 82 passed 1 failed, exit 1.

## Review
A fresh reviewer on 0dc4976dd found 0 Important, 2 Nits and 0 Pre-existing (`product/qa/reviews/claude-serene-ride-6ppsom.review.md`). The reviewer ran the suite: 83/0, exit 0. Every commit after 0dc4976dd is records only (this folder). The staged Approve line is in `claude-serene-ride-6ppsom.pr-comments.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouGFY6jj5Vx2wGRBWG
