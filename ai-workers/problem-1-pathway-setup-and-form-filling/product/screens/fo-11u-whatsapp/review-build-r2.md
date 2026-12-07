# FO-11u build review, round 2 (L-11u part 1: the contract)

Reviewer: the same reviewer role, diff only (REVIEW.md §6.2, P-277). Branch `claude/dreamy-wright-rouyv8`, head `237f787627007dfb994d2e7f7d1babb12ae659d6`. Read only `git diff 06e9216b52350e8808dbd50736da0c25265534d0..237f787627007dfb994d2e7f7d1babb12ae659d6` (4 files: `contract.ts`, `tests/check_fo11u_contract.ts`, the PR body, `review-build-r1.md`). Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration or CI.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** No new finding in the diff.

## What I ran
* `npx tsx tests/check_fo11u_contract.ts` (node v24.21.0): **20/20, exit 0**.
* The PR body's new mutation (`&& !!c.numberDisplay` removed from `buttonsOf`): 19/20, exit 1, on "BR-7 fail: … no number → no Record button". The mutation line is honest. Reverted.
* Extra mutant on the new BR-9 fail line (`readOnly` given `canRecord: true, canStop: true`): 19/20, the BR-9 fail line fails. The line proves something. Reverted; worktree clean.
* Journey score: N/A, as in round 1. Nothing visible changes and nothing imports `contract.ts`, so there is no journey to walk.

## Round-1 findings
| # | Round 1 | Answer in this head | Status |
|---|---|---|---|
| I1 | Connected has no "Check again" step, and the concept deviation (BR-3) is not named | `contract.ts:71-72` comment, plus a fourth difference in the PR body ("no 'Check again' step when Connected (BR-3; #5791 serves no check route; Disconnect… stays the section's own action under More)") | Fixed (root cause: the deviation is now stated where it lives and in the body) |
| I2 | BR-9 has no fail test | `tests/check_fo11u_contract.ts:67-69`: a read-only viewer sees the same opt-in line, with no Record and no Stop. Done when now 20/20 | Fixed; mutation-checked above |
| N1 | The no-number fail line proves nothing | `tests/check_fo11u_contract.ts:54` gives `noNumber` `canRecord: true`; the second mutation line is in the body | Fixed; mutation-checked above |
| N2 | `carriesCode` claims more than it checks | `contract.ts:106-107` docstring now says what it catches and what it does not | Fixed |
| N3 | Helper wording drifts from §5 and §4 | Not changed. The reason is in the PR body's Review section: the sections PR takes §5's words where it draws them | Answered with a reason; a Nit, so it does not block |
| Q1, Q2 | Templates list shape, request bodies and 409 codes not in the plan | The Plan's step 2 now lists them | Answered |

## Questions (left-out work, REVIEW.md §1)
None new. The sections PR (Plan step 2) still owns the templates shape, the request bodies, the 409 codes and §5's wording (N3).

Verdict: Approve 237f787627007dfb994d2e7f7d1babb12ae659d6
