Title: evidence: STRIPE-EMAILS-RETRIES — Stripe's Billing settings recorded in stripe-setup.ts's checklist (read 14 Dec in the sandbox), with LAUNCH steps for the live account

No migration; no shared contract changed (stripe-setup.ts's checklist strings and its test, a module-card row file, this body).

## Explainer
What changed: `stripe-setup.ts` (the Stripe set-up script, R1.91 part 1) printed two checklist lines, Smart Retries and the tax registrations, with no state and no date. It now prints eight, each with what Stripe's dashboard shows, the mode and the date, from desk 5's read of the founder's signed-in dashboard on 14 Dec 2026 (06:5x IST; account "Expat Ready", a Stripe sandbox in test mode, banner "Verify your business": no live account yet): (1) Smart Retries ON for cards, "Retry up to 8 times within 2 weeks"; (2) the five customer emails (trial ending reminder 7 days before, upcoming renewals, expiring cards, failed card payments, failed bank debits) all OFF and greyed out: Stripe says "Settings that affect live integration are disabled, but can be edited in live mode"; (3) the upcoming renewal event: 7 days; (4) "Manage disputed payments": leave the subscription past-due; (5) tax registrations: not read (no Stripe test key in this lane). Then three dated LAUNCH steps for the live account: switch on all five customer emails, confirm Smart Retries in live, confirm the tax registrations.
Why: the vendor audit of 14 Dec (item 1, row STRIPE-EMAILS-RETRIES) and the founder's ask of 14 Dec 06:4x IST, "fix those real gaps … switch on those features, and test it". Switching the emails on is not possible before Stripe activates the live account, so the switch is a LAUNCH step, dated.
What could break: nothing in the app reads these lines; the script prints them (`CHECKLIST  …`) as before, now eight instead of two.

Who gets Stripe's emails: Stripe sends them to the Stripe customer's address (the firm's billing email), not to SA-4-53's Owner and Admin set that our own billing emails go to. Our emails (`emails/billing-emails.ts`) send only plan-change and cancel confirmations, none of Stripe's five, so nothing is sent twice (test below).

## What and why
BACKLOG row STRIPE-EMAILS-RETRIES (vendor-audit section, on `claude/answers-vendor-rows-1214`). Touch: `api/src/platform/billing/stripe-setup.ts` (checklist), `tests/check_pf16_stripe_setup.ts`, `api/src/platform/MODULE.rows/STRIPE-EMAILS-RETRIES.md`, this file. Dashboard settings: the desk read them; this lane cannot sign in (the founder's or desk's step).

## Plan
1. Exported lines in `stripe-setup.ts`: `SETTINGS_READ` (date, mode, who), `CUSTOMER_EMAILS` (the five), `SMART_RETRIES_LINE`, `CUSTOMER_EMAILS_LINE`, `RENEWAL_EVENT_LINE`, `DISPUTES_LINE`, `TAX_LINE`, `LAUNCH_LINES`, and `CHECKLIST` in that order; `setUpStripe` returns `CHECKLIST` (the run prints it).
2. Tests in `check_pf16_stripe_setup.ts`, one per line of the evidence, and a "no second email" test on `emailOf`.

## Done when; stop after 3 tries on any one failing check
Done when: the checklist matches the desk's evidence, the reviewer's Approve is staged on the current head, and the suites are green.
* The checklist matches the evidence: **STRIPE-EMAILS-RETRIES** checks in `tsx studio/tests/check_pf16_stripe_setup.ts`: the run's checklist is the eight lines in order; Smart Retries ON, cards, up to 8 times within 2 weeks, read in the sandbox 14 Dec 2026, no live account yet; the five emails named, all OFF and greyed out, sent to the Stripe customer's address; the renewal event 7 days and disputes past-due; tax registrations not read; three dated LAUNCH steps.
* No second email: **STRIPE-EMAILS-RETRIES no second email**: every audit action `webhook.ts` writes, read from the file (for any Stripe event it reads: `invoice.payment_failed`, a trial ending, a renewal), is exactly synced, move_refused, cancel_set and cancel_undone; only cancel_set (our own cancel confirmation) is mailed; no action our sweep mails is a payment, invoice, renewal, trial, card or debit event.
* Suites green: the PR's checks.

Mutation: stripe-setup.ts "Retry up to 8 times" -> "Retry up to 6 times" -> "STRIPE-EMAILS-RETRIES Smart Retries: ON, cards, up to 8 times …" fails (exit 1)
Mutation: billing-emails.ts emailOf mails "platform.subscription.synced" -> "STRIPE-EMAILS-RETRIES no second email" fails (exit 1)
Mutation: billing-emails.ts emailOf mails "platform.subscription.move_refused" -> "STRIPE-EMAILS-RETRIES no second email" fails (exit 1)
Mutation: webhook.ts a new audit call with `action: SOME_ACTION` -> "STRIPE-EMAILS-RETRIES no second email" fails (exit 1)

## Checks
* `tsx studio/tests/check_pf16_stripe_setup.ts`: 76 passed, 0 failed (exit 0); the live (test mode) line SKIPPED by name: no STRIPE_TEST_SECRET_KEY in this lane (the GitHub Actions job runs it).
* Each mutation above: 75 passed, 1 failed (exit 1), file restored. After the round 1 and round 2 Nit fixes: 76 passed, 0 failed.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `module-cards.py`: exit 0.
* No walk at 1440 px: no screen shows these lines (a set-up script's printout).

## Review findings, each answered once
* Reviewer round 1 (Opus) on 8bdf35e575, Approve, 0 Important, 2 Nit (`product/qa/reviews/stripe-emails-retries-review-r1.md`; it re-ran the suite and 6 mutations of its own, each caught). Nit 1 (the no-second-email test kept its own copy of the webhook's actions and overclaimed): fixed, the test reads every `action:` of `webhook.ts`'s audit calls and asserts only the firm's own cancel is mailed; mutation below. Nit 2 ("live: not set yet" read as an existing live setting): fixed, "live: no live account yet (LAUNCH step below)". Its questions (screenshots; a test key to read the tax registrations) are under Deviations and Questions.
* Reviewer round 2 on 969a42d1d1, Approve, 0 Important, 2 Nit (`stripe-emails-retries-review-r2.md`). Nit 1 (the action parser skipped any constant other than CANCEL_*: a webhook call with `action: SOME_ACTION` mailing a plan change passed): fixed, any other constant, or an expression with no action, is listed as `unknown …` and fails the exact-set check; mutation below. Nit 2 ("live not set" left in Done when): fixed. Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).

## Deviations and interpretations (said, not silent)
* The row names four emails; the dashboard shows five (failed bank debits too): all five are recorded and in the LAUNCH step, per the desk's evidence.
* The old line's "then pause or mark unpaid" (what happens after the last retry) was not in the desk's read: dropped, not guessed; the LAUNCH step confirms Smart Retries in live.
* Screenshots: the row asks for a screenshot of each setting; this lane cannot sign in, and the desk's read is the evidence here. For the desk: attach the sandbox screenshots on this PR, and the live ones at go-live.
* Tax registrations "as they stand": not read; no Stripe test key in this cloud lane (`STRIPE_TEST_SECRET_KEY` unset). Reading them needs that key (GET /v1/tax/registrations); a new key is the founder's.

## Questions
* For the tech lead: the go-live date is not known (live account not activated), so the LAUNCH steps are dated by when they were added (14 Dec 2026) and "at live activation, before the first live charge". Recommendation: the go-live checklist carries them by name.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no Smart Retries or Stripe customer-email row; R1.91-3 is our own plan-change and cancel email), open PRs (none touching stripe-setup.ts), main's code at ceed1f1e7 (`stripe-setup.ts` two undated lines) and qa/BUGS.md (none); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 20% of this session.
On the demo: nothing to see (a set-up script's printout).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/STRIPE-EMAILS-RETRIES.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWtctMumvcKh7u2KM
