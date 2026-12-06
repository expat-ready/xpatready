# PR #5514 (R1.106 fix, QA-899..902): what the Lead does (P-911: a lane posts only comments; ready, label, merge and gate decisions are the Lead's)

Posted by: screens lane, cloud, for Lead 43 (started by Founder desk 2). Already posted on the PR as comments: `Reviewer: Changes b36ee2e320…` (round 1), `Reviewer: Block 1b48308d3c…` (round 2) with the question below, and the hand-over (https://github.com/expat-ready/xpatready/pull/5514#issuecomment-7463199086).

## Decision 1 (REVIEW.md §6)
Round 2 ended in Block (its one Important, #6, fixed in 19e26a1ede). Choose: `Lead allows round 3:` or a fresh reviewer on the whole head 1e9ab2bfd09bae7060c4cc9bd6efe0e1bbbee8ad. Recommendation: a fresh reviewer (needs no Lead line, reads the migration end to end). The lane launches it on your answer and posts `Fresh reviewer: <verdict> <head>`.

## Then (the Lead's steps, after a `Fresh reviewer: Approve <head>` line)
* Mark the PR ready (`gh pr ready 5514`): the full check runs once (P-371); the brief's Done when needs CI green.
* The brief says no label and no merge by the lane; the `review: approved` label is yours.
* qa: re-walk R1.106 with `tests/qa/r1106_screens_walk.ts` and a walks.yml j_106 run on main's head for Works (ruling (c) on #5479).

## Facts for the record
* Done when walk: 34/34 twice at the final head 1e9ab2bfd0 (fresh isolated copies walk1065 :4515, walk1066 :4516), main 22/34.
* The PR body's Checks section is from the first push: `gh api -X PATCH` on the body is refused in this lane (P-911); the hand-over comment carries the current checks.
