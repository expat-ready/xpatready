# R1.60 part b: review round 2 (PR #4559, head 843e4aabecf523df995a5b0e0a77a03ba13470d0)

Reviewer (Opus), 1 Dec. **Round 2, diff only** (REVIEW.md §6, P-277). Round 1 reviewed **056f173273dd4c8c061ebdab40cc050232eadcb9**
(`review-b.md`, Changes: I-1 and Nits 2-4). The breaker's `break-report-b.md` (M1, M2, m1-m3) is part of this round, and I am its re-check.
Read: `git diff 056f1732..843e4aab -- …/prototype` (4 files: `deposit-request.ts`, `trust/service.ts`, `signed-read.ts`, the check) and the builder's
PR comment. Money PR, so risky (§5). Nothing committed. Never :4400. US$0.

**2 Important, 1 Nit, 0 Pre-existing**

## What I ran
| Command | Result |
|---|---|
| `npx tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_catch_up.ts` at 843e4aab | **52 passed, 0 failed** (scratch DB on :54329, dropped) |
| Mutation: `liveParty` call removed (`deposit-request.ts:44`), in a scratch worktree | 49/3: the M1 case and two case-13 lines go red. **Real** |
| Mutation: `{ timeout: ANSWER_TIMEOUT_MS }` removed (`service.ts:122`) | **52/0**. Nothing catches it |
| Mutation: the advisory lock skipped (`deposit-request.ts:41`) | **52/0**. Nothing catches it |
| Mutation: round 1's N+1 `signed-read.ts` (from 056f1732) put back | **52/0**. Both "I-1 pass" lines still pass |
| Scratch timing (a copy of the check's set-up under gitignored `studio/var/`, removed after): firm B, 1,400 retainers signed on paper while trust is NO, the Owner answers Yes through the real route; 1.5 s later a paper signing (`Retainers.signedOffline`) of one more retainer | **Yes: 200 in 8,278 ms, 1,400 prepared** (round 1: 500 at 5,053 ms). Most advisory locks held at once: 1,376. **The concurrent signing failed after 6,770 ms** (`HttpException`; `Retainers.tx` maps Prisma's P2028 to 503 TIMED_OUT). Its retainer has no request |

