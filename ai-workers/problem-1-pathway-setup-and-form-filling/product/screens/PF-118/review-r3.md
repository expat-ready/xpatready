# Review round 3: PF-118 part 1, the Demo firm marker (R1.118, platform analytics)

Reviewed commit `82612950ff38a5865b6639a56ee551b19e2663d2`. This is round 3, which the tech lead allowed on PR #4954. It covers **the diff only**: `git diff ed12c1dc41..82612950ff`, which is these commits:
* `d214ac02f4`, the fix;
* `0a3ea28b21`, the round-2 answers;
* `82612950ff`, the PF-4s seeded-key line;
* `9f2bc5bb27`, the PR body's typecheck line.

This is a risky PR (migration, permissions, billing: REVIEW.md §5).
Round 2: `screens/PF-118/review-r2.md` (I3-r2, I4, N3). The builder's answers: `product/qa/reviews/claude-screens-pf118-demo-marker.pr-comments.md` (the round-2 block).
Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless shown otherwise.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Verdict: **Approve**. Both round-2 Important findings are fixed at the root cause. The Nit N3 is answered with a reason I accept. The fixes add no new problem.

## What I ran (US$0, no live calls, port :4400 never used, the database server on :54329 left running)
* `tests/check_pf118_demo_marker.ts`: **26 passed, 0 failed** (the builder also saw 26/0).
* `tests/check_pf4s_system_signin.ts`: **104/104**.
* **Not run: the mutation for I4** (the billing-lock line removed, then the suite run). The permission system refused this edit in the shared worktree. I relied on the builder's recorded mutation (25/1, a 500) and on the reasoning under I4 below.
* **Not checked here: the API typecheck.** The PR body records exit 0 with 0 new errors. CI checks it.

## Round-2 findings: are they fixed?

| Round 2 | Fixed? | Evidence |
|---|---|---|
| **I3-r2** (the PF-15b booking case passed without the trigger) | **Fixed** (root cause) | `tests/check_pf118_demo_marker.ts:174-180`. Before the booking, the test sets firm A's subscription to `TRIAL`, with the trial ending 10 days ahead. On a trial, PF-15b's booking applies at once. The test then restores the status and trial end before it asserts. The expected match is now only `/platform_subscription_demo_paid/`, and `PLAN_RAISE_NOT_BOOKED` is gone. This is the path from my round-2 PROBE2 and PROBE3: with the trigger disabled, the plan became Team, so the case now fails without the trigger. The builder's mutation (trigger dropped: 21/4) agrees. |
| **I4** (the marker's lock order was the reverse of the billing webhook's, so the two could deadlock and the set answered 500) | **Fixed** (root cause) | `api/src/platform/demo-firm/service.ts:48`: `pg_advisory_xact_lock(hashtext('plat_billing:' + id))` now comes before the firm-row lock. See the notes after this table. |
| **N3** (the m1 trigger can race a marker being set; ops-only path) | **Reason accepted** | No runtime route reprices a plan. Locking the plan row from the definer trigger would need a new write grant on `platform_plan` for `xr_wall_reader`. That widens a wall role for an ops-only race, which is not worth it. |
| PF-4s seeded-key list (`check_pf4s_system_signin.ts:313-314`) | Correct | This migration seeds `system/firm:edit` for the Platform Owner and the Platform Admin. DW4 compares the roles the database seeds against this list, and now passes 104/104. The line cites SA-2-40, the requirement for the Demo marker. |
| PR body `TYPECHECK_LINE` (round-1 N1) | Filled in | `pr-body.md:31`. |

**I4: why the fix is correct**
* **The key matches the other billing lock-takers.** It is the same string, built the same way, as `billing/webhook.ts:138`, `firm-lock/service.ts:58` and `firm-closure/closure.ts:109`. The id is lowercased (`service.ts:44`), which matches the uuid text that the other three use.
* **The new lock adds no inverted order.** I checked with grep: only those four places take `plat_billing:` (`api/src`), and all four take it first. PF-15b's `book`, `withdraw` and `applyDue` and PF-16's change never take it, so no path locks the firm row and then waits for billing's lock.
* **The plan-change lock is unchanged.** The marker still takes PF-16's `plan-change` lock only by trying (`pg_try_advisory_xact_lock`), so it never waits on it.

**I4: why the new two-session test proves the fix** (`check_pf118_demo_marker.ts:143-157`)
* **What the test does.** The second session plays the webhook in the webhook's order: billing's lock, then a subscription update, then (400 ms later) a firm-row update, then commit.
* **With the fix,** the marker waits at billing's lock, and the case answers 200.
* **Without the fix,** the marker takes the firm row and then waits for the subscription `FOR SHARE`. The second session's firm-row update then closes the cycle. PostgreSQL aborts one of the two, and either way the case fails:
  * if the second session is aborted, `whErr` is not empty;
  * if the marker is aborted, it answers 500.

  This is the same order as my round-2 PROBE4.
* **The test leaves no state behind.** It clears the marker afterwards, and it returns B to the free plan before it starts.

## New problems from the fixes
None found. The I3 setup restores the status and trial end even when `book()` throws, because the error is caught into `booked`. The new advisory lock adds one round trip, and it waits only while a billing sync for that firm is in flight.

## Journey test (reviewer role; API only, since part 1 has no screen)
Persona: our Platform Owner. Evidence: the suite's 26 HTTP and database journeys on its own 127.0.0.1 port.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Set and clear: 200 |
| Next step obvious | ½ | No screen yet; each 409 says what to do |
| Plain words | 1 | Every refusal on the console path has a code and a sentence |
| Feedback and state | 1 | `demo`, `reason` and `setAt` returned |
| Correct data | 1 | The write skew and the charge race stay closed, and the trial-path booking is refused by the database |
| Error recovery | 1 | I4 is closed: a marker set during a billing sync waits for it and then answers 200, never a 500 |
| Accessibility and screen sizes | ½ | Not applicable (no screen) |
| Speed | 1 | 8–25 ms per call; it waits only while a billing sync or a plan write is in flight |
| Visual quality | ½ | Not applicable (no screen) |
| Trust and sources | 1 | Who, when and why are recorded; the firm's trail stays neutral |

**Journey score: 9 / 10** (8.5 in round 2).

## Scorecard (screen-review D1–D20, BIC-01–BIC-20)
Not applicable: part 1 is schema and runtime with no screen. D17 and D20 stay with the founder.

## Questions (for the tech lead; not findings, because they are outside this diff, P-277)
1. **A 500 on the firm's own plan booking.** The builder's round-2 note says that a trial booking refused by the marker's trigger reaches PF-15b's `refusedBy` unmapped (`api/src/platform/entitlements/plan-booking.ts:186-194`). This comes from the round-1 trigger, not from this diff, and the guarantee still holds: a marked firm cannot get a paid plan. But a firm Owner who is on a trial, on a $0 plan and marked Demo, and who books a paid plan, gets a bare 500 instead of words.
   * Suggested backlog row: map `/platform_subscription_demo_paid/` in `refusedBy` to a 409 (for example `DEMO_FIRM`) with a sentence.
2. **Not checked by me:**
   * the API typecheck (CI runs it);
   * the I4 mutation run (the permission system refused the edit; the builder's record gives 25/1).

Reviewer: Approve 82612950ff38a5865b6639a56ee551b19e2663d2
