# PR comments: STRIPE-EMAILS-RETRIES (branch claude/confident-carson-94jyij)

Reviewer: Approve 8bdf35e575d4d2977112e3ecc205ce93a4efc4ce (round 1, Opus; stripe-emails-retries-review-r1.md)
Reviewer: Approve 969a42d1d1824fa0afba6d08d0a632da63e5a15a (round 2, Opus; stripe-emails-retries-review-r2.md)
Fresh reviewer: Approve 44edfa56a89e3fc0767e251ecd9cb162797ce442 (whole head, REVIEW.md §6; full review below)

Builder: the fresh reviewer's two Nits are left open, not fixed on this head (a fix would need a fourth round). For the tech lead, recommendation: a follow-up line in this row's go-live work — Nit 1, change "our emails send none of them" to "our billing emails (emails/billing-emails.ts) send none of them" and decide whether exit-notices.ts's day-0 on-hold notice should go out next to Stripe's last failed-payment email once live emails are on (a founder question); Nit 2, mark the dashboard menu paths "(path not read)".

Builder checks on 44edfa56a8 (after the PR body was last written): `tsx tests/check_pf16_stripe_setup.ts` 76 passed, 0 failed (the live test-mode line SKIPPED: no STRIPE_TEST_SECRET_KEY); `typecheck.mjs` PASS, no new type errors (api 15 known, web 0); `graph.mjs --check` exit 0; `count-any.mjs` 413, the same as the base; `pr-body-check.py` PASS. `run-suites.sh --changed` picks the smoke set plus this suite (select-suites.mjs --direct: no other suite reads the changed files); the smoke set did not finish within this lane's 15-minute limit (exit 124, nothing failed before it stopped), so the PR's pr-suites check runs it (/next §4).

---

# Review, fresh reviewer (whole head, REVIEW.md §6): STRIPE-EMAILS-RETRIES (branch claude/confident-carson-94jyij)

Head reviewed: `44edfa56a89e3fc0767e251ecd9cb162797ce442`. I reviewed the whole diff, `git diff origin/main...44edfa56a8` (6 files). I judged it against root `REVIEW.md` and `product/rules/review-judgement-rules.md`, with no earlier round of my own; I read r1 and r2 only to avoid repeating their findings. This is not a screen, so there is no screen walk and no journey score.

**0 Important, 2 Nit, 0 Pre-existing**

Risky PR (REVIEW.md §5)? No. It is in the billing area but changes no money path. Only printed checklist strings change (`stripe-setup.ts:36-53`). `setUpStripe` returns them as before (`:130`), the CLI prints them (`:210`), and nothing in the app reads them.

## What was checked

**1. The lines against the desk's evidence (14 Dec 2026, sandbox "Expat Ready", test mode, no live account).**
* (1) Smart Retries: `SMART_RETRIES_LINE` `:42` says ON, cards, "Retry up to 8 times within 2 weeks", read in the sandbox, and "no live account yet". This matches.
* (2) The five customer emails: `CUSTOMER_EMAILS` `:41` names all five in the evidence's words. `:43` says "all OFF, greyed out … editable only in live mode", and Stripe's quote is in the comment at `:39-40`. This matches.
* (3) The renewal event: 7 days (`:44`). This matches.
* (4) Disputed payments: past-due (`:45`). This matches.
* Tax registrations: `:46` says they were not read because the lane has no test key. This matches, and no key is asked for (rule 80: no new account, key or purchase except by the founder).
* The three LAUNCH lines (`:48-52`) are dated and cover exactly the three steps required.
* No value is invented. Dropping the unread "then pause or mark unpaid" is stated under Deviations. The recipient claim holds: `stripe.ts:111-112` creates the Stripe customer with the firm's email.

**2. Do the tests fail on a wrong line?** Yes. I ran `npx tsx tests/check_pf16_stripe_setup.ts` in a scratch worktree at the head: **76 passed, 0 failed**. The live (test mode) line was skipped because there is no `STRIPE_TEST_SECRET_KEY`. Then I ran my own mutations, restoring the files after each one:

