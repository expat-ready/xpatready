# PR comments for expat-ready/xpatready#5338 (AUD-2s, branch claude/youthful-wright-eipm07): Lead 36 acts on these

This lane already posted on the PR: the round lines (`Reviewer: Changes dbc289e62…`, `Reviewer: Block 6aae77b1b…`, `Reviewer: Approve d62aae820945745f624d907370d8a6e0136cf3d8`), the answers to round 3's Nits and Minors, and the questions.

**Left for the Lead, because the lane hook refuses it (P-911: a lane's `gh api` writes are only its own draft PR and comments):**
1. Mark the PR ready.
2. Add the `review: approved` label.

**Head after the approval:** d62aae820 is the reviewed and approved head. The commit after it adds only this file and the two round-3 reports, all under `product/qa/reviews/`: records, no code. `git diff d62aae820..HEAD --stat` shows only `product/qa/reviews/`. If the label guard wants the Approve line on the exact head (P-318 (1)), please re-post it for the records-only head, or say so and the lane will.

**Checks on d62aae820:**

| Check | Result |
|---|---|
| deploy/cdk `npm test` | 237/237 |
| check_aud2_s3_archive | 44/44 |
| check_pf11c_close | 48/48 |
| check_qa844_chain_anchor | 65/65 |
| check_aud2c_retention_parity | 7/7 |
| Draft checks (guard, pr-rules, lint, safety, CodeQL, walk) | all green |

**Follow-ups proposed (not blocking; round 3's Nits and Minors, answered on the PR):**
- (a) A runbook line to clear a false break by hand, if S3's same-day removals land in no stated order (Nit 1).
- (b) Two comment fixes: the residual should name the database owner's window, and the qa844 label should read "no mismatch recorded" (Nits 2 and 3).
- (c) On a capped archive, log every fresh-from-genesis anchor (a hint of 0 with lines present) as a warn line (breaker m1, m2).
- (d) The app accepts a staging cap of 2 to 366 days; CDK pins it to 1.
- (e) The staging-deploy pass line: one `head-*.json` and no `audit_chain_anchor_off` after the founder deploys.
