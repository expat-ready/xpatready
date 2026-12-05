# AUD-1c part 2 (R1.97, the audit-chain checker): fresh review

**1 Important, 1 Nit, 0 Pre-existing**

* Fresh reviewer (REVIEW.md §6): no earlier round on this PR. I reviewed the whole head
  `fb795a4d4e1f3c08e7476a3acf38097a0f4ce66a`, branch `claude/great-cori-8gpc5b`, with `git diff origin/main...fb795a4d4`
  (12 files). This is a risky PR (schema, audit integrity; REVIEW.md §5).
* There is no screen or route, so there is no journey score.
* I formed my findings before I read `review-part2.md`, `break-report-part2.md` and the PR body.
* What I ran:
  * `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_aud1c_checker.ts`: 43 passed, 0 failed, exit 0.
  * `node studio/tools/check-port-contracts.mjs`: 44 ports, 0 problems.
  * One probe script, run on its own scratch database (`xr_fresh_probe_<pid>`, dropped at the end) and then deleted. I did
    not touch :4400.

## Checked and sound
* **The anchor read** recomputes the stored line's hash and compares it with the saved `last_hash`. It catches an end
  that was cut, changed or rewritten with self-consistent hashes (K5, K12 "rewritten end").
* **Incremental runs** read only lines after `last_seq` (K2, counted). The **full pass** reads every line. It moves an
  existing break only to an earlier seq (K12 R2-2).
* **One alert per break.** The claim is one conditional UPDATE, so concurrent full passes raise one alert (K9).
  * The claim is undone when the raise throws (K8) or when the adapter's repeat window swallows it (K12 B8).
  * An incremental retry raises a stored break that has not been alerted yet.
* **"Intact" is written only over the row version this run read** (`xmin`). Neither race direction can clear a break
  that another run wrote (K12 B4, R2-1).
* **The alert detail holds ids and seq numbers only.** `AlertDetail` gains two optional non-negative integers, the
  shared-contract change is announced (P-584), and the contract check passes.
* **The migration** is additive. RLS is forced, `xr_data` has no grant, and the bypass role gets SELECT, INSERT and
  UPDATE (no DELETE). The CHECK matches every key and reason the code writes. The rollback is stated. The job's walls are
  tested on the real walled pool (K11).
* **The heartbeat** is written once per completed run, as 1 or 0. A run that throws writes none (K8).

## Findings

### 1. Important: a break found at seq 1 on a chain's first check heals on the next weekly pass
* **Where:** `studio/api/src/platform/audit/chain/checker.ts:107`. It runs before the never-heal guard at `:112`. The
  cause is the broken INSERT at `:154`, which stores `last_seq = o.lastSeq`, and that is 0 when seq 1 fails.
* **Bug class:** the state forgets its break. This is the remaining case of round 2's Important 2 and the breaker's R2-3.
  The round-2 fix covers it only when `last_seq > 0`.
* **What happens:**
  1. A firm chain is tampered at seq 1 before the checker's first run on it. This includes every chain on the first run
     after deploy.
  2. The first run saves it broken, from seq 1, with `last_seq` 0, and raises one alert. That part is correct.
  3. The next full pass takes the `st.lastSeq === 0n` branch, verifies the chain from scratch and, if it now verifies,
     saves it intact. The xmin guard passes because it is the same run's read. `from_seq` and `alerted_from` are cleared
     and the metric goes back to 1.
  4. This contradicts the file's own rule at `:109` ("A break never heals on a firm's chain or 'platform'") and the PR
     body's "A break never heals". This state is what part 2b's integrity read and the AUD-4s-i pill will show.
* **Probe output** (as the owner with `session_replication_role = replica`; columns `last_seq|intact|from_seq|alerted_from`):
  ```
  F: seq 1 changed, first run       -> 0|f|1|1  alerts 1
  F: seq 1..3 hashes recomputed, full -> 3|t||          (healed, metric 1)
  G: seq 1 changed, first run       -> 0|f|1
  G: every line deleted, full       -> 0|t|            (healed; nothing left to check)
  ```
  The G case is the plainest one: delete a firm's whole trail after its seq-1 break was found, and the next weekly pass
  records the firm as intact.
* **Fix (root cause):** use the fresh-verify shortcut only when there is no state, or when the state is intact:
  `if (!st || (st.intact && st.lastSeq === 0n))`. A broken firm or `platform` row with `last_seq` 0 then goes to the
  never-heal branch. In full mode it is re-read and moved only to an earlier seq, and there is none before 1.
* **Test (fails on this head):** add to K5 or K12 "a break at seq 1 found on the first run stays broken after the chain
  is rewritten from seq 1, or emptied, and a full and a 30-minute run; one alert".

### 2. Nit: a redundant condition
* **Where:** `checker.ts:80`, `st.alertedFrom === null || st.alertedFrom !== st.fromSeq`.
* **Bug class:** dead condition.
* **Fix:** `st.alertedFrom !== st.fromSeq` alone. `from_seq` is non-null on a broken row (the CHECK guarantees it), so
  null already differs.

## Earlier findings: checked against this head
* **Review round 1:**
  * Important 1 (the retry never raises): fixed. Incremental runs raise an unalerted stored break (`:79-83`), and K8
    retries incrementally.
  * Important 2 (the full pass ignores the anchor): fixed for a cut end and for a rewritten end when `last_seq > 0`.
    The remaining case at `last_seq = 0` is my finding 1.
  * Important 3 (a gone demo workspace's leftover line): fixed (the `gone` set, K6).
  * Nits 4-6: fixed.
* **Review round 2:**
  * Important 2's rewritten-end half: fixed at `:112-117` and tested in K12. The exception is finding 1 above.
  * Nit 7 (unsealed re-alerts when the count falls): fixed. The claim is now `alerted_from < count`, and K12 tests it.
* **Breaker:**
  * B1-B5, B7 and B8: fixed, with tests in K5, K8 and K12.
  * R2-1: fixed. Both modes' intact saves are xmin-guarded.
  * R2-2: fixed. The full pass re-reads a broken chain.
  * R2-3: fixed, except finding 1.
  * R2-5: fixed.
  * B6, B9, B10 and R2-4 are named in the PR body's Known limits.
* Every earlier finding is fixed or answered in `product/qa/pr-body/runtime-r197-aud1c-part2.md`, apart from finding 1.

## Questions (left-out work and deviations, for the Lead)
* **The alert kind is still `audit_chain_break`, not `audit.chain_integrity_failure` (Lead 61's ruling).**
  * Not silent: it is a Deviation and a Question in the PR body.
  * The evidence holds. `deploy/cdk/lib/observability.ts:25,44` and `api/src/platform/register/breaches/service.ts:54,158`
    now use the old name, so the rename reaches beyond the touch list. Stopping to ask is the brief's own rule.
  * The Lead rules on it. It is not a blocking finding here.
* **Left out, for part 2b or an X-row:**
  * `GET /api/platform/audit/integrity` (`agent/audit:read`) and the system-wide service function.
  * The `chain.restarted` line.
  * The brief's DW7 (route half) and DW10 (the 403).
  * The brief's file name `tests/check_aud1c_verify.ts`. The cases here are K0-K12 in `check_aud1c_checker.ts`.
* **The absence alarm on `audit.chain_verify_ok` (PF-23c) is not built.**
  * Until it is, a checker that stops, or a chain that cannot be checked (R2-4), is noticed by no one.
  * It needs a row (the PR body asks for one).

Fresh reviewer: Changes fb795a4d4e1f3c08e7476a3acf38097a0f4ce66a
