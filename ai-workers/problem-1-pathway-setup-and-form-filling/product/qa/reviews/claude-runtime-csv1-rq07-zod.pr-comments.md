# PR comments for expat-ready/xpatready#6667 (CSV1-RQ07-ZOD, branch claude/runtime-csv1-rq07-zod): the Lead acts on these

The lane hook refuses a lane posting gate lines or changing the PR (P-911), so these are left for the Lead.

**Round lines to post:**
1. `Reviewer: Approve 6ce97edafb3cdb4772d7677bb5553c830a61a3b7` (round 1: 0 Important, 1 Nit fixed in bc0ab2af00, 1 Pre-existing left to a later RQ-07 row; `claude-runtime-csv1-rq07-zod.review.md`).
2. `Reviewer: Approve bc0ab2af005bae5c4922762912efb38e85c54bda` (round 2, diff only: 0 findings). Staged in `claude-runtime-csv1-rq07-zod.approve` (P-964): it names the parent of the records-only commit that adds it.

No breaker: no money, schema, permissions or new screen.

**Ready for label:** the head adds only files under `product/qa/reviews/` on top of the approved bc0ab2af00 (`git diff bc0ab2af00..HEAD --stat`).

**Also left for the Lead:**
* This fixes main red (check_csv1_inputs.ts, `parts (9)` on every PR): please put it first in the queue.
* `ready` (the full check runs once), then the `review: approved` label, if the ready opener has not done it.
