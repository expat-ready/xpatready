# Reviews: branch claude/laughing-newton-e7iho8 (PF-4bs part 4, R1.5, staff sign-in: set-password callback, new link, staging's first Owner)

| Round | Reviewed | Scope | Verdict | Findings |
|---|---|---|---|---|
| 1 | 0e293dc9a3f2b635aded69a214dd8839c83f1d3b | whole change (reviewer; screen-breaker on the same commit) | Changes (reviewer); Approve with 7 Minors (breaker) | I1 staging links fell back to localhost, I2 no test for the new-link door's Owner-only and permission refusals: both fixed in bebc457b5, each with a fail test and a mutation. Breaker m2, m3, m7 fixed in 47b47c01e with fail tests; m4 (a) the "no account" words fixed there without a check (N4), m4 (b) a disabled account read as "password already set" left for part 3b; m1, m5, m6 known, left for part 3b (PR body, "Review") |
| 2 | bebc457b5e8c58a8355f83b5d84532aed1c6f94c | diff 0e293dc9a..bebc457b5 | **Approve** | 0 Important; Nit N4 (`--resend`'s inactive-person half and `no_account` have no check), deferred to part 3b: a push would reopen review |
| 2a | 6fc33e1b6dd2c4abe6a63b1c26b945801b87370e | diff bebc457b5..6fc33e1b6 (records only: this file, the PR body file, review.md) | Changes | I1: the records called breaker m4 fixed with a test; only m4 (a) was fixed, without a check. Fixed in cbab64b42 |
| 2b | cbab64b42d3f3e72b28938915764884aee574094 | diff 6fc33e1b6..cbab64b42 (two records lines) | **Approve** | none |
| 3 | c2fbb675ddbfd11a3698293a95d0314bc9a78ad2 | diff cbab64b42..524d62977 (records) and the merge of origin/main (c2fbb675dd, 252 commits; none of this PR's 22 files changed by main) | **Approve** | 0 Important; Nit N5: the pr-body file's hand-over line was stale (no PR, old head), fixed in the records-only commit after this one. Round 3 needs the Lead's `Lead allows round 3:` line (REVIEW.md §6) |

Product code is unchanged after bebc457b5; the commit that adds this file and `claude-laughing-newton-e7iho8.pr-body.md` is records only.

## For the Founder desk (this cloud lane cannot open, comment on, ready or label a PR: `gh api .../pulls -X POST` was refused)
1. Open the PR from `claude/laughing-newton-e7iho8` to `main` as a draft, with the title `runtime: R1.5 — PF-4bs part 4: set-password callback, a new set-password link, and staging's first Owner (tools/first-owner.ts)` and the body `qa/reviews/claude-laughing-newton-e7iho8.pr-body.md`.
2. Post these PR comments, one comment each, in this order:
   * `Reviewer: Changes 0e293dc9a3f2b635aded69a214dd8839c83f1d3b`
   * `Reviewer: Approve bebc457b5e8c58a8355f83b5d84532aed1c6f94c`
   * `Reviewer: Changes 6fc33e1b6dd2c4abe6a63b1c26b945801b87370e`
   * `Reviewer: Approve cbab64b42d3f3e72b28938915764884aee574094`
   The branch head is one commit past cbab64b42: the one that adds the 2a and 2b rows and these lines to this file, records only. If the label guard needs the Approve line on the exact head, the Lead decides: a records-only round on the head, or `Lead allows round 3:` (REVIEW.md §6).
3. Questions 1 to 4 in the PR body are each "Question for the tech lead": post them as PR comments as well.
4. Then mark it ready and add the label `review: approved`, as `/next` step 5.4 says.
