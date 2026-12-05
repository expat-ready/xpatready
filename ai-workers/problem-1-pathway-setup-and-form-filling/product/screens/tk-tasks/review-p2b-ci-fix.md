# PR #4470 (PF-29c, R1.75 part 2b): diff-only re-review of the CI part 6 fix

This round reads only `git diff 2e4e5ee1ec7cce991ab6d301a04b2acd36e109bd..922e53fb56773f251ef4a4b1a190fadd2f92d85d` (REVIEW.md §6, a push after Approve: Lead 12's "the approvals carry to a fix that touches only that, after a diff-only re-review"). The fix is a local commit and has not been pushed. My earlier whole-head review is `review-p2b-fresh.md` (Approve a49040a72).

**0 Important, 0 Nit, 0 Pre-existing**

## What the diff touches
There is one file, `api/src/platform/tasks/bulk.ts`, with 4 added lines:
* A new schema, `BulkKeys`: a strict partial object of every field any bulk action takes (`action`, `ids`, `assigneeStaffId`, `priority`, `due`).
* `run()` now calls `parse(BulkKeys, body)` before `parse(BulkBody, body)`.

Nothing else changes: no rule, no route and no test. This is a fix to the root cause. The discriminated union reads `action` before it checks for unknown fields, so a body holding only an unknown field was answered about `action`. Checking the field names first means an unknown field is named.

## Checks
* The field list in `BulkKeys` matches the five union members exactly, so no valid body is refused. The bulk checks in TK3-5, TK3-6 and TK3-10 still pass, per the builder's run (32/32).
* Error order is unchanged. More than 200 ids still answers 400 first. An unknown field next answers 422 naming it. A wrong action or a wrong value then answers 422 from `BulkBody`, as before.
* I called `TaskBulk.run` directly from a scratch script, with no database:
  * `{"pf28Unknown":"x"}` gives 422 `{pf28Unknown: "This field is not allowed here."}`. This is the probe CI expected.
  * The same unknown field next to a valid `complete` body also gives 422 naming `pf28Unknown`.
  * `{"action":"nope"}` and `null` give 422 on `action`, as before.
  * A string body gives 422 on `body`.
* I could not run the HTTP probe in `check_pf28_inputs.ts` myself: its part (b) needs an isolated copy answering on :4487 (18/19 here, and only that line failed). The builder reports it 51/51 through `run-suites.sh`. My direct call above shows the same answer the probe expects.

Reviewer: Approve 922e53fb56773f251ef4a4b1a190fadd2f92d85d

Verdict: Approve
