# R1.60 part b: review round 3 (PR #4559, head 61db5bb8bee8e746c95ae8dc63c1f1f8ea041354)

Reviewer (Opus), 1 Dec. **Round 3, diff only**, under the tech lead's line "Lead allows round 3: diff only,
843e4aabecf523df995a5b0e0a77a03ba13470d0..61db5bb8bee8e746c95ae8dc63c1f1f8ea041354, reviewer and breaker (REVIEW.md §6)".
Round 2 reviewed **843e4aabecf523df995a5b0e0a77a03ba13470d0** (`review-b-r2.md`, Block: I-1, I-2, Nit 3).
Read: `git diff 843e4aab..61db5bb8 -- …/prototype` (3 files: `client-money/trust/on-signed.ts`, `features/MODULE.rows/R1-60-b.md`,
`tests/check_r160_deposit_catch_up.ts`) and the builder's PR comment. Money PR, so risky (§5). Nothing committed. Never :4400. US$0.

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran
| Command | Result |
|---|---|
| `npx tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_catch_up.ts` at 61db5bb8 | **56 passed, 0 failed** (scratch DB on :54329, dropped) |
| Mutation A, in a scratch worktree (removed after): round 1's `signed-read.ts` (from 056f1732) put back | **55/1**: "the signed-retainer read is one statement" fails with `{"n":3}`. **Real** |
| Mutation B: `{ timeout: ANSWER_TIMEOUT_MS }` removed (`service.ts:122`) | **55/1**: the 5.5 s Yes fails ("timeout for this transaction was 5000 ms, however 5512 ms passed"). **Real** |
| Mutation C: both `set_config('lock_timeout', …)` lines removed (`on-signed.ts:86,88`) | **53/3**: Jo's signing is "refused: Http Exception", no held line. **Real** |
| Mutation D: the advisory lock skipped (`deposit-request.ts:41`) | **55/1**: Kim gets a request (`prepared: [1], billed: []`). **Real** |
| Mutation E: only the restore line removed (`on-signed.ts:88`) | **56/0**. Nothing catches it (Nit 2) |
| psql on the same cluster: `savepoint; set_config('lock_timeout','2s',true); <error>; rollback to savepoint` | `lock_timeout` is back to `0` after the rollback. A `set_config(…, true)` then a restore inside a released savepoint also leaves `0` |

