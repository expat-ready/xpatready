# R1.91 part 1, rebased: round 2 (diff only), commit ac97eed5338da55f67274255a0a59cf17ff39a38

**0 Important, 0 Nit, 0 Pre-existing.**

Scope: `git diff d096b0d9c ac97eed53` only (REVIEW.md §6.2). In code, that covers `stripe-setup.ts`, `tests/check_pf16_stripe_setup.ts` and `tests/journeys/stripe-relay.ts`. The records commit 876e2e4bd adds only the round-1 reports. Paths below start at `prototype/studio`. This is a money PR, so every Important must be fixed before Approve (REVIEW.md §5).

## What I ran (a scratch worktree at ac97eed53, no network, no port)
* `check_pf16_stripe_setup.ts`: **69 passed, 0 failed**.
* Mutations to `portalProblems`, one at a time, each restored before the next. The worktree was removed afterwards and the main tree is clean.

  | Check removed | Result |
  |---|---|
  | Customer update | 2 failed |
  | Cancel mode | 2 failed |
  | Card update | 1 failed |
  | Invoice history | 1 failed |
  | Deactivated | 1 failed |
  | "A missing setting is treated as fine" | 1 failed |

* I ran the relay's command line by hand:
  * With a live key it prints `relay: refused — a live key is refused: test-mode keys only` and exits 2.
  * With a bad `RELAY_SECRET` it prints `relay: refused — the relay's signing key is not a whsec_… value` and exits 2.
  * Neither prints a stack.
* The old wording "the set-up script runs on test-mode keys only" no longer appears anywhere in api, tests or web. The suite's live-key regex still matches the new wording.

## Round-1 findings

| Round 1 | Status | Evidence |
|---|---|---|
| **I1** (Important): the portal check is a partial copy of PORTAL_FEATURES | **Fixed, root cause** | `portalProblems` (`stripe-setup.ts:82-95`) now loops over every feature and key of `PORTAL_FEATURES`, so `customer_update` is compared, and a setting added there later is compared too. Deactivated is checked separately. Each check gets its own case, and each case must give exactly one named problem (`check_pf16_stripe_setup.ts:193-213`). Every mutation above goes red. The claim at `:13-14` now holds. |
| **Nit 1**: the relay's command line refuses with a raw stack and the set-up script's wording | **Fixed** | `stripe-relay.ts:160-162` catches the refusal and prints one line with exit 2. `keyProblem`'s wording no longer names the set-up script (`stripe-setup.ts:38`). |

## New findings in the diff
None.
* Strict equality against `PORTAL_FEATURES` is safe on real Stripe answers. Stripe returns every feature object with boolean `enabled` and a `mode` string, so a configuration made from these settings reads back with no problem. The first-run line in the suite shows this.
* A feature that is missing reads "not set", which is a conflict. That is the safe side for money code.

## Journey score
Round 1's report (`journey-test-reviewer-2026-12-02.md`, 8.5/10) had correct data and plain words at ½ because of I1 and Nit 1. Both are now fixed, and the walks above show it, so those two criteria would read 1 each. I did not run a new full journey test for a diff-only round.

Verdict: Approve ac97eed5338da55f67274255a0a59cf17ff39a38
