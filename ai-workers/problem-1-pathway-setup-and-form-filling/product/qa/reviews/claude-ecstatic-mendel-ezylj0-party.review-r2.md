# Review round 2: CS-W4 part party (R1.3 Walls between firms; QA-925)

This round reads only `git diff 7bb8036422..24bc37181221e6aefc476200a85d0f44df61a9e5`. Round 1 is `claude-ecstatic-mendel-ezylj0-party.review.md` (Changes on 7bb8036422).

**0 Important, 0 Nit, 0 Pre-existing.** Every round-1 finding is fixed, and the diff raises nothing new.

## Round-1 findings
1. **Important 1, fixed at the root cause** (it is the same cause as the breaker's M1). `api/src/demo.ts:577-585` now deletes the demo workspace's people with no firm in a transaction of their own, on the existing named bypass use `asBypass("platform.demo.reset")`, with `touchPlatform(tx, { step: "demo.reset.no-firm-people", key: workspaceId })`. The old in-transaction line is gone.
   * **The bypass is allowed here.** The use's routes are `^POST /api/demo/` and `outside: true` (`platform/firm-scope.ts:152`). The demo routes declare no platform access, so `PlatformGuard` (`platform/identity/guard.ts:99-100`) never sets `req.platform`. The request therefore carries no firm, and `touchPlatform`'s refusal for a firm-scoped request (`firm-scope.ts:364`) cannot fire.
   * **The audit line is written.** The use is a per-firm use, but the `step` argument makes `touchPlatform` write the firm-less line (`firm-scope.ts:362`). The new DW7 line asserts exactly one more `platform.bypass` line with that step.
   * **The delete is narrow.** Every caller of `wipe` checks `isDemoWorkspace()` first (`reset`, `resetToSix`, and the story load). The filter is `{ workspaceId, firmId: null }`, and DW7's next line shows the fixture firm's person in the same workspace is still there.
   * **The cascade reaches only rows with no firm.** The composite keys `(party_id, firm_id)` mean a party with no firm has no child of a firm.
   * **The order is right.** The delete runs after `wipeCaseSide`, so the Sample cases' participants that point at such a person are already gone; a case of any other firm makes the reset refuse with 409 before this step. It also runs before the big transaction. If that later transaction fails, the people with no firm stay deleted, which a reset deletes anyway.
2. **Important 2, fixed.** The PR body now:
   * names both exceptions and the reason for them;
   * fills the placeholders;
   * gives the mutations (ENABLE removed: QA-925's check 2/4; old `demo.ts`: DW7 fails with 500);
   * asks the Lead two questions: the two-firm exception, and the bypass step against a definer function.

   Its Explainer is now accurate.
3. **Nit 3, fixed.** `check_csw4_walls.ts:306` divides by the census's count of `cases of 2 firms: left` for that person. If the census misses the person, that is a division by zero, `two` is not empty, and the line fails.
4. **Nit 4, fixed.** The header of `migration.sql:14-25` now matches the guard.

## What I ran
I used my own isolated copy `rvp2` on port 4441 (`PLATFORM_IDENTITY=local`, live AI off); it is now stopped. `check_csw3_firm_scope` passed 165/165, including the new line "CS-W4 part party DW7 pass and fail" and the DW7 line showing the fixture firm's person is kept.

## Journey score (reviewer role)
No screen changed. In round 1, j_3 passed 34/34 and DW7 passed (the demo reset's journey), and this round DW7 passes with a person with no firm. The score is **10/10**: "correct data" is back to 1 now that the reset leaves no orphans.

Verdict: Approve 24bc37181221e6aefc476200a85d0f44df61a9e5
Reviewer: Approve 24bc37181221e6aefc476200a85d0f44df61a9e5
