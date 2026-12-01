# Hand-over: runtime lane, 1 Dec (context past the 45% mark set by Lead 12)

The repository is the memory (P-557). This note covers what is true, what is in flight and the next step.

## In flight
* **#4537, FO-7t-cx (R1.58), head 3d08b092a055609f2a7a972e2be895805f631ca1.**
  * Round 2: the fresh reviewer and the breaker both **Approve**. The `Reviewer: Approve` line is posted.
  * Still needed: the Lead's money read (P-423); ready (this lane's `ready_for_review` call is refused); the label after a green full run.
  * Open question on the PR: the row reads "any payment names the request"; the build reads "has taken money", so a deposit reversed in full no longer blocks the cancel.
  * Records: `review-round2.md` and `break-report-round2.md` in this folder.
* **#4534, the PF-26 erasure follow-ups, head ded9354eb.**
  * Both Approve on round 2.
  * Waiting on the Lead's read, ready and the label.
  * Open: R2-1 (rare merge-chain deadlocks, recovered by retry) and R2-2 (a second, module-only erasure in one order). The Lead decides between a follow-up and the register.

## Next step (one small PR each, from origin/main after #4537 merges)
1. **F5 (both reviewers, Minor, latent money rule):** the paid check in `trust/service.ts` `cancel` nets out a WRONG_ACCOUNT correction too.
   * Fix: count only `correction_kind in ('RETURNED','RECORDED_BY_MISTAKE','WRONG_CLIENT','OTHER')`, as `reversals/reverse.ts:72` does.
   * Test: a WRONG_ACCOUNT correction gives 409 PAID.
2. **F4 (breaker, Minor):** `trust/reads.ts:41` (`paidMinor`, "Part paid") counts payments gross. After a full reversal the screen (`web/.../trust/requests/contract.ts:31` `mayCancel`) never offers Cancel, although the API now allows it. Fix the read to the same net rule.
3. **F2 and F3 (breaker, Minor), recorded on #4537:**
   * F2: the party lock is taken before the visibility check, so a 404 can be slower when a request exists.
   * F3: a cancel waiting more than 5 s behind another trust write gets a bare 500 from `write()`.
4. **PF-26 part 3b** (the shape on main), after the above. Carry from #4525's reviews: `fo_dup_merge` snapshots and the excluded list (`fo_dup_review`, `fo_arrival_receipt`).
