# PR #7540 (SALES-ROLE, R1.1): lines for the Lead to post (P-911)

Comment 1 (review round 1, the worse of reviewer Changes and breaker 2 Major):

Reviewer: Changes 3566e2f80a2a7349ff03651dd3056676f7e8ab42

Comment 2 (review round 2, diff since 3566e2f80a: reviewer Approve; breaker 0 Major, 1 Minor):

Reviewer: Approve c30d5b2c188f7710bcbc0eecf7eed98358c68851

Hold before ready: `npm run typecheck` fails on `tests/check_sales_role.ts(79)` (TS2339 `token` not on `Body`); the `types` job was skipped on the draft, so it would go red at ready. The fix is one line (add `token?: string` to `Body`, line 37), plus Nit 8 if you want it (refusal words picked on `!agent/case:show`). That push is round 3: it needs your `Lead allows round 3:` line.

Comment 3 (review round 3, fresh reviewer, diff since c30d5b2c18; after "Lead allows round 3: since c30d5b2c188f7710bcbc0eecf7eed98358c68851"): Approve, 0 findings; typecheck PASS.

Reviewer: Approve 7277f25a85f099338bd7b6cf9ce0808fe629ff1c

Then: "Lead read the diff: <head>" (P-823), ready, label. Commits after 7277f25a85 are records only (this file, review.md, the PR body).
