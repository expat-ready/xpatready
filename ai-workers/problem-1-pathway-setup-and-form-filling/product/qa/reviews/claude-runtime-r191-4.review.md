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

## Round 2 (diff only, P-277)

Commit reviewed: `3cb86366c00b481c6b130b9ff054acbc2b09a213`; read only `git diff 7a2cf286..3cb86366` (`tests/journeys/j_91.ts`). The keyed W12 still cannot run here (no Stripe key), so I read it against `tests/journeys/stripe-relay.ts` at 3cb86366.

0 Important, 1 Nit, 0 Pre-existing

### Earlier findings
* **I1 (the 5-minute sweep): fixed, root cause.** `j_91.ts:357-363` now waits 210 × 2 s (about 7 min) for the cancel line and its `email_sent` line. That covers the `*/5` cron step, pg-boss's cron check and the job pickup. The header (`j_91.ts:40-41`) and the check's own text name the sweep. The 60-minute job limit still leaves room. Left to do in the PR body, not the code: PR #5574's body still does not name the 5-minute sweep in Done when (round 1 asked for this). It is not a finding because it is outside the diff.
* **I2 (the relay proves nothing): fixed for the normal run, root cause.** `j_91.ts:338-339`: one `poll()` before the click delivers W7's and W8's updates and records their ids. `delivered` is a `Map<string, Delivery>` keyed by event id (`stripe-relay.ts:40,77`), so `new Set(delivered.keys())` is the right set. `j_91.ts:354` then accepts only an update id not in that set and answered 200. `j_91.ts:367` polls 5 times, 2 s apart, so repeat deliveries really reach the route before the "still one" read. One gap is left (Nit 4).
* **Nit 3 (confirm locator): fixed.** `j_91.ts:342`: `waitForURL` with a predicate gets a `URL`, and `u.toString() !== portalAt` works for a full page load and for a history-API change (Playwright resolves both). If Stripe shows the confirm step on the same page, the wait runs its full 45 s and the `.catch` lets it go on. By then the confirm is drawn, and `.last()` picks it because it comes after the first control in the page. That costs 45 s and is not a fault.

### New findings
4. **Nit: a failed pre-click poll is hidden, so I2's check can again pass on W7's update.** Bug class: test proves nothing when a step fails. Line `j_91.ts:338` calls `firmRelay.poll().catch(() => 0)`. If that pass throws (Stripe's event list fails), or if our route answers non-2xx to W7's event right then (`stripe-relay.ts:79-82` keeps that event for the next poll), then W7's id is missing from `before`. The wait at `:354` can then return it as "new". The polls at `:367` swallow errors in the same way, so the re-check can silently deliver nothing. **Fix:** do not swallow the pre-click poll's error. Also read the matched event from Stripe (`stripe.events.retrieve(updated.id)`) and require `data.object.cancel_at_period_end || data.object.cancel_at`. This is what round 1 asked for. `Delivery` holds no event body, so the read is needed. The re-check's catches can count failures and add the count to the check's details.

### Checked, no new fault
* `poll()` shares one pass between overlapping calls (`stripe-relay.ts:53-57`). The walk awaits every call, so no POST is sent twice.
* `firmRelay` stays narrowed at `:338` and `:367` (top level of the try block, no closure). `before` is built after the awaited poll.

Reviewer: Approve 3cb86366c00b481c6b130b9ff054acbc2b09a213
