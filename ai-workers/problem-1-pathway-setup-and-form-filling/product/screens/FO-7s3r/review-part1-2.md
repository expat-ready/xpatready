# FO-7s3r part 1 (runtime): review round 2 (diff only)

This round reviews commit `95db59de53bd4205d512544874042f34e0c41577` against round 1's commit `b50bb84688e3e1d3d6f3d9d3cff4e3edeedc3748` (`review-part1-1.md`).
REVIEW.md §6.2 limits round 2 to the diff: `git diff b50bb8468..95db59de5`. The code changes are in `api/src/client-money/trust/list.ts` and `tests/check_fo7s3r_trust_request_list.ts`. The rest of the diff is records, which REVIEW.md §2 skips.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

## Round 1 findings
* **Important 1: fixed** (in 7ac743156; the fix goes to the root cause).
  * Section 6 of the check records deposits through `POST …/trust/deposits`. It pays part of the 500.00 request, then exactly the amount on the 1,130.00 request, then the tax and the rest. It also adds a request saved without being sent.
  * Before and after the payments, it checks that each item's status in the list equals the status from `GET /requests/:id`.
  * It names Waiting, Part paid with tax included, Paid and Cancelled explicitly. The Paid and Waiting filters must return exactly the expected requests.
  * A Paid rule that ignores the tax would show the 1,130.00 request as Paid in the list but Part paid in the read, so section 6's "1,000.00 paid on 1,130.00 is not Paid" check fails. That matches the builder's mutation runs (2 checks fail for the tax mutation, 4 for the Paid/Part paid swap).
  * Remaining gap: the Part paid filter is only shown empty once all requests are Paid. The Paid filter proves that the same filter line works, so this is not a new finding.
* **Nit 2: fixed.** A party given twice returns 422 naming party. Answering trust No with nothing held makes the list 404, and answering Yes again makes it 200.
* **Nit 3: not done.** The builder's reason is that it needs a case at runtime in the check, and the reason will be in the PR body. A Nit does not block approval.

## The rest of the diff
* **list.ts:55-57 (breaker Minor 1).** The filter now uses the party's own column (`person_id` or `company_id`) instead of `coalesce(...)`. This gives the same rows, because the table's constraint `money_trust_request_party_check` (`num_nonnulls(person_id, company_id) = 1`) means exactly one of the two is set. `partyOf` returns `personId` null for a company, so the branch is right. The firm filter and C5 (`seen`) are unchanged.
* **list.ts:44 (breaker Minor 2).** The name of an unknown parameter is cut to 40 characters (39 characters plus "…"), counting characters rather than UTF-16 units. A new check line covers it with a 501-character name. It is still a 422 naming the parameter.
* **The check:** it gave **33 passed, 0 failed** at 95db59de5 (my run, on 127.0.0.1:54329).

Verdict: Approve 95db59de53bd4205d512544874042f34e0c41577