## Round-1 items and the breaker's items
| Item | Status | Evidence |
|---|---|---|
| **I-1** (N+1 inside the Owner's timed transaction) | **Code fixed, root cause. Proof partly missing: see Important 1** | `signed-read.ts:31-43` is one statement now: `json_agg(... order by x.position)` over the version's fee rows. `deposit-request.ts:31-33` drops versions that already hold a request, and billed deposit rows, in one query before any savepoint. The 300-request case (`check…:263-271`) is real: the round-1 loop ran a billed query per retainer, so it would count 300 or more |
| **M2** (Yes times out at 5 s, trust can never be turned on) | **Fixed for the Yes** (1,400 owed: 200 in 8.3 s). **The fix adds Important 2.** The test does not prove the timeout (Important 1) | `service.ts:65,122,383-384`. The option applies to `setAnswer` only, and the other `write` calls are unchanged |
| **M1** (a merged-away client got a request) | **Fixed, root cause for part b** | `liveParty` runs inside each owed retainer's savepoint (`deposit-request.ts:44`). Its 409 is caught, the savepoint is rolled back, and the problem code is read from `getResponse().code` (`:51-52`), so the line says `PARTY_MERGED`. One `trust_money.request_held` line is written, the retainer is counted in `depositRequestsHeld`, no request is written, and the next retainer still gets its request (Eve). The mutation proves it. a1's signing path is outside this diff, and the window there is the signing itself |
| **m1** (Bill this and the Yes at the same moment) | **Fixed for the order the builder names, untested (Nit 1)** | The lock key is the same as `drafts.ts:229` (`money.bill-retainer:<retainer id>`, both lowercase `::text` ids). The lock and the second billed read sit **inside** the savepoint, before `liveParty` and the insert (`:40-43`). The other order (request first, then Bill this) is named by the builder as a Bill this gap. Not in this diff |
| Nit 2 (round 1: the other-order race case) | Fixed (relabelled as setup) | `check…:236` |
| Nit 3 (round 1: no log line) | Fixed | `deposit-request.ts:53` |
| Nit 4 (round 1: the name `signedUnrequested`) | Kept, with a reason I accept (rules.md names it) | — |
| m2, m3 | Left for the Lead, as the builder says. Not findings here | — |

**Checked in the diff, no finding**
- **Letter case.** The pre-filter sends lowercased ids (`:32-33`) and compares them with `::text` output, which PostgreSQL writes in lowercase. `v` and the deposit row are lowercased before `Set.has` (`:36-38`).
- **Empty input.** An empty list returns before the query (`:30`), and `array_agg` over no rows gives `null`, which becomes an empty set (`:34`). The `fees` array is never null, because the lateral join needs at least one fee row.
- **The aggregated adapter is equivalent to `signedFees`.** `amount_minor` is `BigInt?`, so `::text` gives the same digits as `String(bigint)`, and a null stays null. `currency` is `char(3)`, which has no padding for a 3-letter code, and `.trim()` does no harm. `when` is an enum with no `@map`, so `::text` is the Prisma value. Position order is kept. It is still firm-scoped (`x.firm_id = v.firm_id`).
- **Lock order.** The advisory lock, then the billed re-check, then `liveParty` (FOR KEY SHARE on the party), then a1's FOR SHARE on the answer row, which the Owner already holds FOR UPDATE. This matches Bill this, which takes the advisory lock before its billed read. I found no new deadlock cycle in the diff.

## Findings
**1. Important: two of the three new I-1/M2 checks prove nothing** (`tests/check_r160_deposit_catch_up.ts:259-262` and `:272`). Bug class: test proves nothing. This is a claim the tests do not prove (§3), and §7 asks for a test that fails without the fix.
- The `counting` proxy counts only `$queryRaw` and `$executeRaw`. Round 1's per-retainer read was `tx.foRetainerFeeRow.findMany`, which the proxy does not see. With round 1's `signed-read.ts` put back, "the signed-retainer read is one statement" still passes (52/0).
- "M2 pass" compares the exported constant to `60_000`. With `{ timeout: ANSWER_TIMEOUT_MS }` removed from `setAnswer` (`service.ts:122`), it still passes (52/0).
- **Fix:**
  - count every statement, not only raw ones. For example, give the check's client `log: [{ emit: "event", level: "query" }]` and count the `query` events while the adapter runs. Or have the proxy also wrap the model delegates.
  - for the timeout, call `setAnswer` with a `SignedRetainersPort` fake whose `signedUnrequested` runs `select pg_sleep(6)` before it answers, and assert the answer is saved. That call fails at 5 s without the option.

**2. Important: during a Yes longer than 5 s, a signing in the same firm fails** (`client-money/trust/service.ts:65,122`). Bug class: lock held past a waiter's timeout. The diff adds it.
- `ANSWER_TIMEOUT_MS` lets the Owner's transaction hold `money_payment_settings` FOR UPDATE for up to 60 s.
- Every signing in that firm takes a FOR SHARE on that row in a1's listener (`on-signed.ts:79`), inside the signing's own transaction. Both signing paths use Prisma's default 5 s limit (`retainers/service.ts:188`, `signing/service.ts:236`).
- Measured: Yes over 1,400 owed retainers took 8.3 s. A paper signing started 1.5 s into it waited for the whole Yes, then failed at 6.8 s. Nothing was saved: no signature, no request. For a paper signing the staff member gets a 503 "Try again". On the e-signature path P2028 is not mapped, so the provider's signed event gets a 500 and is lost unless the provider sends it again.
- Before this diff, the Yes itself died at 5 s, so a waiting signing just survived (the breaker saw `signing: ok at 5065 ms`). The breaker's M2 named this exact risk: "a slightly longer Yes would fail the signature as well".
- This is a fix PR. The longer limit fixes the symptom (the Yes's 500) and moves the failure onto the client's signature.
- **Fix (the builder chooses one):**
  - (a) In a1's listener, take the share lock with a bounded wait (`set local lock_timeout` inside its savepoint, under the signing's own limit). A signing that meets a long Yes is then held with its existing `retainer.signed_listener_held` line, and its signature is still saved. The Yes's catch-up read did not include that signing, so its line is what a person acts on.
  - (b) Give both signing transactions a limit longer than `ANSWER_TIMEOUT_MS`.
  - Either way, add a case: a Yes made slow (the `pg_sleep` fake from finding 1) while a real `signedOffline` runs, asserting that the signature is saved.

**3. Nit: break m1's advisory lock has no test** (`deposit-request.ts:41`). Bug class: untested concurrency guard. With the lock skipped, the check is still 52/0. **Fix:** hold `money.bill-retainer:<Eve's retainer id>` in a second transaction, start the Yes, add a draft line for the deposit row and commit. Assert that Eve's retainer is counted as billed and gets no request.

## Questions (left-out work, for the Lead)
1. **Scale bound.** Each owed retainer keeps one advisory lock until the Yes ends: I saw 1,376 at once. PostgreSQL's shared lock table holds about `max_locks_per_transaction × max_connections` entries (64 × 100 by default). A firm with several thousand owed retainers would fill it, and every session in the database would get "out of shared memory". At the measured 5.9 ms per retainer, the 60 s limit comes first, at about 10,000 retainers on a local database and fewer on a hosted one. A stated cap, or batches after the answer commits, is a later row.
2. Journey: **7.5/10 is carried from round 1** (`journey-test-reviewer-b-2026-12-01.md`) and was not re-run. This diff changes no screen. W11's Yes goes through the route that case 13 drives, and case 13 passes.

Reviewer: Block 843e4aabecf523df995a5b0e0a77a03ba13470d0
