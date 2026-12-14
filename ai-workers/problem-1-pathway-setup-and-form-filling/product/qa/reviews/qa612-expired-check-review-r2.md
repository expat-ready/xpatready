# QA612-EXPIRED-CHECK: review round 2 (diff only)

This round reads only `git diff 2b1c047ed1f0348181e94dc1391a3e3280eec45d 6f1e66257c5736dc0445dcbe44321b745dd463e7`
(REVIEW.md §6.2). That diff changes the code in two files, `compliance/identity/service.ts` and
`tests/check_qa612_expired_check.ts`. It also adds the PR body and my r1 review file, both records, so I skip them
(REVIEW.md §2).

**0 Important, 0 Nit, 0 Pre-existing**

## Round-1 findings
**I-1: fixed, at the root cause.** `countingChecks` (`service.ts:73-78`) now reads the person's expiries
(`findMany … select documentExpiry`) and counts them with the same `inDate` the list's `expired` uses. The Send's
warning and the panel now come from one copy of the rule. `check_qa612_expired_check.ts:106-121` adds two day-0 Sends,
each checked on both the answer and the audit line:
* a signer whose only check expires on the firm's today: no warning;
* a signer whose only check names no document, so has no expiry: no warning, and `expired: false`.

## What I ran (my own worktree at 6f1e66257c, since removed; not :4400, not COPY_PREFIX runtime)

| Run | Result |
|---|---|
| The commit as it is | 9 passed, 0 failed |
| `>=` changed to `>` in `inDate` | 5 FAILs, including the new expiry-day Send |
| `inDate` stops counting a missing expiry | 1 FAIL (the new no-expiry Send) |

The builder's figures match these. The builder's third mutation, "countingChecks ignores expiry", fails the expired
Send, which round 1 already showed.

## New in this diff
Nothing found. `findMany` replaces `count`: one query per Send, reading a single column of that person's checks, and it
is still filtered by firm (`firmScope`).

## Out of scope, carried to the PR's Questions (P-582)
Two points from round 1, as the builder answered: a page left open past the firm's midnight does not show "Expired"
until the list is loaded again; a retainer already sent is not re-warned when its signer's document expires later.

## Branch moved
The branch has moved on to `db8fa1ad42` since 6f1e66257c. This verdict covers 6f1e66257c only. A later push needs a
diff-only review of that push (REVIEW.md §6).

**Verdict: Approve** (no open Important).

Reviewer: Approve 6f1e66257c5736dc0445dcbe44321b745dd463e7
