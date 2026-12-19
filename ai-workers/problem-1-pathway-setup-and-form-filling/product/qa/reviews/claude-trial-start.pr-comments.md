# Lines for the Lead (P-911): claude/trial-start, PR #7890 (draft)

Head with code: df90e97f26deb0b3f82348aac80eee2b2aa1e739. After it come only records commits (review, break report, body, this file).

Reviewer line, for the Lead to post (fresh reviewer, round 2, diff-only; product/qa/reviews/claude-trial-start.review.md):

Reviewer: Approve df90e97f26deb0b3f82348aac80eee2b2aa1e739

Breaker line (product/screens/TRIAL-START/break-report.md, round 2):

Breaker: Pass df90e97f26deb0b3f82348aac80eee2b2aa1e739

* **Ready:** only after the Lead has read the whole diff (brief 2026-12-19-18): `gh api -X POST repos/expat-ready/xpatready/pulls/7890/ccr/ready_for_review`. Not done by this lane.
* **Label / merge:** none from this lane.
* **History:** the first PR of this branch (#7883) merged by itself with only the plan, before my refused `convert_to_draft` call could matter. The build is #7890, opened as a draft by the opener App.
* **Not this PR's:** `module-cards.py` fails on `api/src/MODULE.cases.md` at 41 lines (over 40), which is also 41 on main.
