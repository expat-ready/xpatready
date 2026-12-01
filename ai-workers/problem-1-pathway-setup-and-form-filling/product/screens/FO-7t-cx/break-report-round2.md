# FO-7t-cx — break report, round 1 (PR #4537, head 5265301f2)

R1.58, FO-7t-cx: a trust request that has taken money is never cancelled. Breaker round 1, focused on money, permissions and concurrency.
The code was pinned with `git archive 5265301f2` into a scratch folder. The probe is `tests/brk_cx.ts`: the whole of `check_fo7t_trust.ts` with the probes added after its last block. It ran on scratch databases on :54329 named `xr_breaker_cx_<pid>`, which were dropped afterwards. The base check still passes 64/64 with the probes added. Nothing on :4400 was touched, and nothing was committed.
To force an order, a separate pg connection held `money_trust_lock(firm, PA, CAD)`. The two HTTP calls were queued behind it 250 ms apart, `pg_locks` showed 2 waiters, and then the connection released the lock.

## Attempts

| # | What I did | Expected | Actual | Severity |
|---|---|---|---|---|
| a1 | Lock held, then a deposit naming the request queued first and the cancel second (6 times) | Deposit 201, cancel 409 PAID, one payment | `201/409/PAID`, request open with 1 payment, every time. No deadlock, no timeout | Held |
| a1' | Same, with the cancel queued first (6 times) | Cancel 200, deposit refused | `409 MONEY_RULE/200`, request cancelled with 0 payments, every time | Held |
| a2 | Replay of a recorded deposit's key against a cancel, both orders | Replay 200 with the same payment, cancel 409 | Replay 200 and cancel 409 PAID in both orders, still 1 payment | Held |
| a3 | A USD deposit naming a CAD request (it takes the lock for party+USD, not party+CAD) while the cancel holds party+CAD | Never both win, no deadlock | Cancel 200. The deposit waited on the request row and was then refused (409 MONEY_RULE "in its request's currency"). State `true:0` | Held |
| a4 | 40 races with no forced order | Exactly one wins each time | 35 times the deposit won, 5 times the cancel won, never both | Held |
| b | The cancel of a CAD request while party+USD is held. Also cancels of a CAD and a USD request of the same party sent at once | No wait, no deadlock | 200 in 33 ms; 200/200 | Held |
| b' | Lock order checked in the code. `money_trust_lock` is a single `pg_advisory_xact_lock(hashtextextended('money_trust:'‖f‖':'‖party‖':'‖cur))` (migration `20261118210000_fo7lk_trust_lock/migration.sql:13-14`). The cancel takes one advisory lock, then one request row. Apply takes the sorted party locks, then the invoice row (`trust/money-out.ts:88-91`). Refund (`:134`) and reversal (`reversals/reverse.ts:111`) take one lock each. The only other writer that locks a request row is the payment trigger, which runs after the deposit's lock (fo7a migration `:1013`). Send and Edit amount lock the row but never take the advisory lock afterwards | No transaction holds a request row and then waits for a party lock | No cycle found. Nothing takes the request row before the party lock | Held |
| c | A staff member who cannot see the request (C5, the visibility check) and holds `agent/payment:record` cancels `rCase2` (PA, CASE2) while PA+CAD is held for 1.5 s. Also a missing id, and a call from firm B | 404 in every case, without telling a request that exists from one that does not | Unseen request: **404 after 1 525 ms**, counted as a lock waiter. Missing id: 404 in 32 ms. Firm B: 404 in 49 ms, with no lock taken (the first read is scoped to the firm) | Minor (F2) |
| c2 | A seen cancel behind a lock held for 6.5 s | A 409 or 503 in words | **500 after 6 506 ms** (Prisma's 5 s interactive timeout; `write()` passes it on as a plain error, `trust/service.ts:371-379`). Nothing was written | Minor (F3) |
| d | Two payments on one request (CAD 1.00 by e-Transfer + CAD 1,234.56 by cheque) | 409 with the sum | "CAD 1,235.56 has been paid on DR-0090…", which matches the read's `paidMinor` | Held |
| d2 | A USD request paid by wire | The currency is right | "USD 9.99 has been paid on DR-0091…" | Held |
| d2' | A payment in another currency than the request | Cannot exist | The trigger refuses it (a3), so the `lk.currency` in the message is always the payments' currency | Held |
| d3 | Cheque CAD 5.00 on a request, then reversed as RETURNED (a bounced cheque), through the same CORRECTION entry that `reversals/reverse.ts:118` writes | Cancel allowed: no money was taken | **409 "CAD 5.00 has been paid on DR-0092, so it is not cancelled"**, while the trust entries for it sum to 0. The read says "Part paid", 500. This happens on every retry, so the request can never be closed | Major (F1) |
| e | A PREPARED (not yet sent) deposit request: a deposit naming it, then "Don't send" | Deposit refused; Don't send works, with no number | Deposit 409 MONEY_RULE; Don't send 200 Cancelled, `number=null`, audit line "Deposit request not sent (Don't send)…". No effect from the change | Held |

## Findings

**F1 — Major. A reversed deposit blocks the cancel for good, and the 409 states an amount that was never kept.**
The PAID check counts every `money_payment` row that names the request: `select count(*), sum(amount_minor) from money_payment where … trust_request_id = rid` (`api/src/client-money/trust/service.ts:161-163`). A reversal never removes the payment. It adds a CORRECTION trust entry for minus the amount (`reversals/reverse.ts:118`), so the payment row stays forever.
The result: after a bounced cheque (RETURNED), a deposit recorded by mistake, or a deposit on the wrong client (WRONG_CLIENT), the request can never be cancelled. Each cancel answers "CAD 5.00 has been paid on DR-…" for money the firm does not hold, and cancel is the only way to close a request. Before this PR, the cancel worked in this case.
The rule, "a request that has taken money", should leave out deposits whose DEPOSIT entry has a reversing CORRECTION (`correction_kind in ('RETURNED','RECORDED_BY_MISTAKE','WRONG_CLIENT','OTHER')`, the same test as `reverse.ts:72`). The amount should then be what is net of those reversals.
The read's "Part paid"/`paidMinor` (`trust/reads.ts:41`) has the same blind spot. That read is older than this PR and is mentioned here only as background.
A refund to the client is a different case: there the money was taken, so a refund blocking the cancel matches the stated rule. That is not a finding.

**F2 — Minor. The party's lock is taken before the C5 check.**
The cancel reads the request's party and currency and takes `money_trust_lock` (`trust/service.ts:152-154`) before the visibility check at `:158`.
- **It leaks.** A caller who cannot see the request can tell an existing request on a busy party (a slow 404, 1 525 ms) from a missing id (a fast 404, 32 ms). Before this PR the cancel waited only on that one row (`for update`). Now it waits on any trust write of that party in that currency.
- **It is not a real denial of service.** Once the unseen caller gets the lock, it releases it within the same short transaction and holds nothing for long. The request ids are random UUIDs. The firm-B wall holds, with no lock taken across firms.
`recordDeposit` already takes the lock before its own C5 checks (`trust/service.ts:244` before `:253-257`), so this follows an existing pattern. A possible fix is to check C5 on the first unlocked read and return 404 before taking the lock.

**F3 — Minor. A cancel queued behind a writer that holds the party's lock for more than 5 s answers a bare 500.**
This is Prisma's interactive-transaction timeout, and `write()` (`trust/service.ts:371-379`) does not turn it into a 409 or 503 in words. Nothing is written, so no money is at risk. The deposit and other trust writes under the same lock behave the same way. The cancel is newly exposed because it now waits on the whole party+currency lock, not only on the row.

## What held
- The forced orders in both directions: deposit lock first, cancel lock first, and the replay path.
- 40 unforced races, plus the PR's own 20.
- The wrong-currency deposit.
- Two currencies of one party, and the lock-order check against apply, refund, reversal, Send and Edit amount: no deadlock, no cycle.
- The firm wall.
- The amount in the 409 for one payment, several payments and USD.
- PREPARED and Don't send.
- With a payment present, a cancel leaves `cancelled_at` empty and writes no audit line (base check).

Findings: Blocker 0 · Major 1 (F1) · Minor 2 (F2, F3)

Verdict: Changes 5265301f2dcca1d2e30dbe6c1cfa8a74f97543cf

## Round 2 (diff only, `5265301f2..3d08b092a`, head 3d08b092a)

The code was pinned with `git archive 3d08b092a`. The probe is `tests/brk_cx2.ts`: the round-2 `check_fo7t_trust.ts` with probes added. The base check passes 66/66. The scratch databases `xr_breaker_cx_*` were dropped. Corrections and refunds were written with SQL through the database's own triggers, as the PR's check does, because the reversal and refund routes are not mounted in this app.
The change: the PAID check now counts each payment net of the corrections against its deposit entry, only while that net is above 0 (`trust/service.ts:162-168`). The message uses the locked row's currency.

| # | What I did | Expected | Actual | Result |
|---|---|---|---|---|
| r1 | Full correction of a CAD 5.00 deposit, once per kind: RETURNED (cheque), RECORDED_BY_MISTAKE (e-Transfer), WRONG_CLIENT and OTHER (wire) | Cancel allowed | 200 Cancelled for each kind | Held (F1 fixed in the API) |
| r2 | Partial correction: CAD 5.00 less 2.00 | 409 naming CAD 3.00 | "CAD 3.00 has been paid on DR-0039…" | Held |
| r2b | Two partial corrections that add up to the whole deposit | Cancel allowed | 200 | Held |
| r2c | A correction larger than the deposit (6.00 on 5.00) | Refused | The trigger refuses it ("at most the deposit"), so the net never goes below 0 | Held |
| r3 | Full refund to the client (REFUND_TO_CLIENT) | Still blocks the cancel | 409 "CAD 5.00 has been paid…" | Held |
| r4 | Several payments: 1.00 kept, 2.00 reversed, 3.00 less 1.00, 4.00 reversed | 409 naming CAD 3.00 | "CAD 3.00 has been paid on DR-0043…" | Held |
| r5 | Another payment's deposit reversed (on another request of the same party) | No effect on this request | This request: 409 CAD 5.00. The other request: 200 | Held |
| r5b | A firm-B correction naming firm A's deposit. First through the triggers, then forced past them (`session_replication_role = replica`) | Never counted | The trigger refuses it ("not visible… not in the firm"). Forced in anyway, the cancel still answers 409 CAD 5.00: the join (`c.firm_id = d.firm_id`, `d.firm_id = f`, `d.payment_id = p.id`) leaves it out. Only DEPOSIT entries carry `payment_id`, one per payment (`money_trust_entry_deposit_payment`, `…_firm_id_payment_id_key`), so no other entry of the payment can add to the sum | Held |
| r6 | A reversal and a cancel interleaved under the party lock, in both orders | The one that commits first decides | Reversal first: cancel 200. Cancel first: 409, then the reversal is written | Held |

### New findings (round 2)

**F4 — Minor (fix only in the API; follow-up).**
After a full reversal, the request read still says "Part paid", 500 (`trust/reads.ts:41` counts every payment gross). The screen offers Cancel only when `paidMinor === 0` (`web/…/trust/requests/contract.ts:31` `mayCancel`). So the API now allows the cancel, but the screen never offers it, and the dead end from F1 remains for a person using the screen.
The figures also disagree: the read shows 10.00 paid in r4, while the 409 names 3.00.
These files are outside this diff and older than it. A follow-up row should make the read net of reversals, the same way as the cancel.

**F5 — Minor (latent).**
WRONG_ACCOUNT is counted like a reversal, so in r1 a WRONG_ACCOUNT correction also gave 200 Cancelled. But a WRONG_ACCOUNT correction means the money did reach the trust account and is moved to operating (fo7mv migration `:159`, `:205`), so the client did pay.
No route writes WRONG_ACCOUNT today: reversal codes are RETURNED, RECORDED_BY_MISTAKE, WRONG_CLIENT and OTHER (`reversals/reverse.ts:32`). So this cannot happen yet. A possible fix is to count only `correction_kind in ('RETURNED','RECORDED_BY_MISTAKE','WRONG_CLIENT','OTHER')`, as `reverse.ts:72` does.

F2 and F3 are unchanged and are recorded on the PR as Minors.

Round 2 findings: Blocker 0 · Major 0 (F1 fixed in the API) · Minor 4 (F2, F3, F4, F5)

Verdict: Approve 3d08b092a055609f2a7a972e2be895805f631ca1
