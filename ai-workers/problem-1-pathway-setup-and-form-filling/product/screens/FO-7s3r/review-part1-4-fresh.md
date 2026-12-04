# FO-7s3r part 1 (runtime): fresh reviewer, diff of the fix for the earlier fresh review

This review covers PR #4804 (branch `claude/lucid-hypatia-eqw1fx`), `git diff 94b3d266b..62d2005bd`. The diff changes one file, `prototype/studio/tests/check_fo7s3r_trust_request_list.ts`. It adds 12 lines and removes 2. The review follows REVIEW.md §6: only this diff is in scope.

**0 Important, 0 Nit, 0 Pre-existing**

## Earlier findings
* **Important 1: fixed, at the root cause** (bug class: the test proved nothing). Check lines 158-164 do three things:
  * They read the Case Officer's role keys from `platform_role_permission`. The line asserts that, of the two keys, only `agent/invoice:show` is present, so the check would notice if the seed ever gave this role `agent/payment:record`.
  * They sign in as user-O, a Case Officer.
  * They require a 200 with an `items` array.
  * Mutation run: I changed `api/src/client-money/trust/routes.ts:39` to `@PermissionKeys("agent/payment:record")`. The new line failed (`{"coKeys":"agent/invoice:show","status":403}`) and the result was 34 passed, 1 failed. I then restored the file with `git checkout`.
  * The existing 403 line (Case Officer with `agent/invoice:show` removed) still runs after the new line, on a fresh sign-in (`tO`). Together, the two lines pin the key to `agent/invoice:show` from both sides.
* **Nit 2: fixed** (bug class: two lists that can drift). Check lines 52-53 import both `REQUEST_STATUSES` lists. Lines 145-146 compare them as JSON, so a change to the words or to the order fails.
  * Mutation runs: I swapped "Paid" and "Cancelled" in `api/src/client-money/trust/list.ts:20`. I also changed "Part paid" to "Partly paid" in `web/src/modules/client-money/trust/requests/contract.ts:26`. Each run gave 34 passed, 1 failed, with the new line as the only failure. I restored both files.
  * The two declarations are still separate in the source. Making them one import is not required: the check now holds them equal, which is what the finding asked for.

## The rest of the diff
* The import changes (lines 52-53) only add named imports. `TrustRequestList` and `RequestList` are still used as before.
* The added sign-in (`tO1`) does not change the state that later lines rely on. Section 3's key removal and the Owner line are unchanged.
* At `62d2005bd` the check gave **35 passed, 0 failed** (my run, Postgres on 127.0.0.1:54329). That is the earlier 33 plus the 2 new lines.
* `git status` is clean after the mutation runs.

## Questions (left-out work, P-582)
None. This diff only answers the review.

Fresh reviewer: Approve 62d2005bd74ba2b2f2eb0d7ec2459174828b53f8
