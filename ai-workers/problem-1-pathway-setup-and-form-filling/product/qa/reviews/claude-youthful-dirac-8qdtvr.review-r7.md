# Review r7: PR #5530 (R1.5 PF-4br part 2), diff only (P-277, P-293)

Head reviewed: 27ada038e33377116bf46bee73490d5ed98fccb7. Scope: `git diff b188965..27ada03` only. That push follows the r6
Approve, so per REVIEW.md §6 it gets a diff-only review of the push. The diff has three parts: `deploy/cdk/test/service.test.ts`
(2 cases, plus the test's title), `pr-body.md` (3 lines) and the committed `review-r6.md`, which is identical to the r6 file
and ends `Verdict: Approve b188965…`. No product code changed.

**0 Important, 0 Nit, 0 Pre-existing**

## What was checked
* **r6 Nit 1 (test proves less than the code) is fixed.** The Passkey fail test now has two unit-only cases.
  * `STAFF_REFRESH_MINUTES` in `"hours"`: the value stays 40320 and the unit becomes hours, so the expected message
    `lasts 40320 "hours"` is right.
  * `STAFF_REFRESH_DAYS` in `"days"`: the expected message `lasts 28 "days"` is right.
  * Both cases spread the existing `TokenValidityUnits`, so they change only the refresh unit.
* **Mutation** on a scratch copy of the code (not the worktree). With the unit half of `service-checks.ts:351` dropped,
  1 test fails: the Passkey fail test, "…or the wrong unit is caught". At r6 the same mutation had 0 failures. This matches
  the PR body's new Mutation line.
* **Suite.** `npm test` in `deploy/cdk` passes 254/254 at 27ada03. The `node_modules` symlinks are removed.
* **PR body.** The Evidence line now lists "the wrong unit (hours, days)", and there is a Mutation line and a Round 6
  line. All three match the code and the runs.

## Earlier rounds
r6 Nit 1: fixed in 27ada03. There are no open Important findings.

Verdict: Approve 27ada038e33377116bf46bee73490d5ed98fccb7
