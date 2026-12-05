# Review: FO-7t-cx (a trust request that has taken money is never cancelled), PR #4537

Fresh reviewer, round 1, head `5265301f2dcca1d2e30dbe6c1cfa8a74f97543cf` (branch `claude/runtime-fo7t-cx`), `git diff origin/main...HEAD`: 3 files.
R1.58 (Release 1 capability 58: trust money in). Risky under REVIEW.md §5: money.
Spec: BACKLOG.md row FO-7t-cx on `lead/2026-12-01`.

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked and ran
* `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_fo7t_trust.ts`: **64 passed, 0 failed**, exit 0.
* I printed the 20 race results from a scratch copy of the check (paths changed, nothing else). Over 3 runs, both orders showed up: 20/20, 16/20 and 20/20 were `201/409/false:1` (the deposit won and the cancel was refused), and 0, 4 and 0 were `409/200/true:0` (the cancel won and the deposit was refused). None were `both`. So on the new code the race check does reach the path where the deposit comes first. That is the path the old code got wrong.
* `check_fo7s3a_p3_trust_requests_browser.ts` on an isolated copy (port 4754, never :4400): **33/33 passed**. That includes "Q3 fail (break M2): CAD 200.00 paid on it while the Cancel dialog was open: not cancelled, said in words". The copy was stopped and removed afterwards.

## The questions asked
1. **Lock order and deadlock.** Cancel now takes `money_trust_lock(firm, party, currency)` first, then locks the request row (`service.ts:154`, then `:157`). Deposits follow the same order: `recordDeposit` takes the same lock at `service.ts:246`, then inserts the payment. The payment trigger `money_payment_write` locks the request row with `UPDATE money_trust_request … SET updated_at` (migration `20261115042334_fo7a…/migration.sql:1013`).
   * The keys are always the same. The database makes a payment use its request's currency (`:1018`). A deposit for a different party is refused (422) after it takes its own, different lock, so it never waits on this request.
   * Apply and refund take party locks (two locks in sorted order for a pick), then the invoice row (`money-out.ts:88-91`, `:134`). They never lock a request row.
   * So there is no lock cycle with a deposit, an apply or a refund.
2. **Can the party or currency change between the unlocked read and the lock?** Only in cases where it would not matter.
   * A sent request's party, case and currency never change (`money_trust_request_write`, `20261118200000_fo7ts…/migration.sql:192-194`). A cancelled request never changes at all (`:176`).
   * Merging people leaves `money_trust_request.person_id`/`company_id` alone (`front-office/duplicates/merge/columns.ts:54-55`).
   * Only a sent request can take a payment (`fo7a…/migration.sql:1015`). An unsent request has no payment to race.
3. **404 before anything that shows the request (C5, who may see which case or client).**
   * Firm B's id matches no row because the query filters by firm, so no lock is taken and the answer is 404.
   * Within the firm, a request the caller cannot see still answers 404 with the same body as a missing one, and before the cancelled and paid checks (`service.ts:158`). The existing C5 lines in `check_fo7t_trust.ts:358-360` still pass.
   * The lock is taken before the visibility check. All it can reveal is a short wait on a lock, which is the same thing a deposit already allows (lock at `:246`, C5 checks at `:256-265`). The module card's "404 before any lock" rule names invoice routes, not trust requests. No finding.
4. **A payment later reversed or refunded.** The row says "any payment names the request, in any amount". The code counts every `money_payment` with this `trust_request_id` (`service.ts:161-162`). Payments are never deleted, and a refund is a separate row. The amount shown is the total paid in, which is what "has been paid" means. This matches the row.
5. **The message.** The row says: "CAD X has been paid on DR-…, so it is not cancelled. Nothing was changed." The code (`service.ts:163`) builds `` `${currency} ${MONEY(sum)} has been paid on ${number}, so it is not cancelled. Nothing was changed.` ``. It matches, and the test checks the exact text (`check_fo7t_trust.ts:404`). The `"this request"` fallback never shows, because a paid request is always sent and so always has a number.
6. **Do the tests prove it?** Each test line in the row, mapped to a check:
   * Paid request → 409 `PAID`, in words, `cancelled_at` empty, no audit line: new, `check_fo7t_trust.ts:399-405`.
   * Nothing paid → 200, one audit line: existing, `:184-186`, `:361-366`.
   * 20 races: new, `:407-415`.
   * A cancelled request takes no deposit: existing, `:297-299`.
   * Firm B → 404: existing, `:316-321`.
   * The browser check: run above.

   On the new code the deposit usually wins (see the race counts above). So if the paid check were removed, the cancel would also succeed and the race check would fail, as the builder reports. The race check therefore proves the paid check under concurrency.

   No test proves the party lock itself is needed. Because the payment trigger locks the request row, READ COMMITTED's `FOR UPDATE` plus the paid check would give the same result without the lock. That is not a bug: the row asks for the lock, and it keeps FO-7lk's single lock order (FO-7lk: every trust write takes the party lock first).

## Findings
1. **Nit**: `service.ts:163`, stale read used for display. The message's currency comes from `lk`, the unlocked read before the lock (`lk!.currency`). It is correct today, because a sent request's currency never changes. Fix: add `currency::text as currency` to the locked select at `:155-157` and use `r.currency`, which also removes the `!`.
2. **Nit**: `check_fo7t_trust.ts:414`, loose assertion. The race check accepts any 409. On the `201/409` branch, also assert `c.body.code === "PAID"`, so the deposit-first path is tied to the new refusal and not to some other 409 (for example `MONEY_RULE`).

## Questions (left-out work, P-582)
* None. The row's screen needs no change (`trust/requests/detail.tsx` already shows the API's words, and the browser check confirms it). No schema change.

## Journey test
Not run. The PR changes only the API and no screen. The route is reached through the existing request page, and the browser check above walks that page (Q3, 33/33). No journey score for this PR.

Verdict: Approve 5265301f2dcca1d2e30dbe6c1cfa8a74f97543cf
