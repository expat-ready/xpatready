qa: R1.57 QA-885 — j_57 clicks Pay inside Stripe's card frame and always chooses CAD (tests only)

**What and why.** Lead 43 read the trace of walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47694796606 (on #5507's merge; answer on #5483). Two faults, both in the test:
1. **Pay:** Checkout now renders Pay inside the card-fields iframe (`elements-inner-habanero`, `iframe[name^="__privateStripeFrame"]`) as `BUTTON type=submit data-testid="payment-form-submit-button"`. The top-page `[data-testid=hosted-payment-submit-button]` counted 0, so W4 timed out on the click (`TimeoutError: locator.click: Timeout 30000ms exceeded.`).
2. **CAD:** the currency stayed USD. The page shows `$913.12`, not `US$`, so the old US$-triggered CAD branch never ran. The app books the PaymentIntent's own amount and currency (`card/stripe-rail.ts` intentOf), so USD fails W5 and W6.

`payOnStripe` in `tests/journeys/j_57.ts` now:
* **Pay:** finds it the way it finds the fields: on the page or in any Stripe frame, by `payment-form-submit-button` (with the old `hosted-payment-submit-button` as a fallback).
* **CAD:**
  * Always looks for `#currency-cad` (a visually hidden radio in the `elements-inner-currency-selector` frame), without the visible-only filter.
  * Checks it with force, or clicks its label, and proves it checked; otherwise W4 stops and names the cause.
  * Finds the card number again after the currency change, in case the card frame re-renders.

W4 (4242…) and W6 (4000 0000 0000 0002) both go through it. No app code; the workflow is unchanged.

**Plan.** One commit on `j_57.ts` (3a5a6ef56), plus this body and the staged comment lines.

**Checks and results** (each command and its exit code):
* `npx eslint tests/journeys/j_57.ts`: exit 0.
* **Local fixture built to the trace.**
  * The page: Pay only inside a habanero-like frame; a clipped `#currency-cad` radio with its label in a separate currency frame; `$913.12` on the page; frames loading 1 s late; a hidden duplicate card input; Link's box ticked and drawn hidden.
  * Pass case: CAD checked; card, expiry, CVC, Canada and `M5X 1A9` filled; Link unticked; Pay clicked inside the frame.
  * No Pay button: throws `QA-885: Stripe Checkout's Pay button was not found on the page or in any iframe[name^="__privateStripeFrame"] within 10 s`.
  * `#currency-cad` disabled: throws `QA-885: Checkout offers a currency choice and #currency-cad could not be checked; …`.
* `J57_RAIL=fake` j_57 on an isolated copy (`isolated.sh j57 4457`): 27/29, exit 1. The 2 FAILs are the keyed-only lines (W1's Stripe read, W4's test mode), the same as the baseline.
* **Keyed walks-stripe on this head:** not possible from a branch. Both jobs run only on `refs/heads/main`, and the environment stripe-test is main only (#5507: a branch dispatch ends `skipped`). The keyed proof is the walks-stripe run on this PR's merge.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0 (Stripe test mode; no model call; no new paid calls).

**Risk:** low: tests only; the fake rail path is unchanged.

**How to revert:** revert this PR.

**Questions** (each with your recommendation): none new. Merge on Approve; the walks-stripe run on the merge decides W4 (Lead 43 on #5507).

**Done when:** walks-stripe's j_57 passes W4 on main.

Duplicate check: #5507 (the frame-aware fields, merged), #5483 (qa's re-walk and Lead 43's trace reading). No open PR changes j_57.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxJpuNUq4JhVmiMnGH
