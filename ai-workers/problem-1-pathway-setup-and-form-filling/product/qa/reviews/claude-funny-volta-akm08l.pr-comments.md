<!-- QA-1059 (branch claude/funny-volta-akm08l, PR #6877): lines and steps for the Lead (P-911). A lane may only post plain comments, so ready and the label are staged here. -->

1. Review: round 1 on 6081b24f4f, Changes (3 Important, 1 Nit), all fixed in e38b7d6385. Round 2 on the diff 6081b24f4f..e38b7d6385: Approve, 0 findings; reconfirmed on 9014c072b6, which adds only the review record. Review: `product/screens/QA-1059/review.md`. No breaker: tests only (no screen, money, permission or schema change).
   The last code commit is e38b7d6385; every commit after it is records only (`product/screens/QA-1059/review.md`, this file). Check that `git diff e38b7d638500ee53dc9c2008ae7f86e224f17b03..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Then: mark #6877 ready (the full check runs once), and add the label `review: approved`.

3. The lane tried both itself on 13 Dec ~16:4x UTC. The hook refused them: "Rule P-911 (lane REST): `repos/expat-ready/xpatready/pulls/6877/ccr/ready_for_review` is not one of the two allowed paths" and the same for `issues/6877/labels`. This cloud session has no built-in browser.

4. After the merge: the first staging-walk run on main prints the QA-1059 lines; the lane posts its run id on #6877 (subscribed; check-in set).
