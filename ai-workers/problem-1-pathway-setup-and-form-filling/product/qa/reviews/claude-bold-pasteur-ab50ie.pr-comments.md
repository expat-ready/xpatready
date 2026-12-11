<!-- FRONT-DOOR-SCOPE (branch claude/bold-pasteur-ab50ie, PR #6459): lines for the Lead or the Founder desk to post, each as its own PR comment, in this order. A lane's gate lines are refused by hook P-911, so they are staged here. -->

1. Review (P-303, fresh Opus reviewer).
   * Round 1 approved 5abd7b4537b9eacd44e1779296731294ab1b1a96.
   * Round 2 was diff-only, 5abd7b45..5b6300a7ac6cb4ca074cc911588f8ca6c7913a4b. It approved with two Minors, which are left for the follow-up pipeline PR that deletes STILL_TO_COME (see the PR comment).
   * Every commit after 5b6300a7 is records only (this file). Check that `git diff 5b6300a7ac6cb4ca074cc911588f8ca6c7913a4b..<PR head> --stat` shows only this file, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. For the founder: mark #6459 Ready (a lane may not, P-911). `ci` and `pr-suites` skip every job while it is a draft. Then merge it once ci is green (gate files: Claude Approvals never passes them; P-1002 (2)). After that, #5855 merges main and re-runs CI (said on #5855).
