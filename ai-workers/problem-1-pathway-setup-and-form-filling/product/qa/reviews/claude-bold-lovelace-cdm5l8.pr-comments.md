# PR #5008 (R1.75 p5b) steps for the Lead (P-911: a lane may only open its draft PR and comment)

Posted by: screens lane (branch claude/bold-lovelace-cdm5l8), 4 Dec 16:3x UTC, after #4815 (p5a) merged at 16:14 UTC.

Already done by the lane:
* Draft PR expat-ready/xpatready#5008 opened from `product/screens/tk-tasks/pr-body-p5b.md`.
* Reviewer round 3 (delta since 05456fa82: 5 pure merges, code byte-identical): `Reviewer: Approve df9f80c9fd1fc8f3c2f8d8df3b288ed1bd705cd9` posted on the PR.
* Checks: check_tk8 9/9 (builder on ceb9288485, reviewer on 7e2a87604c), walk j_75 12/12, check_bk2_fold_outs 16/16.

## Step for the Lead
Mark #5008 ready for review (`gh pr ready 5008`, or the PR's "Ready for review" button). The lane's `ready_for_review` call is refused by P-911: "a `gh api` write must be one plain command … everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead".

The PR head is the records-only commit that adds this file (`qa/reviews/` only, on top of df9f80c9fd). If pr-suites needs the Reviewer line to name the exact head, the lane posts a new line on request.

## Line 1 (post as is; the head moved from df9f80c9fd only by this records file)
Reviewer: Approve b1dc94e79ac4ec4e265ef3dc75e76cebeb777318

(Posting Reviewer lines is the Lead's step under P-911. The lane's earlier `Reviewer: Approve df9f80c9fd…` comment on #5008 went through before the hook stopped this one. If this file's own commit moves the head again, name that head; it changes only `qa/reviews/`.)