## Round-2 items
| Item | Status | Evidence |
|---|---|---|
| **I-1** (two checks passed without their fix) | **Fixed** | The counter wraps every function on the transaction and on its model delegates (`check…:260-268`); the call goes to the unwrapped target, so a delegate's own inner calls are not counted twice. Mutation A fails the one-statement line. The planted pair of `findMany` (`:281-282`) counts 2. The 60 s limit is proved by a real `TrustMoney.setAnswer` whose port runs `pg_sleep(5.5)` inside the Owner's transaction (`:284-288`). Mutation B fails it |
| **I-2** (a signing during a long Yes lost its signature) | **Fixed, root cause** (option a of round 2) | `on-signed.ts:85-88`: the share lock waits at most `LISTENER_LOCK_WAIT` (2 s). The check holds the row FOR UPDATE for 6.5 s and runs a real `Retainers.signedOffline` (`:290-302`): the signature is saved as Signed on paper, no request, one `retainer.signed_listener_held` line. Mutation C fails all three lines |
| **Nit 3** (Bill this's lock untested) | **Fixed** | `check…:305-320`: a second transaction holds `money.bill-retainer:<Kim>`, writes the deposit row's invoice line, and commits after 800 ms. The catch-up waits, reads it as billed, and prepares nothing. Mutation D fails it |

## The `lock_timeout` handling (`on-signed.ts:85-88`), checked
- **Savepoint rollback.** `set_config(…, true)` is `SET LOCAL`, and PostgreSQL undoes it at `rollback to savepoint` (psql above). Both production callers run the listener in a savepoint: `signed-hooks.ts:32-35` for the two signing paths, `deposit-request.ts:39,49` for the catch-up. So a lock timeout (55P03, Prisma P2010) leaves the signing's transaction with its old value, though the restore line never runs.
- **An error between set and restore.** Only the FOR SHARE statement sits between them. Its failure is the case above.
- **The Owner's own catch-up.** It already holds the row FOR UPDATE (`service.ts`), and a FOR SHARE by the same transaction does not wait, so the bound never fires there. Case 13 prepares through this path and passes. The restore then puts back the catch-up's `0` before the next retainer's advisory lock.
- **No leak past the transaction.** `is_local = true` ends at commit or rollback, so a pooled connection never keeps 2 s.
- **2 s against the signing's 5 s.** PostgreSQL applies the limit to each lock wait. Two signings that both wait take compatible tuple locks (FOR SHARE), so each waits about 2 s, not 2 + 2. A signing queued behind another FOR UPDATE waiter times out on the tuple lock at 2 s. So the listener adds at most about 2 s. The paper path is measured: it is saved inside 5 s under a 6.5 s hold. The e-signature path (`signing/service.ts:358`) does more before its listener and is not measured (Question 1).
- **No new deadlock or wait.** The diff adds no lock. The only wait it changes is the listener's FOR SHARE, now bounded.

## The features card row (`features/MODULE.rows/R1-60-b.md`)
Correct. It names `client-money-trust.ts`, the catch-up wiring (`prepareSignedBeforeYes`, `auditEvent`, the optional `NOTIFICATION_PORT`,
`pgSignedRetainers`) and the check. Two lines, the "Entry points:" and "Tests:" forms (P-712, card row files). `module-cards.py tree` and `pr` pass.

## Findings
**1. Nit: "a signing and a Yes never both miss" is no longer true** (`on-signed.ts:79-80`, and the client-money card row `client-money/MODULE.rows/R1-60-b.md`
"(a signing and a Yes never both miss)"). Bug class: stale invariant text. The diff makes this happen. When a Yes runs longer than 2 s, the signing during it is held, and the Yes's read did not see it. Neither one prepares the request; only the held line is left. The new comment at `:81-84` says so, but the "Never neither" sentence just above it and the card row still promise the old rule. **Fix:** "Never neither silently: past `LISTENER_LOCK_WAIT`, the signing is held with one `retainer.signed_listener_held` line" in both places.

**2. Nit: putting `lock_timeout` back is untested** (`on-signed.ts:88`). Bug class: untested cleanup. With the line removed the check is still 56/0 (mutation E). Without it, every later retainer in the Owner's catch-up would wait at most 2 s for Bill this's lock and be held instead of waiting. **Fix:** in the catch-up case, read `current_setting('lock_timeout')` inside the transaction after `prepareSignedBeforeYes` returns and assert that it is unchanged. Or hold a second retainer's `money.bill-retainer` lock for 3 s and assert that retainer is prepared, not held.

## Questions (left-out work, for the Lead)
1. **Headroom on the e-signature path.** 2 s (Sample) leaves about 3 s of the signing's 5 s for everything else. That is measured for Signed on paper only. Also, a Yes that takes 2 to 5 s used to let a waiting signing through with its request; now that signing is held. That is the price of the bound, and it is accepted here.
2. **The held line is an audit line only.** A signing held during a long Yes is shown nowhere in Needs you. The summary says "a person makes what it would have made", but it reaches a person only through the audit log. The a1 listener's "no catch-up yet" gap is named by the builder; an X-row if the Lead wants it surfaced.
3. Round 2's scale question (advisory locks held until the Yes ends) is answered by the builder: an X-row to batch it. The Lead decides.
4. Journey: **7.5/10, carried from round 1** (`journey-test-reviewer-b-2026-12-01.md`), not re-run. This diff changes no screen and no route.

Reviewer: Approve 61db5bb8bee8e746c95ae8dc63c1f1f8ea041354
