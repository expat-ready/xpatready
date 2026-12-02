# R1.60 part b: review round 1 (PR #4559, head 056f173273dd4c8c061ebdab40cc050232eadcb9)

Reviewer (Opus), 1 Dec. Round 1 is a full review of the exact head (REVIEW.md §6). Money PR, so risky (§5).
Judged against `screens/R1.60/rules.md` part b (R12, R13, R14, cases 12-14, gap G3, with B4 and R16) and AG-6-61 §5.12-§5.14.
Read: `git diff origin/main...HEAD` (14 files), the PR body, `on-signed.ts`, `signed-hooks.ts`, both signing paths, `invoices/drafts.ts`
(Bill this), the trust-entry triggers, the notification store, PF-12's walls. Code unchanged, nothing committed.

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran (never :4400)
| Command | Result |
|---|---|
| `npx tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_catch_up.ts` | **48 passed, 0 failed**, exit 0. Own scratch DB, as `xr_app` behind the walls (`firm-scope.ts:454`) |
| `tests/journeys/j_60.ts` on isolated `rvb` :4471 (`JOURNEY_STRICT=1`), stopped after | **21/23**. W11 passes both halves, including part b's Yes and Yes again. The red steps are W3b and W4, named for FO-NY-TR and FO-7s3a part 2 |
| `graph.mjs --check` | G1 0, G2 0, G4 0, G5 0 (G3 323 and G6 27 come from main). No new route |
| Scratch timing (my own script, scratchpad only): N retainers signed on paper while Unanswered, then `TrustMoney.setAnswer` Yes with the app's wiring | N=40: **230 ms**. N=1000: **4,839 ms** (all 1000 prepared). Notifications off, DB on the same host |

## The three departures
1. **The R12 method is on `ClientMoneyDepositPort`, implemented by `ClientMoney`.** Accepted. A required method on `ClientMoneyPort` would break the typed literal at `tests/check_fo7b_invoices.ts:466`, which I checked. The adapter class and the signature are the same. The provider is `ClientMoney` (`features/client-money-invoices.ts:22`), so AG-05's row gets it by injecting that class. The Lead updates the wording of rules.md R12.
2. **"Unpaid" is read as "on no invoice line".** Accepted as a declared reading. It matches Bill this's rule that a row is billed once (`drafts.ts:232-233`). Bill this leaves ON_SIGNING rows out unless they are named (`drafts.ts:225`), so a deposit row is on a line only when a person billed it. If that happened while trust was off, the client was already asked to pay into operating, and a trust request would ask a second time. The cost: a row that is billed but unpaid gets no request, where the literal §5.13 would prepare one. That is a reading of the requirement, so the Lead records it (AGENTS.md rule 2). No finding.
3. **The journey step is W11, not W7.** Accepted. j_60's header (`j_60.ts:21-27`) gives part b W11's second half, and W7 is a2's Edit amount (`j_60.ts:205`). rules.md "Part b covers … the journey's W7" is out of date (Questions).

## Checked, no finding
- **Catch-up inside the Owner's transaction** (`service.ts:113-118`, `deposit-request.ts:21-41`). It runs only when the answer *moves* to YES, after the answer's own audit line, with the Owner as actor (R16). Each retainer gets its own savepoint (`trust_catch_up`, released or rolled back every time). A rollback removes that retainer's request, its audit line and its Needs you row: `PrismaNotificationPort.notify` inserts in the caller's transaction (`notifications/store.ts:26-33`), and Ask me first sends no mail. So a held retainer leaves only its `trust_money.request_held` line, and its version is not taken, so the next move to Yes tries it again. A fault in the audit write still fails the whole Yes, by the fail-closed audit rule.
- **Race between a signing and a Yes** (`on-signed.ts:79`). This holds under READ COMMITTED. The `FOR SHARE` runs as its own statement, and the answer is read by the *next* statement, which takes a new snapshot. So a signing that waited on the Owner's `FOR UPDATE` reads YES. In the other order, the Owner's `FOR UPDATE` waits for the signing to commit, and its catch-up reads take fresh snapshots that include it. Case 13 (race, first order) fails with the lock removed: the listener reads NO while the answer is uncommitted.
- **Deadlock.** I found none. Only two things write `money_payment_settings`: `setAnswer` (FOR UPDATE) and the number-series prefix trigger (`fo7a…/migration.sql:743`), and neither runs inside a signing transaction. The Yes transaction takes no lock on `fo_*` rows (plain reads). Its request insert cannot meet a signing's insert, because the signing inserts only after it holds the share lock. If a listener fails after taking the share lock, the savepoint rollback releases the lock early. That is harmless, because that signing is held with its own line.
- **`depositReceived`** (`client-money/port.ts:26-34`). It sums the version's DEPOSIT entries plus the CORRECTIONs that name each one. A correction can name only a DEPOSIT or a WITHDRAWAL (trigger, `fo7ts_part3/migration.sql:276-278`), so a correction of a correction never happens. This is the same "kept" rule that cancel uses (`service.ts:165-171`). Withdrawals and refunds are not subtracted, as the port says (money that was received stays received). It is firm-scoped, an id that is not a uuid gives false, and capital letters are accepted. Case 12 shows true, false for firm A, and false after a RECORDED_BY_MISTAKE reversal.
- **G3 adapter** (`signed-read.ts:27-45`). It takes RETAINER only, SIGNED or SIGNED_OFFLINE only (CLIENT_SIGNED is not signed, B2), and the current version, which is the B4 key both signing paths use (`retainers/service.ts:751,784`; `signing/service.ts:359`). Person or company follows the signing paths exactly. Every join is firm-scoped.
- **Firm walls.** Case 13 goes through the real route and PF-12's interceptor as `xr_app`. Firm B's Yes prepares nothing at firm A, and the reverse.
- **Nothing writes an invoice.** `deposit-request.ts` only reads `money_invoice_line`. The check asserts the `money_invoice` count after case 13 and again at the end. R14 needs no code (a1 keys by the signed version), and case 14 proves its pass and both of its fails.
- **Tests: each planted fail is real.** I checked all five mutations named in the PR body against the code. Each one turns a named line red: no catch-up, no billed check, no share lock, no netting, no status filter.

