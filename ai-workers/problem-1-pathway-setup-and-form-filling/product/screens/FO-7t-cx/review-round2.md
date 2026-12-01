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

---

# Round 2 (diff only)

Reviewed `git diff 5265301f2..3d08b092a`, head `3d08b092a055609f2a7a972e2be895805f631ca1`. Only what that diff touches is raised here (REVIEW.md §6).

**0 Important, 1 Nit, 0 Pre-existing**

## Round 1 owned up to
The breaker's F1 (`break-report.md` d3) was a real Major, and round 1 missed it. In round 1, question 4, I wrote that counting reversed payments "matches the row". That was wrong. A reversal never deletes the payment. It adds a CORRECTION entry (`reverse.ts:118`), so a bounced cheque, a deposit recorded by mistake, or a deposit on the wrong client blocked the cancel for good, for money the firm does not hold. The bug class is "gross amount used where net was meant". The Approve given in round 1 was given on a commit with that bug.

## What I ran
* `check_fo7t_trust.ts` on the code taken from `3d08b092a` with `git archive` into the scratchpad (same database on :54329): **66 passed, 0 failed**. All 4 FO-7t-cx lines pass: paid gives 409, the 20 races, a deposit reversed in full gives 200 Cancelled, and 700 kept plus 300 reversed gives 409 "CAD 7.00".
* The two F1 checks fail on `5265301f2` by construction: the old query counted every `money_payment`, so a reversed deposit gave 409 and not 200. This fixes the root cause, not just the symptom: the rule now reads the ledger's net, not the payment row.

## Earlier findings
* **Round 1 Nit 1** (stale read used for display): fixed. `currency` now comes from the locked select, and the message uses `r.currency` (`service.ts:168`). The `!` is gone.
* **Round 1 Nit 2** (loose assertion): fixed. The race check requires `201/409:PAID/false:1` or `409/200/true:0` (`check_fo7t_trust.ts:412-415`).
* **Breaker F1**: fixed for every correction kind the app can write today. See the check below.

## The coordinator's two questions
1. **Does the net query match how `reverse.ts` reads "left" (`reverse.ts:71-72`)? Yes, for every row.**
   * `reverse.ts:71` reads the payment's `amount` plus the sum of every `money_trust_entry` whose `corrects_entry_id` is the payment's DEPOSIT entry. It applies no `correction_kind` filter.
   * `service.ts:164-167` adds the same sum. It joins `d.payment_id = p.id` with no `kind = 'DEPOSIT'` filter, which is safe: the database lets only a DEPOSIT entry carry a `payment_id` (`money_trust_entry_deposit_payment`, fo7a migration `:635`), and only one per payment (unique index `:367`).
   * A correction of a deposit is always negative, and all of them together are never more than the deposit (fo7a migration `:1178-1180`). So the net is never below 0, and `net > 0` is the right test for "some of it is kept".
   * A reversal takes the same party lock (`reverse.ts:111`) that the cancel now holds, so the net is read after any reversal that races the cancel.
   * The amount in the 409 is the total of the kept nets, which is what the money left means.
2. **A partial correction that is not a reversal.**
   * Through the API today, a correction is never partial: `reverse.ts` reverses everything left in one go and refuses a second reversal (`ALREADY_REVERSED`, `:73-74`).
   * The only correction kind that is not a reversal is **WRONG_ACCOUNT**: money received into trust that belonged in operating (`client-money.prisma:150-160`). That money arrived, cleared, and is moved to operating (fo7mv migration `:204-218`). The firm did take it.
   * The new query subtracts every correction kind, so a deposit corrected in full as WRONG_ACCOUNT would net to 0 and the request could be cancelled, which is against the row ("a request that has taken money is never cancelled").
   * No code writes a WRONG_ACCOUNT correction today. The only writer is `reverse.ts`, and its codes are the four reversals (`:34`, `:43`). The database allows it, though, and the To move list already handles it (`to-move.ts:108`). So this is a latent fault, not a live one. Finding 1 below.

## Findings
1. **Nit** (latent wrong money rule; in this diff): `service.ts:165-166`. The net subtracts WRONG_ACCOUNT corrections, which mean money was taken into the wrong account, not that no money was taken. No route can write one today, which is why this is a Nit. If a later row adds a WRONG_ACCOUNT writer, it would quietly let a paid request be cancelled. Fix, one line: add `and c.correction_kind in ('RETURNED', 'RECORDED_BY_MISTAKE', 'WRONG_CLIENT', 'OTHER')` to the inner sum. That is the same reversal test `reverse.ts:72` uses for "reversed". Add one check that seeds a WRONG_ACCOUNT correction (as the F1 checks seed theirs) and expects 409.

## Questions (left-out work, P-582)
* If Nit 1 is not fixed here, the Lead should add a row so that whatever ships a WRONG_ACCOUNT writer re-checks this paid rule (and the read's `paidMinor`, `trust/reads.ts:41`, which the breaker noted is older than this PR).
* Breaker F2 (the party lock is taken before the C5 check, so a request that exists can be told apart by timing) and F3 (a bare 500 after Prisma's 5 s timeout): both Minor, and this diff does not change either. They are the Lead's to log, not findings of this round.

Verdict: Approve 3d08b092a055609f2a7a972e2be895805f631ca1
