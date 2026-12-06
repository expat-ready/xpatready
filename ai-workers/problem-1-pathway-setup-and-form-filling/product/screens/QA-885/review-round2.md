# QA-885 review, round 2 (diff only, P-277)

QA-885 (R1.57, card payment of invoiced fees), branch `claude/determined-curie-b71pwj`.
Round 1 approved `1892a282b365800cfef98c53efeb56b9ffce300e` (`review-round1.md`). This round reads only
`git diff 1892a282b3..8b94b3e89ab7cdfdb6ad8cc4d141c1aea4cac8bc`, as root `REVIEW.md` §6 says. Commits `206bdea9d7` and
`d8c0e130d4` change records only (PR body, comments, round-1 reports, suite result). The code is in `8b94b3e89a`
(2 test files, +9 -4). The PR is still risky under §5 (money), and round 1 had no Important to carry forward.

**0 Important, 0 Nit, 0 Pre-existing**

## Round-1 findings, checked against the diff

### N1 (Nit, round 1): the QA-885 "fail" line passed on main as well. Answered.
* `prototype/studio/tests/check_fo7c_card_payments.ts:76-78`: the line is now named "fail (guard)". Its text says the refusal
  comes from the rails' strict input (a ZodError), and a comment says the pass line (`:70-71`) is the one that fails
  without the fix. That is the wording fix round 1 asked for.
* `:73`: `catch (e) { return e instanceof z.ZodError; }` replaces `catch { return true; }`. The test now imports
  `import { z } from "zod"` (`:19`), the same import as `api/src/client-money/card/rail.ts:9`.
* **Checked that the line passes for the right reason:**
  - **Same class:** only one copy of zod is installed (`studio/node_modules/zod`, 4.6.7; there is no
    `studio/api/node_modules/zod`). The test and `rail.ts` load the same module, so `instanceof` is not tricked by two
    copies of the class.
  - **What zod 4 throws:** a throwaway probe (deleted afterwards) parsed `HostedPaymentInput`, a `z.strictObject`
    (`rail.ts:33`), with an extra `payment_method_types` key. It threw an error with `instanceof z.ZodError === true`,
    `constructor.name === "ZodError"`, and an issue `unrecognized_keys: payment_method_types`. Both rails call
    `HostedPaymentInput.parse` before anything else (`rail.ts:138`, `stripe-rail.ts:56`). So the ZodError comes from the
    input check, and a `RailRefused` or a network error would now count as "not refused".
  - **The guard bites (mutation test):** I changed `HostedPaymentInput` to `z.object(` for one run and put it back
    afterwards (the working tree is clean). The guard line FAILED with `verdicts: [false ×8], sent: 4`, while the pass
    line still passed. Without the change: `57 passed, 0 failed`, exit 0, using the builder's command.
* Root cause or symptom: not a fix PR. The answer makes the test claim only what it proves, as asked.

### N2 (Nit, round 1): the chooser probe swallowed its timeout without saying so. Answered.
* `prototype/studio/tests/journeys/j_57.ts:84-85`: the comment now says the 8 s wait is a probe only, and that the
  `#cardNumber` fill (`:92`) is the wait the walk relies on and fails loudly. Code behaviour is unchanged, which is right
  for a wording Nit.

### Breaker m3 (Minor, round 1): j_57 could pass if the card-only limit stopped working. Partly answered, accepted.
* `j_57.ts:90`: when the chooser is found and clicked, the walk now prints
  `NOTE  QA-885: Checkout showed a payment method chooser; the walk opened Card (the page was not card-only)`.
  A walks-stripe log now shows the case that was silent before. The walk still goes green in that case, so this makes
  the problem visible but does not fail the walk. That is in proportion to a Minor, and turning it into a hard failure
  would be new scope for this row. No new finding.

## New findings in the diff

None. The two code hunks are a test-only import, a narrower catch, a renamed label, two comments and one log line. No
product code, schema, permission or CI file is touched.

## Journey score

Not given, for the same reason as round 1. The changed path (`payOnStripe`) runs only on keyed Stripe test mode, which
cannot run in this copy (no Stripe test keys; :4400 is off limits). The builder's unkeyed run (J57_RAIL=fake, 27/29, with
the two keyed-only lines failing as documented) does not reach it. The score belongs to the first walks-stripe run on
main after merge.

## Questions (left-out work, P-582)

* Unchanged from round 1: the keyed proof (j_57 W1 and W4 on Stripe test mode) is left to walks-stripe after merge. If
  that run prints the new `NOTE  QA-885` line, the card-only limit is not holding on Stripe and QA-885 should be
  reopened, even if the walk is green.

Reviewer: Approve 8b94b3e89ab7cdfdb6ad8cc4d141c1aea4cac8bc
