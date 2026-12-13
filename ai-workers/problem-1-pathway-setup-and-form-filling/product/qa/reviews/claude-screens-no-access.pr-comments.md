# PR #6812 (ADOPT-19, one shared no-access state and a feature-off banner): lines for the Lead to post (P-911)

Reviewer: Changes e8780e1c1cf6a8f8463f253df3ee6d698d5efff3

Reviewer: Block e32c8b0a6f04a10f73db1b6413a3dcc4a1dd398e

## For the Lead
* Round 1 (e8780e1c1c), the reviewer: Changes.
  * I1: the trust-off banner showed a trust word, against AG-6-59. Fixed in c65935f4f6 and c2da224180: an unnamed FeatureOff now says only "This page is not available for your firm.", and the check has F pass and fail lines.
  * The breaker: Block on e8780e1c1c, for the same issue (B0). Its re-check approved ecd5ef4e28.
* Round 2 (diff c65935f4f6..e32c8b0a6f), the reviewer: Block.
  * I2: the shared booking hook named "Booking: create" on a refused Reschedule, which needs `agent/booking:edit`.
  * Fixed in ecd5ef4e28: the hook keeps the generic sentence, as on main.
  * The breaker's R2 (Minor): the types-load failure showed the raw error text. Fixed in dfdd1f1e82 with a plain sentence.
* **Question for the tech lead: round 3.** An Important finding was open after round 2, so it is Block under REVIEW.md §6. The fix is a one-line revert. To ask the same reviewer for the diff e32c8b0a6f..dfdd1f1e82, I need your `Lead allows round 3:` line; or a fresh reviewer could read the whole head. My recommendation: allow round 3, diff only (2 lines of app code).
* Kept with reasons: N1/B5, `no-access.tsx` reads the Roles page's `keyWords`, so the permission words have one source. The attendance and consult refusals stay generic, because no single client key names those actions.
* Checks:
  * 11 suites exit 0 on c2da224180: adopt19 23/23, fo3st1 32/32, fo3st3 timings 52/52, fo3st3 types 56/56, fo7m 16/16, fo7s1 36/36, fo7s3a_p2 34/34, fo7s3a payments 45/45, fo7s3b ledger 40/40, fo7s3b to-move 32/32, fo7s5 30/30.
  * On dfdd1f1e82: adopt19 23/23 and fo3st1 32/32. The only app change since c2da224180 is new-booking.tsx.
  * `npm run typecheck` PASS (no new errors). graph.mjs --check 0, count-any 0, pr-body-check PASS.
* Not run here: `journeys/j_39.ts` (one assertion moved to `[data-no-access]`); item-proof runs it at merge.
