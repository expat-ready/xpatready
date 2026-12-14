# Review round 2: STRIPE-TEST-CLOCK (j_91 W13), head 8f4fff3cdefecac4a160be5f775bbe912d6af89a

0 Important, 3 Nit, 0 Pre-existing

This is a diff-only review under REVIEW.md §6: `git diff 49ededf3b3..8f4fff3cde` (5 files: j_91.ts, the evidence file, the module-card row, the PR body and the committed r1 review). I raise nothing outside that diff. This is not a risky PR (§5). There is no screen, so there is no journey score.

## What I ran
* The no-key path at 8f4fff3cde, on its own copy (rv_tc2, port 4694, never :4400), gave **4/4 passed, exit 0**. The **STRIPE-TEST-CLOCK W13 rule** reads "2 like it pass; 11 broken ones … each fail for its own reason". W13, W1–W10 and W12 were HELD by name. I stopped the copy afterwards.
* I did not run the builder's `next_payment_attempt` mutation myself. By reading, the new fail case "past_due with a retry still scheduled" expects `/still scheduled/`, and only the new check at `j_91.ts:157` emits that text. Removing the check therefore makes the case wrong and the rule line red, which is consistent with the reported 3/4, exit 1.
* I made no Stripe call. `TestClockCreateParams.customer` and `Invoice.next_payment_attempt` (`number | null`) exist in stripe@23.1.0 (`TestClocks.d.ts:100-102`, `Invoices.d.ts:337`). `invoices.retrieve` takes the invoice id the event recorded.

## Round 1 findings
1. **Important 1 (leaked customer; wrong stated reason): fixed, root cause.** The clock is now created with `customer: <the sign-up's own customer>` (`j_91.ts:~294-297`). The SQL repoint is gone, so W13 also runs on the app's real customer link. `tcCustomer` is set before the clock is made, and `cleanUp` deletes it (`j_91.ts:267`), so it is deleted even if Stripe refuses the attach. The header, the evidence file §2 and the PR body now give the package's own reason, quoted word for word.
2. **Important 2 ("after the last retry" not proven): fixed.** `final.nextAttempt` comes from the last attempted invoice's `next_payment_attempt` and must be `null` (`j_91.ts:157`). There is a new fail case. The EVIDENCE line and evidence §3 now say "no retry left" in so many words.
3. **Important 3 (W13 could starve W6–W12): fixed.** W13 now runs in the `finally`, after W6–W12 whatever their verdict, raced against one 15-minute limit (`j_91.ts:584-590`). Each advance is awaited up to 120 s, and six of them make 12 min, so the limit is reachable only on a slow day. W13's worst case is then 15 min plus the 60 s clean-up after R1.91's own steps (the whole job takes 6–15 min today), which is inside walk.mjs's 40-minute limit.
4. **Nits 1–3: fixed.** The PR body says six advances. Attempts are stamped with the clock time they were first seen at; the advance to day 24 + 2 h keeps a within-2-weeks retry inside the window, and the window bound is exact at 14 d. Each fail case names its expected problem.

The new Questions line in the PR body carries r1's questions forward.

## New in this diff (Nits, not blocking)
* **Nit 1: the 15-minute limit abandons the drive but does not stop it** (`j_91.ts:589`). *Bug class: orphaned async work.* `Promise.race` settles, and then `cleanUp` runs while `testClockDrive` keeps polling and advancing until its next Stripe call fails on the deleted clock. Nothing breaks: the late rejection is handled by the race, and the relay's last pass is harmless. **Fix:** set a `tcStopped` flag on the timeout and check it in `advance` and `settle`, so the drive stops itself before the clean-up.
* **Nit 2: the fallback `?? ev.created` mixes two clocks** (`j_91.ts:353`). *Bug class: unit mix-up.* A payment_failed first delivered after the last `stamp` (for example during the final `settle`) takes `Event.created`. If that is wall time (r1 Nit 2's open question), it sorts first and trips "attempts out of order", a false red on main. **Fix:** stamp anything unstamped with the final clock time (`t0 + 26 * DAY + 2 * 3_600`) instead of `ev.created`.
* **Nit 3: a retry still scheduled turns two ok lines red** (`j_91.ts:364`). *Bug class: overlapping checks.* The Smart Retries line filters on `/…attempt…/`, which also matches the new "next_payment_attempt set" problem, so an end-state problem also fails the Smart Retries line. **Fix:** narrow that regex, for example to `/payment_failed|attempt\(s\)|attempt_count|invoices|retry more/`.

## Questions
* **Attaching a customer with an open session.** Whether Stripe lets a clock attach a customer that already has an open (no-card trial) Checkout Session is unknown without the docs. The first run on main answers it. If refused, it fails by name inside the 15-minute try, and the clean-up deletes the customer. This adds to the PR body's three first-run questions.

Reviewer: Approve 8f4fff3cdefecac4a160be5f775bbe912d6af89a
