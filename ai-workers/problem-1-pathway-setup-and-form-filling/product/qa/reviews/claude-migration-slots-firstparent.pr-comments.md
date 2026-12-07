<!-- MIGRATION-SLOTS (branch claude/migration-slots-firstparent, PR #5568): lines for the Lead to post, each as its own PR comment, in this order. -->

0. First, PR #5568's title: the opener took it from the branch's first records commit. Set it to the body file's first line, `tooling: MIGRATION-SLOTS — migration-slots.py check no longer reads main's own migration as added when a merge commit brings it in`, so the PR is routed as tooling, not records.

1. Review round 1 on 632fd240899377ad014261f446542fc356ec418c, the only code commit: the reviewer approved with 0 Important, 2 Nit, 1 Pre-existing (qa/reviews/claude-migration-slots-firstparent.review.md). The reviewer checked the done-when line: test-spd-2.sh at 632fd240 gives 106 passed, 0 failed; main's old script gives 104 passed, 2 failed, the two new cases; the real range of run 47705587754 is refused by the old script (exit 1) and passes with the new one (exit 0). Deleting, renaming or editing main's migration is still refused (old and new script give the same verdict). Answers to the findings, with no code change, so the approved commit stays the head's code:
   * Nit 1: the comments name the cause as "another commit"; the reviewer found it is criss-cross history (two merge bases, 2647957 and be19e28; git picked the one without the folder). The filter fixes both. Kept as is to keep the Approve; the wording goes into the follow-up row below.
   * Nit 2: with criss-cross history, an edit is reported with status letter A. The refusal itself is correct; same follow-up.
   * Pre-existing: with two merge bases, a head that deletes main's migration M can pass when git picks the base without M (reproduced with the old script and the new one). Not caused by this PR. Recommendation: a follow-up tooling row, MIGRATION-SLOTS-2, which builds the change list from base against the test merge (HEAD in CI) instead of the three-dot diff, and fixes the comment wording.
   Every commit after 632fd240 is records only (product/qa/reviews/claude-migration-slots-firstparent.*). Check that `git diff 632fd240899377ad014261f446542fc356ec418c..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Question for the tech lead: add the MIGRATION-SLOTS-2 row above (recommended), or accept the pre-existing risk in writing.

Results on 632fd240: test-spd-2.sh 106/106; the real-range replay exit 1 before and exit 0 after. Route: tooling (product/tools/ only). Then: ready, label `review: approved`.
