# Review, round 2 (diff only): STRIPE-EMAILS-RETRIES (branch claude/confident-carson-94jyij)

Head reviewed: `969a42d1d1824fa0afba6d08d0a632da63e5a15a`. I read only `git diff 8bdf35e575..969a42d1d1`, which touches 4 files: the test, `stripe-setup.ts`, the PR body, and the round 1 review file (REVIEW.md §6.2).

**0 Important, 2 Nit, 0 Pre-existing**

## The round 1 findings

* **r1 Nit 1 (weak test link): fixed.** The test now reads `webhook.ts` itself (`tests/check_pf16_stripe_setup.ts:228-233`):
  * It reads each `action: …, entity:` of the webhook's audit calls.
  * It requires the set of those actions to be exactly synced, move_refused, cancel_set and cancel_undone.
  * It asserts that only `CANCEL_SET_ACTION` is mailed.
  * Its `SOURCE_ACTIONS` pattern is wider than in round 1.
  * The name no longer overclaims.
  * The constant values match `emails/actions.ts`.

  I ran the test at 969a42d1d1: **76 passed, 0 failed**. Each of the following mutations gave 75 passed, 1 failed, with the no-second-email check failing:
  * `emailOf` mails `move_refused` (the PR body's new mutation)
  * the webhook writes the literal `platform.plan.changed`
  * the webhook's move_refused literal is replaced by a constant
* **r1 Nit 2 (wording beyond the evidence): fixed.** `stripe-setup.ts:42` now reads "live: no live account yet (LAUNCH step below)", and the test pins that wording (:136).
* **The round 1 file** as committed is byte-identical to the one I wrote.

## New findings (in this diff)

**Nit 1. Bug class: silent skip in a parser.**
* Where: `tests/check_pf16_stripe_setup.ts:230`.
* Problem: an `action:` expression whose only content is a constant other than `CANCEL_*` yields no entry at all. It does not yield `unknown …`. I added a new webhook audit call `action: SOME_ACTION` (`SOME_ACTION = "platform.plan.changed"`, a mailed action) and the check still passed (76 passed, 0 failed). The `unknown ${id}` fallback only fires for unknown `CANCEL_*` names.
* No bug in today's code: the webhook's current actions are all caught.
* Fix: when an expression yields no match, push `unknown ${expr}`, or match any identifier, so the exact-set check fails.

**Nit 2. Bug class: stale record.**
* Where: the PR body's Done-when, first bullet (`claude-confident-carson-94jyij.pr-body.md:21`).
* Problem: it still says "live not set", which r1 Nit 2's fix made stale.
* Fix: "no live account yet".

The PR body's review section is otherwise accurate: the round 1 verdict, the counts, both fixes, and where the questions went.

Reviewer: Approve 969a42d1d1824fa0afba6d08d0a632da63e5a15a
