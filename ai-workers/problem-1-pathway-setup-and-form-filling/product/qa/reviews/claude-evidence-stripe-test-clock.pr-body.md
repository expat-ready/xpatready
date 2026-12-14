Title: evidence: STRIPE-TEST-CLOCK — j_91 W13 drives Smart Retries and the dunning states on a Stripe test clock (main only), with the evidence of what test mode proves

No migration; no app code changed (a journey step, its rule's cases, an evidence file, a module-card row, this body).

## Explainer
What changed: journey j_91 (Plans and billing on Stripe test mode) gains step W13. On a Stripe test clock it walks one firm's subscription through what happens when its card fails: the 7-day renewal notice event, the trial-ending event 3 days before the trial ends, the first failed payment at the trial's end (test card 4000000000000341), Smart Retries' further attempts within 2 weeks, and the state after the last retry. Each event is replayed into our webhook and its receipt read back, and our firm's billing status is checked at each stage (Overdue after the first failure, then the mapped end state). Every event id is printed as an EVIDENCE line. A new evidence file says which parts test mode proves and which only live mode can, with one dated launch check.
Why: the founder's ask of 14 Dec 07:2x IST ("test them the way Stripe intends without the live account"), narrowed by Lead 8 on 14 Dec: the customer emails cannot be switched on in a sandbox (greyed out, live mode only), so the test proves Smart Retries and the dunning states via test clocks, and the emails go on the launch checklist. It runs on main only (walks-stripe.yml, the stripe-test environment's key); no environment or key change by agents.
What could break: nothing in the app changes. The keyed walk on main takes longer (one more sign-up, six clock advances, each awaited up to 2 minutes, all of W13 within one 15-minute limit after W6–W12; walk.mjs's limit is 40 minutes) and makes one test clock attached to that firm's own Stripe customer; the clock and the customer are deleted at the end (US$0).

## What and why
New row STRIPE-TEST-CLOCK (Lead 8's ruling, 14 Dec; not yet a BACKLOG line: for the Lead to add). Touch: `prototype/studio/tests/journeys/j_91.ts` (W13, its rule and cases, the sign-up made a helper for W6 and W13), `product/evidence/stripe-test-clock-2026-12-14.md`, `prototype/studio/api/src/platform/MODULE.rows/STRIPE-TEST-CLOCK.md`, this file. Not touched: `stripe-setup.ts` (the open STRIPE-EMAILS-RETRIES PR holds it), any workflow file (walks-stripe.yml already walks j_91 on main when j_91.ts changes).

## Plan
1. W13 in j_91, keyed only (J91_KEYED=1 on main): a second firm by the sign-up door; a test clock attached to the firm's own Stripe customer (made by the sign-up, metadata firm_id) with `pm_card_chargeCustomerFail` as its default; a 10-day trial on a W3 monthly price; the relay for this customer's events; the clock to day 4, 8, 10 + 2 h, 17, 24 + 2 h, 26 + 2 h; each event's receipt read back; each failed attempt stamped with the clock time it was first seen at; Stripe's and our states and the invoice's next_payment_attempt read; `dunningProblems` judges the record. It runs after W6–W12, whatever their verdict, within one 15-minute limit; then the clean-up deletes the clock and the customer.
2. `dunningProblems` and its cases on recorded shapes, run keyed or not (as W10's rule): 4 good runs pass, 12 broken ones each fail for their own reason.
3. The evidence file: Stripe's docs not reachable here (said, nothing from memory); the package's own docs quoted; proven in test mode vs only in live; one dated launch check.

## Done when; stop after 3 tries on any one failing check
Done when: on main, walks-stripe.yml's j_91 run shows the three W13 checks PASS with their EVIDENCE lines (event ids copied into the evidence file by a follow-up records change), the reviewer's Approve is staged on this PR's head, and the PR's suites are green.
* Before merge (here, no key): **STRIPE-TEST-CLOCK W13 rule** in `tsx studio/tests/journeys/j_91.ts` (no key): PASS; the keyed lines HELD by name.
* After merge (main, key): **STRIPE-TEST-CLOCK W13** ×3: the upcoming and trial-ending events matched to the firm; attempt 1 plus at least one Smart Retry on one invoice within 2 weeks, each stored once; past_due → OVERDUE (firm Active), then ours as webhook.ts maps Stripe's end state. A red run is a finding, fixed in a new PR (stop after 3 tries).

Mutation: j_91.ts dunningProblems "f.length < 2" -> "f.length < 1" -> "STRIPE-TEST-CLOCK W13 rule (no Stripe call)" fails (3/4, exit 1)
Mutation: j_91.ts dunningProblems the next_payment_attempt check removed -> "STRIPE-TEST-CLOCK W13 rule (no Stripe call)" fails (3/4, exit 1)

## Checks
* `zsh studio/tools/isolated.sh evidence_tc 4693 start --ttl 30 PLATFORM_IDENTITY=local && tsx studio/tests/journeys/j_91.ts evidence_tc 4693` (no key): 4/4 passed, exit 0 (W10 rule, W13 rule, W11 pass and fail); W13 and W1–W10, W12 HELD by name, before and after the round 1, round 2 and fresh-review fixes (the rule: 4 good runs pass, 12 broken fail). Stopped after.
* `npx eslint tests/journeys/j_91.ts`: exit 0.
* Each mutation above: 3/4, exit 1; file restored.
* `typecheck.mjs`: PASS, no new type errors (api 15 known, web 0). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Not run here: the keyed W13 (no key in a lane, by design: it runs on main after merge); `run-suites.sh --changed` beyond j_91 (the PR's check runs it).
* No walk at 1440 px: W13 has no screen (Stripe's clock and our webhook).

## Review findings, each answered once
* Reviewer round 1 (Opus) on 49ededf3b3, Changes: 3 Important, 3 Nit (`stripe-test-clock-review-r1.md`). I1 (a second customer leaked each run, and "a clock holds only customers made on it" is wrong: `TestClockCreateParams.customer` attaches an existing one): fixed, the clock is attached to the sign-up's own customer, no row is changed, and the clean-up deletes the clock and the customer. I2 ("after the last retry" not proven: past_due with a retry still scheduled passed): fixed, the invoice's `next_payment_attempt` must be null; fail case "past_due with a retry still scheduled". I3 (W13 before W6–W12 could starve R1.91's proof under walk.mjs's 40 minutes): fixed, W13 runs after W12 in the finally, within one 15-minute limit, advances awaited up to 2 minutes each. Nit 1 (nine advances): fixed, six. Nit 2 (Event.created's clock undocumented): fixed, each attempt stamped with the clock time it was first seen at (an upper bound; advances to 24 + 2 h so an attempt within 2 weeks is stamped within it). Nit 3 (fail cases matched any problem): fixed, each names its expected problem. Its questions are under Questions.
* Reviewer round 2 on 8f4fff3cde, Approve, 0 Important, 3 Nit (`stripe-test-clock-review-r2.md`). Nit 1 (the abandoned drive ran on after the 15-minute limit): fixed, a stop flag checked by each advance and wait. Nit 2 (a late attempt fell back to Event.created, mixing two clocks, and could falsely trip "out of order"): fixed, it takes the last advance's clock time. Nit 3 (a retry still scheduled also turned the Smart Retries line red): fixed, that line's filter no longer matches next_payment_attempt. Its question (a clock on a customer with an open Checkout Session) is answered by the first run on main: a refusal fails W13 by name and the clean-up deletes the customer. Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).
* Fresh reviewer round 1 on 4000eb1745, Changes, 1 Important, 2 Nit (`stripe-test-clock-review-fresh.md`). I-1 (this body still said the firm's row is pointed at the clock's customer "(a direct update)", none since round 1): fixed, the Deviations line now says the clock is attached to the sign-up's own customer. Nit 1 (Stripe "active" with the invoice uncollectible, a valid end setting per webhook.ts, would fail falsely): fixed, accepted when ours is ACTIVE; a pass case and a fail case. Nit 2 (invoice.upcoming looked for only after day 4): fixed, looked for again after day 8. Its questions (the account's end-of-retries setting is not recorded; a day-24 retry listed late would be stamped day 26) are for the tech lead; the first run's EVIDENCE lines show both.

## Deviations and interpretations (said, not silent)
* Stripe's docs (docs.stripe.com) were refused by this lane's network: the official test method, whether test-mode emails go to verified team members, and the email preview are "not known" in the evidence file, not guessed. The library's own type docs (stripe@23.1.0) are quoted instead.
* The founder named `customer.source.expiring` or `payment_method.card_automatically_updated` for the expiring card: the first "won't occur" with the PaymentMethod API (package docs), the second is not an event in stripe@23.1.0, and `payment_method.automatically_updated` is network-driven. Not driven: HELD by name, and on the launch check.
* `pm_card_chargeCustomerFail` as the test PaymentMethod for 4000000000000341: the name is not verified (docs not reachable); a wrong name fails W13's first check by name on main (try 1 of 3).
* The test clock is attached to an existing customer (the sign-up's own; `TestClockCreateParams.customer`) rather than one made on the clock: no row is changed. Whether Stripe allows it for a customer with an open Checkout Session is answered by the first run on main (a refusal fails W13 by name; the clean-up deletes the customer).
* The launch check's way (one internal live subscription with a team member's address) is my recommendation, for the tech lead.

## Questions
* For the tech lead: add STRIPE-TEST-CLOCK to BACKLOG (vendor-audit section) and the launch check to the go-live checklist; recommendation: one line each, citing the evidence file.
* For the tech lead: the first keyed run on main also answers three things the docs would have (reviewer r1): whether invoice.upcoming fires before a trial's end on a clock, whether Smart Retries runs on a clock, and whether `pm_card_chargeCustomerFail` is the right test card name. The LAUNCH lines this file cites are in the open STRIPE-EMAILS-RETRIES PR until it merges.
* For the tech lead: Stripe's docs need a session that can reach docs.stripe.com (the repository's "xpatready" environment allows it; this session could not move to it). Recommendation: one desk or Mac read of the three questions in the evidence file §1, then the file updated.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no test-clock or dunning-drive row), open PRs (STRIPE-EMAILS-RETRIES on claude/confident-carson-94jyij touches stripe-setup.ts, not j_91), main's code at ceed1f1e7 (`testClocks`: none) and qa/BUGS.md (none); none.
Docs read: stripe@23.1.0 TestHelpers.TestClocks, Events (trial_will_end, invoice.upcoming, invoice.payment_failed, customer.source.expiring, payment_method.automatically_updated) and Invoices (attempt_count, attempted) (the package's own docs, node_modules/stripe/esm/resources/*.d.ts; docs.stripe.com not reachable from this lane).
Cost: US$0 (no model call; live AI off; Stripe test mode). Context share: about 45% of this session.
On the demo: nothing to see (a walk step on main).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/STRIPE-TEST-CLOCK.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWtctMumvcKh7u2KM
