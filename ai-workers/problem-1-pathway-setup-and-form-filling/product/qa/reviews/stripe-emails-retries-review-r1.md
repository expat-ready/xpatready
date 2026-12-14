# Review, round 1: STRIPE-EMAILS-RETRIES (branch claude/confident-carson-94jyij)

Head reviewed: `8bdf35e575d4d2977112e3ecc205ce93a4efc4ce` (diff `git diff origin/main...8bdf35e575`, 4 files). Reviewed against root `REVIEW.md` and `product/rules/review-judgement-rules.md`. This is not a screen (it changes a set-up script's checklist strings and their test), so there is no screen walk or journey score.

**0 Important, 2 Nit, 0 Pre-existing**

Risky PR (REVIEW.md §5)? It sits in the billing area, but it changes no money path. Only printed checklist strings change, and nothing in the app reads them. `setUpStripe` still returns the same `checklist` field, now built from `CHECKLIST`.

## What was checked

**1. Each line against the desk's dashboard read (14 Dec 2026, 06:5x IST, sandbox "Expat Ready" in test mode, no live account yet)**

| Evidence | Line (`api/src/platform/billing/stripe-setup.ts`) | Match |
|---|---|---|
| (1) Smart Retries ON in the sandbox, cards, "Retry up to 8 times within 2 weeks" | `SMART_RETRIES_LINE` :42: `Smart Retries ON for cards, "Retry up to 8 times within 2 weeks"; read 14 Dec 2026 (IST) in the sandbox (test mode) by the desk; live: not set yet` | yes (see Nit 2 on "not set yet") |
| (2) Five customer emails, all OFF and greyed out; "Settings that affect live integration are disabled, but can be edited in live mode." | `CUSTOMER_EMAILS` :41 (the five, in the evidence's order and words), `CUSTOMER_EMAILS_LINE` :43: `all OFF, greyed out in the sandbox (editable only in live mode)`. The full Stripe quote is in the doc comment at :39-40 | yes |
| (3) Upcoming renewal event: 7 days | `RENEWAL_EVENT_LINE` :44: `7 days before` | yes ("before" is how Stripe's setting works and is not a new value) |
| (4) Manage disputed payments: leave the subscription past-due | `DISPUTES_LINE` :45 | yes |
| Tax registrations: not read (no test key in the lane) | `TAX_LINE` :46 adds `registrations as they stand: not read (no Stripe test key in the lane, 14 Dec 2026)`. The rest of the line is main's text, unchanged | yes |
| Dated LAUNCH steps: all five emails ON in live, Smart Retries confirmed in live, tax registrations confirmed | `LAUNCH_LINES` :48-52, each `added 14 Dec 2026; at live activation` | yes |

No value is invented. The old line's "then pause or mark unpaid" was not in the desk's read, so the PR drops it and says so under Deviations. The "Stripe customer's address (the firm's billing email)" claim holds: `stripe.ts:111-112` creates the customer with the firm's `email`.

**2. Would the tests fail on a wrong line?** Yes. I ran `npx tsx tests/check_pf16_stripe_setup.ts` in a worktree at 8bdf35e575: **76 passed, 0 failed**. The live test-mode line was SKIPPED (no `STRIPE_TEST_SECRET_KEY`). I then made each mutation below and restored the files after every run. Each gave 75 passed, 1 failed, and the named check failed:
* the renewal event "7 days" changed to "3 days": the renewal/disputes check fails
* "leave the subscription past-due" changed to "cancel the subscription": the same check fails
* "failed bank debits" removed from `CUSTOMER_EMAILS`: the five-emails check fails
* "all OFF" changed to "all ON": the five-emails check fails
* `emailOf` made to mail `platform.subscription.synced`: the no-second-email check fails
* `"platform.invoice.payment_failed"` added to `SOURCE_ACTIONS`: the no-second-email check fails

The PR body's own two mutations are the same kind as these.

**3. The no-second-email test against webhook.ts and billing-emails.ts.** At this head, `webhook.ts` writes exactly two kinds of audit line: `platform.subscription.synced` / `move_refused` (:159) and `CANCEL_SET_ACTION` / `CANCEL_UNDONE_ACTION` (:170). A Stripe event of any type, `invoice.payment_failed` and a trial ending included, can produce only those lines. `emailOf` (`billing-emails.ts:59-68`) returns null for synced and move_refused. It mails only a cancel set, which is a cancel confirmation and none of Stripe's five emails. So the claim holds for today's code (see Nit 1 on how the test holds it).

**4. The PR body** (`product/qa/reviews/claude-confident-carson-94jyij.pr-body.md`) is accurate:
* the check count (76/0) and the skip reason match my run
* the five-versus-four emails deviation, the dropped "pause or mark unpaid" and the missing screenshots are each stated
* the tax line is stated as not read, and no new key is asked for (rule 80: no new account, key or purchase except by the founder)
* it carries a Done-when and a stop rule ("stop after 3 tries")
* `diff --stat` lists only the row's files (rule 12: every file in the diff belongs to the row)

## Findings

**Nit 1.** Bug class: weak test link.
* Where: `tests/check_pf16_stripe_setup.ts:226`.
* Problem: the no-second-email check uses its own hard-coded list of the webhook's actions (`["platform.subscription.synced", "platform.subscription.move_refused"]`). Nothing ties that list to `webhook.ts`. If the webhook later writes a new action that `emailOf` mails, and its name does not match `/payment|trial_will_end|invoice|renew|card_expir/`, the check still passes.
* Also: the check's name says the sweep "sends nothing for the webhook's lines", but the webhook's `CANCEL_SET_ACTION` line is mailed (a cancel confirmation). The comment at :223-225 says so; the name does not.
* `BILLING_EVENT_TYPES.includes("invoice.payment_failed")` reads the test relay's own list and proves nothing about the webhook.
* Fix (optional): export the webhook's action names (or read them from `webhook.ts`) and assert every one except `CANCEL_SET_ACTION` gives `emailOf(...) === null`. Change the name to "… sends none of Stripe's five for the webhook's lines".

**Nit 2.** Bug class: wording beyond the evidence.
* Where: `stripe-setup.ts:42`.
* Problem: "live: not set yet" reads as if a live setting exists but is off. The evidence says there is no live account yet.
* Fix (optional): "live: no live account yet (LAUNCH step below)".

## Questions (left-out work, REVIEW.md §1)
* The row's screenshot of each setting is still missing: the desk is to attach the sandbox screenshots on this PR, and the live ones at go-live. The PR body says so. The Lead should track it with the go-live checklist, together with the PR body's question on the LAUNCH steps.
* The tax registrations "as they stand" are still not read. That needs a Stripe test key in some lane, which is the founder's call.

Reviewer: Approve 8bdf35e575d4d2977112e3ecc205ce93a4efc4ce
