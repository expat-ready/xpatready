# Review: claude/runtime-r191-4 (R1.91-4, QA-878), round 1

Commit reviewed: `7a2cf286c14087e2cef6f5b0082477414e2e6a46` (diff `origin/main...7a2cf286`). Independent reviewer; root `REVIEW.md` applies. Not a risky PR in REVIEW.md §5's sense (tests only; no money moves, test mode, US$0).

2 Important, 1 Nit, 0 Pre-existing

## Ran
* Unkeyed walk on an isolated copy (`isolated.sh j91rv 4692`, shared DB :54329, never :4400): 3/3, exit 0; HELD line names W1–W10, W12. Nothing unkeyed is broken.
* Keyed W12 could not run here (no Stripe key in a cloud lane). It was reviewed by reading it against the app code below.

## Checked and correct
* The cancel read-back `cancel_at_period_end || !!cancel_at` matches `api/src/platform/billing/stripe.ts:55` and `plan-change/stripe-plan-change.ts:26`.
* The email key `'billing-email:' || id` (uuid text, lower case) matches `sentKey` and `EMAIL_SENT_ACTION` (`emails/billing-emails.ts:34,50`).
* The expected date: for a TRIAL with a cancel set, `datesLine` uses `trialEndsAt` (`web/.../billing-contract.ts:63-64`). W7 already proved Stripe's trial end is unchanged. `day()` is en-GB in the browser's zone, and the walk formats its expected text in the same browser, so the zones agree.
* The relay's `types` include `customer.subscription.updated` (`j_91.ts:262`).
* Typing: `firmSub` and `firmRelay` stay narrowed after they are assigned at the top level of the try block (`j_91.ts:261,263`; no closure). `trialEnd ?? 0` is safe.

## Findings

1. **Important: the cancel email arrives only by the 5-minute sweep, but W12 waits 30 s.** Bug class: timing assumption (fails while the app is right). `j_91.ts:351-355` polls 60 × 500 ms for `emails === "1"`. A cancel made in Stripe's portal is emailed only by the sweep on PF-14's runner (PF-14 = the background job runner), cron `*/5 * * * *` (`emails/billing-emails.ts:6-7,33,243-244`). Only plan changes call `sendFor` at once (`plan-change/service.ts:142`); `webhook.ts` does not. So the "sent once" line fails on most keyed runs. **Fix:** wait for the cancel line as now. Then wait up to about 6.5 min (the cron step plus pg-boss's cron poll) for its `email_sent` line, and say that wait in the header. The 60-minute job limit in `walks-stripe.yml:76` leaves room. Name the 5-minute sweep in the PR's Done when.

2. **Important: the relay checks do not prove what they say.** Bug class: test proves nothing. `firmRelay` is never `start()`ed, so it polls only inside `waitFor`. In `j_91.ts:348`, the first pass delivers W7's and W8's `customer.subscription.updated` events as well as the cancel's own event. `waitFor` then returns the first matching delivery, which is W7's (`stripe-relay.ts:112-115`). So "the relay delivers the cancel's update" is never checked. Because `refresh` reads Stripe live, W7's late event alone can write the cancel line. In the 5 s re-check (`j_91.ts:357-360`) nothing polls, so "any later delivery adds nothing" is not exercised. **Fix:**
   * Before the click, take the set of delivered ids. Wait for a new `updated` delivery whose event has `cancel_at_period_end` (or `cancel_at`) set; `Delivery` would need the event, or the walk reads the event from Stripe by id.
   * Run `await firmRelay.poll()` (or `start()`) before and during the 5 s re-check, so repeat deliveries really happen.

3. **Nit: the confirm locator can pick the first control again.** Bug class: navigation race. `j_91.ts:338-339`: if Stripe's first "Cancel …" control is a button, `getByRole("button", { name: CANCEL }).last()` can resolve to that same control before the confirm page loads. The confirm is then never clicked, and the 60 s read-back loop fails with a misleading message. **Fix:** wait for the confirm step first (for example `p.waitForURL(/\/cancel/)`, or for the first control to detach), then pick the button. With that fix, the word regex and `.last()` are reasonable for Stripe's portal ("Cancel subscription" / "Cancel trial" link, then a confirm button of the same words).

## Questions (left-out work, P-582)
* None beyond the PR's own question to the tech lead about widening the portal words.

Reviewer: Changes 7a2cf286c14087e2cef6f5b0082477414e2e6a46