| Mutation | Result |
|---|---|
| Date changed to 13 Dec | 73 passed, 3 failed |
| "in the sandbox (test mode)" changed to "in live mode" | 73 passed, 3 failed |
| Renewal and disputes lines swapped in `CHECKLIST` | 75 passed, 1 failed |
| `setUpStripe` returns the old two lines | 75 passed, 1 failed |
| `webhook.ts:159` writes `platform.plan.changed` instead of `synced` | 75 passed, 1 failed (no-second-email check) |
| `emailOf` also mails `CANCEL_UNDONE_ACTION` | 75 passed, 1 failed (no-second-email check) |
| Control: the same text written inline, not through `SETTINGS_READ` | 76 passed, 0 failed (the test checks the text, not how it is built) |

**3. Is the no-second-email test sound against `webhook.ts` and `emails/billing-emails.ts`?** Yes, within its stated scope, which is our billing-emails sweep.
* `webhook.ts` writes audit lines only at `:159` (synced or move_refused) and `:170` (`CANCEL_SET_ACTION` or `CANCEL_UNDONE_ACTION`). Any Stripe event, including `invoice.payment_failed` and a trial ending, can produce only those lines.
* The sweep reads only `SOURCE_ACTIONS` (`billing-emails.ts:49`, `:93`). `emailOf` (`:59-68`) mails `CANCEL_SET_ACTION` and nothing else from the webhook.
* The parser now fails by name on an unknown constant or an expression with no action in it. This is r2 Nit 1, fixed in this head.

**4. The PR body** (`claude-confident-carson-94jyij.pr-body.md`) is accurate:
* the eight lines and their order
* the evidence and the four deviations (five emails rather than four, the dropped retry tail, no screenshots, tax not read)
* the counts, which match my run
* the mutations, the same kind as mine
* r1 and r2 answered once each, with r2 Nit 2's "no live account yet" now in Done when

It carries a Done when and a stop rule. `diff --stat` holds only the row's files plus the two earlier review records (rule 12: every file in the diff belongs to the row).

## Findings

**Nit 1. Bug class: claim wider than its test.**
* Where: `stripe-setup.ts:43`, the end of `CUSTOMER_EMAILS_LINE`: "our emails send none of them".
* Problem: the test and the header comment (`:19-20`) prove this only for `emails/billing-emails.ts`. The app has a second sender, `exit-notices.ts`. When Stripe moves a subscription to `unpaid` or `paused` after the last retry, `webhook.ts:40` maps it to PAYMENT_HOLD, and the exit notices send their day-0 "subscription is on hold … add a card or pay the open invoice" email. That email goes to the billing email and the Owners and Admins (`exit-notices.ts:74`, `:99-104`).
* Effect: once the live customer emails are switched on, the firm's billing address gets Stripe's last failed-payment email and our hold notice about the same failure. They are not the same email, so the line is not false, but "our emails" covers more than was checked.
* Fix: change the wording to "our billing emails (emails/billing-emails.ts) send none of them". The overlap at launch is listed under Questions.

**Nit 2. Bug class: wording beyond the evidence.**
* Where: `stripe-setup.ts:43-45`.
* Problem: the menu paths "Dashboard › Billing › Customer emails", "› Upcoming renewal events" and "› Manage disputed payments" are not in the desk's read. The evidence names the settings, not where they sit in the menus.
* Fix (optional): drop the path segments or mark them "(path not read)". The values themselves are correct.

## Questions (left-out work, REVIEW.md §1)
* **The hold notice next to Stripe's failed-payment email (Nit 1).** Once the five emails are on in live, decide whether the hold notice and Stripe's final failed-payment email should both go to the billing address. This is a LAUNCH-step decision for the Lead and founder, not this PR.
* **Open from r1, unchanged:**
  * the screenshots of each setting (sandbox now, live at go-live)
  * the tax registrations, which need a test key (the founder's decision)
  * where the LAUNCH lines go in the go-live checklist

Fresh reviewer: Approve 44edfa56a89e3fc0767e251ecd9cb162797ce442
