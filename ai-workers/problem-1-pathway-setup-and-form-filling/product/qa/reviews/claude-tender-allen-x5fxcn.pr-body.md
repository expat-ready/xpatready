qa: R1.57 QA-885b — keyed j_57 relays Stripe's payment events to the copy, as j_91 does (tests only)

**What and why.** Lead 43's ruling on #5483 (QA-885b). After #5539, keyed j_57 passes W4 on Stripe test mode, but W5 (card payment booked), W6's reason and W9 fail: nothing delivers Stripe's events to the runner's copy. No endpoint is registered in the test account, and the card poll runs hourly. In keyed mode, j_57 now starts `StripeRelay` before W4, as j_91 does:
* **What it lists:** the connected account's events (`account: J57_STRIPE_ACCOUNT`, so the Stripe-Account header) of the three payment types the Connect hook records (`checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`).
* **Which events:** this run's two invoices only, matched by `metadata.invoice_id`; the account is shared.
* **Where:** signed with the run's `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET` (walks-stripe exports it per run; the copy reads the same one) and POSTed to `/api/hooks/stripe-connect`.
* **Stopping:** in the finally at the end, with one last pass of at most 5 s; the log lists what it delivered.
* **The `account` field:** if Stripe leaves `account` out of a listed event, the relay sets it to J57_STRIPE_ACCOUNT, as a Connect delivery would, and says so in the log.

Fake and unkeyed modes are unchanged. `stripe-relay.ts` is unchanged; no app code.

**Plan.** One commit on `tests/journeys/j_57.ts` (c241e72f4), plus this body and the staged comment lines.

**Checks and results** (each command and its exit code):
* `npx eslint tests/journeys/j_57.ts`: exit 0.
* **Relay to a real copy:** an isolated copy (`isolated.sh rl57 4458`, dummy `sk_test_` key, a per-run Connect secret), and a `StripeRelay` set up as j_57 sets it, with `events.list` stubbed:
  * Signed with the run's secret, the event got **200** on `/api/hooks/stripe-connect`.
  * Signed with a wrong secret, it got **400**.
  * The other invoice's event was filtered out.
  * Listing used `{ stripeAccount }`.
* `J57_RAIL=fake` j_57 on an isolated copy (`isolated.sh j57 4457`): 27/29, exit 1. The 2 FAILs are the keyed-only lines (W1's Stripe read, W4's test mode), the same as the baseline.
* **Keyed walks-stripe on this head:** not possible from a branch. Both jobs run only on `refs/heads/main`, and the environment stripe-test is main only. A branch dispatch ends `skipped` (run 47686675351, on #5507). The keyed proof is the walks-stripe run on this PR's merge (`j_57.ts` is in its paths), then qa's re-walk of R1.57 keyed on main.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0 (Stripe test mode; no model call; the relay only lists events and posts to the runner's own copy).

**Risk:** low. Tests only, keyed mode only; the relay is stopped in a finally.

**How to revert:** revert this PR.

**Questions** (each with your recommendation): none. Merge on Approve; the walks-stripe run on the merge decides W5, W6 and W9.

**Done when:** walks-stripe's keyed j_57 gives W5, W6 and W9 PASS.

Duplicate check: #5483 (qa's verdict and Lead 43's QA-885b ruling); #5507 and #5539 (QA-885, merged). No open PR changes j_57.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxJpuNUq4JhVmiMnGH