## Findings
**1. Important: N+1 queries inside the Owner's timed transaction** (`front-office/retainers/signed-read.ts:38-41`, `client-money/trust/deposit-request.ts:23-29`). Bug class: N+1 in a timed transaction. The change adds it.
- `signedUnrequested` reads the fee rows once per retainer. The catch-up then runs, for **every** signed retainer with a deposit row: the billed query, a savepoint, the share lock, the facts read, `money_text_ok`, the insert, and the release. That is 8 or more round trips each. It does this for retainers that already hold a request too, every time the answer moves to Yes (No→Yes again included).
- `TrustMoney.write` is `db.$transaction(fn)` with Prisma's default 5 s timeout (`service.ts:381`).
- Measured: 1000 retainers took 4,839 ms, with notifications off and zero network latency. With the real Needs you port, or a hosted database, the limit comes at a few hundred retainers. Past it the transaction expires, the answer is not saved, and the Owner gets a 500: a firm cannot turn trust on.
- This breaks STANDARDS §5 [M] "no N+1".
- **Fix:**
  - read all the listed versions' fee rows in one query in the adapter;
  - in client money, drop versions that already hold a request, and deposit rows on any invoice line, in one query before the loop, so only owed retainers take a savepoint;
  - add a case with a few hundred retainers that already hold a request, asserting that Yes→No→Yes stays fast and prepares 0.

**2. Nit: the second race case proves only how PostgreSQL behaves** (`tests/check_r160_deposit_catch_up.ts:224-231`). Bug class: test proves nothing.
- The transaction holding `FOR SHARE` is written by hand, not a signing, so the case passes with the lock removed from `on-signed.ts`.
- The PR body's "proves this in both orders" is therefore only half true. The first case does carry the mutation.
- **Fix:** hold the lock through a real `signedOffline`, for example a test listener that sleeps after a1's. Or relabel the case as setup.

**3. Nit: the held error is swallowed without a log line** (`deposit-request.ts:32-37`). Bug class: swallowed error. Only `e.name` reaches the audit line. The signing's own hook logs `retainer_signed_listener_failed` (`signed-hooks.ts:38`). **Fix:** add `logPort.error("trust_catch_up_held", e, { retainerVersionId: v })`.

**4. Nit: the name `signedUnrequested` is misleading** (`ports/retainer-signed.ts:70`, the adapter). Bug class: naming. It returns signed retainers that already have a request as well (its own doc says client money drops them). **Fix:** rename it (`signedWithDeposit`), or fold it into finding 1's fix.

**P1. Pre-existing:** `money_trust_request` has no foreign key to the person or company (the builder named this). It is a FO-7a row and is not fixed here.

## Screen-review items for an API-only part
D1-D20 and BIC-01..20: N/A. No screen is added, and the Owner's trust question screen ignores `depositRequestsPrepared`/`Held` (a passthrough contract, `web/…/trust/contract.ts:85`). D17 and D20 stay with the founder. Journey score: **7.5/10**, in `journey-test-reviewer-b-2026-12-01.md`.

## Questions (left-out work, for the Lead's X-rows)
1. Held or billed retainers are told to no person. The Owner's screen does not show `depositRequestsHeld`. "Prepare it by hand" has no path keyed to the version: a staff request (`POST /trust/requests`) does not hold the version, so a later No→Yes prepares a second request.
2. rules.md: R12's "on ClientMoneyPort" and part b's "W7" need updating to match departures 1 and 3. Departure 2 ("unpaid" = unbilled) needs recording.
3. `Completes: R1.60` while j_60's W3b and W4 are still red: this is the Lead's call (the builder's Question 2).

Reviewer: Changes 056f173273dd4c8c061ebdab40cc050232eadcb9
