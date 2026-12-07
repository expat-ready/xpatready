<!-- Lines for the Lead to post on the QA-904 PR, in order (the lane's REST writes are limited to comments, P-911). -->
Reviewer: Approve 7efd2d33e7ad8fc26abffd9f67b978fc6f16910b
<!-- Fresh reviewer (claude-runtime-qa904.review.md): 0 Important, 1 Nit (problem() in identity/keys.ts still lets extras overwrite reserved members; no other caller does today: a later row, asked in the body). It re-ran the mutation (73/74 red, restored). The commits after 7efd2d3 add only this file, the review and the PR body (no code or test). -->
