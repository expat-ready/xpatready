Title: evidence: STRIPE-TEST-CLOCK — j_91 W13 drives Smart Retries and the dunning states on a Stripe test clock (main only), with the evidence of what test mode proves

No migration; no app code changed (a journey step, its rule's cases, an evidence file, a module-card row, this body).

## Explainer
What changed: journey j_91 (Plans and billing on Stripe test mode) gains step W13. On a Stripe test clock it walks one firm's subscription through what happens when its card fails: the 7-day renewal notice event, the trial-ending event 3 days before the trial ends, the first failed payment at the trial's end (test card 4000000000000341), Smart Retries' further attempts within 2 weeks, and the state after the last retry. Each event is replayed into our webhook and its receipt read back, and our firm's billing status is checked at each stage (Overdue after the first failure, then the mapped end state). Every event id is printed as an EVIDENCE line. A new evidence file says which parts test mode proves and which only live mode can, with one dated launch check.
Why: the founder's ask of 14 Dec 07:2x IST ("test them the way Stripe intends without the live account"), narrowed by Lead 8 on 14 Dec: the customer emails cannot be switched on in a sandbox (greyed out, live mode only), so the test proves Smart Retries and the dunning states via test clocks, and the emails go on the launch checklist. It runs on main only (walks-stripe.yml, the stripe-test environment's key); no environment or key change by agents.
What could break: nothing in the app changes. The keyed walk on main takes longer (one more sign-up, nine clock advances, each awaited up to 5 minutes; walk.mjs's limit is 40 minutes) and makes one test clock, deleted at the end (deleting it deletes its customer and subscription; US$0).

## What and why
New row STRIPE-TEST-CLOCK (Lead 8's ruling, 14 Dec; not yet a BACKLOG line: for the Lead to add). Touch: `prototype/studio/tests/journeys/j_91.ts` (W13, its rule and cases, the sign-up made a helper for W6 and W13), `product/evidence/stripe-test-clock-2026-12-14.md`, `prototype/studio/api/src/platform/MODULE.rows/STRIPE-TEST-CLOCK.md`, this file. Not touched: `stripe-setup.ts` (the open STRIPE-EMAILS-RETRIES PR holds it), any workflow file (walks-stripe.yml already walks j_91 on main when j_91.ts changes).

## Plan
1. W13 in j_91, keyed only (J91_KEYED=1 on main): a second firm by the sign-up door; a test clock; a customer on it (metadata firm_id) with `pm_card_chargeCustomerFail` as its default; on this isolated copy only, the firm's subscription row pointed at that customer (a clock holds only customers made on it; webhook.ts ignores a subscription of another customer); a 10-day trial on a W3 monthly price; the relay for this customer's events; the clock to day 4, 8, 10 + 2 h, 17, 24, 26 + 2 h; each event's receipt read back; Stripe's and our states read; `dunningProblems` judges the record. Its own try: a W13 failure stops neither W6–W12 nor the clean-up (the clock deleted).
2. `dunningProblems` and its cases on recorded shapes, run keyed or not (as W10's rule): 3 good runs pass, 10 broken ones fail.
3. The evidence file: Stripe's docs not reachable here (said, nothing from memory); the package's own docs quoted; proven in test mode vs only in live; one dated launch check.

## Done when; stop after 3 tries on any one failing check
Done when: on main, walks-stripe.yml's j_91 run shows the three W13 checks PASS with their EVIDENCE lines (event ids copied into the evidence file by a follow-up records change), the reviewer's Approve is staged on this PR's head, and the PR's suites are green.
* Before merge (here, no key): **STRIPE-TEST-CLOCK W13 rule** in `tsx studio/tests/journeys/j_91.ts` (no key): PASS; the keyed lines HELD by name.
* After merge (main, key): **STRIPE-TEST-CLOCK W13** ×3: the upcoming and trial-ending events matched to the firm; attempt 1 plus at least one Smart Retry on one invoice within 2 weeks, each stored once; past_due → OVERDUE (firm Active), then ours as webhook.ts maps Stripe's end state. A red run is a finding, fixed in a new PR (stop after 3 tries).

Mutation: j_91.ts dunningProblems "f.length < 2" -> "f.length < 1" -> "STRIPE-TEST-CLOCK W13 rule (no Stripe call)" fails (3/4, exit 1)

## Checks
* `zsh studio/tools/isolated.sh evidence_tc 4693 start --ttl 30 PLATFORM_IDENTITY=local && tsx studio/tests/journeys/j_91.ts evidence_tc 4693` (no key): 4/4 passed, exit 0 (W10 rule, W13 rule, W11 pass and fail); W13 and W1–W10, W12 HELD by name. Stopped after.
* The mutation above: 3/4, exit 1; file restored.
* `typecheck.mjs`: PASS, no new type errors (api 15 known, web 0). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Not run here: the keyed W13 (no key in a lane, by design: it runs on main after merge); `run-suites.sh --changed` beyond j_91 (the PR's check runs it).
* No walk at 1440 px: W13 has no screen (Stripe's clock and our webhook).

## Review findings, each answered once
(filled after the reviewer's round)

## Deviations and interpretations (said, not silent)
* Stripe's docs (docs.stripe.com) were refused by this lane's network: the official test method, whether test-mode emails go to verified team members, and the email preview are "not known" in the evidence file, not guessed. The library's own type docs (stripe@23.1.0) are quoted instead.
* The founder named `customer.source.expiring` or `payment_method.card_automatically_updated` for the expiring card: the first "won't occur" with the PaymentMethod API (package docs), the second is not an event in stripe@23.1.0, and `payment_method.automatically_updated` is network-driven. Not driven: HELD by name, and on the launch check.
* `pm_card_chargeCustomerFail` as the test PaymentMethod for 4000000000000341: the name is not verified (docs not reachable); a wrong name fails W13's first check by name on main (try 1 of 3).
* Pointing the firm's subscription row at the clock's customer is a set-up step on the walk's isolated copy (a direct update), not something the app does.
* The launch check's way (one internal live subscription with a team member's address) is my recommendation, for the tech lead.

## Questions
* For the tech lead: add STRIPE-TEST-CLOCK to BACKLOG (vendor-audit section) and the launch check to the go-live checklist; recommendation: one line each, citing the evidence file.
* For the tech lead: Stripe's docs need a session that can reach docs.stripe.com (the repository's "xpatready" environment allows it; this session could not move to it). Recommendation: one desk or Mac read of the three questions in the evidence file §1, then the file updated.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no test-clock or dunning-drive row), open PRs (STRIPE-EMAILS-RETRIES on claude/confident-carson-94jyij touches stripe-setup.ts, not j_91), main's code at ceed1f1e7 (`testClocks`: none) and qa/BUGS.md (none); none.
Docs read: stripe@23.1.0 TestHelpers.TestClocks, Events (trial_will_end, invoice.upcoming, invoice.payment_failed, customer.source.expiring, payment_method.automatically_updated) and Invoices (attempt_count, attempted) (the package's own docs, node_modules/stripe/esm/resources/*.d.ts; docs.stripe.com not reachable from this lane).
Cost: US$0 (no model call; live AI off; Stripe test mode). Context share: about 45% of this session.
On the demo: nothing to see (a walk step on main).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/STRIPE-TEST-CLOCK.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWtctMumvcKh7u2KM
