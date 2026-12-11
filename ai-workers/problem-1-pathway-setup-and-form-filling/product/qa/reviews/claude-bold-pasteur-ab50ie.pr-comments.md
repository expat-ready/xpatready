<!-- FRONT-DOOR-SCOPE (branch claude/bold-pasteur-ab50ie, PR #6459): lines for the Lead or the Founder desk to post, each as its own PR comment, in this order. A lane's gate lines are refused by hook P-911, so they are staged here. -->

1. Review (P-303, fresh Opus reviewer):
   * Round 1 approved 5abd7b45.
   * Round 2 (diff-only, 5abd7b45..5b6300a7) approved.
   * Round 3 (diff-only, e48a24af..e24bd23d446f570a5f6489d27f626f2f37db34a7; Copilot's self-test finding and the round-2 minors) approved. Its one Minor is in item 2.
   * The Lead read e24bd23d (comment 13:31Z).
   * Every commit after e24bd23d is records only (this file). Check that `git diff e24bd23d446f570a5f6489d27f626f2f37db34a7..<PR head> --stat` shows only this file, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. For the follow-up pipeline PR that deletes `STILL_TO_COME["front-door"]` after #5855 lands (round 3 Minor): the self-test's allowed case reads that real entry. Deleting the entry makes that case fail ("gives False for the listed folder…"). That PR must keep the case with a test-only key, or drop the mechanism with its self-test.

3. For the founder: merge #6459 once `ci` and `pr-suites` are green. It holds gate files, so Claude Approvals never passes it (P-1002 (2)). Then #5855 merges main and re-runs CI (said on #5855).
