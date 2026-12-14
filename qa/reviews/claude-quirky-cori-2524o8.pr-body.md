Title: evidence: STRIPE-PROOF-TEST-MODE — a keyed Stripe test-mode proof of the Connect card rail, the plan change and test clocks; "NOT PROVEN ON STRIPE YET" kept per call until a run record proves it

No migration; no shared contract changed. Changes a pipeline file (`.github/workflows/walks-stripe.yml`, a new job): the founder merges.

## Explainer
What changed: `tests/journeys/stripe-proof.ts` calls our own Stripe adapters once each on Stripe TEST mode and records Stripe's ids per step: the Connect card rail (`client-money/card/stripe-rail.ts`: make a test firm account, its onboarding link and read; two hosted payments, one expired; a card payment read and listed; a refund, idempotent; Stripe's own `payment_intent.succeeded` and `charge.refunded` events found and checked by our `verifyEvent`), the plan-change adapter (upgrade now, downgrade at renewal, release, cancel at period end read), and two test clocks (a no-card trial that pauses and resumes with a card; a renewal on a failing card that goes past due, is retried by Smart Retries and ends in the account's failed-payment state). A new `stripe_proof` job in walks-stripe runs it on main with the existing `stripe-test` key. The single "NOT PROVEN ON STRIPE YET" sentence is now one line per file listing each unproven call; `tests/check_stripe_proof_lines.ts` lets a call leave that line only when a committed run record (`studio/evidence/stripe-proof/*.json`) shows its step PASS in test mode with Stripe ids.
Why: vendor audit item 5; founder, 14 Dec: "fix those real gaps … switch on those features, and test it."
What could break: nothing in the app (comments, one `export`). The new job makes and deletes test-mode objects in the shared test account after j_57 (US$0).

## What and why
BACKLOG row STRIPE-PROOF-TEST-MODE (vendor-audit section, on `claude/answers-vendor-rows-1214`). Money: Lead read.

**The key question, checked first:** the `stripe-test` environment key that walks-stripe uses (`PLATFORM_STRIPE_TEST_SECRET_KEY`, the platform's `sk_test_`) is enough: j_91 (subscriptions, prices, customers) and j_57 (Connect, on `J57_STRIPE_ACCOUNT`) both pass with it on main (runs 49141112834, 49140492438, 13 Dec; job conclusions read through the API). Test clocks, Connect account creation and refunds are calls with that same platform key. **No new key is needed.** But the environment's deployment branches are main only, so **no branch and no cloud lane can run the proof**: it runs only on main (a merge or a dispatch), or on the Mac lane that has a test key (R1.91-4 precedent).

## Plan
1. The keyed walk, steps K, C1–C5, P1, T1, T2 (header of `stripe-proof.ts`); no key → every step HELD, nothing called.
2. Per-call "NOT PROVEN ON STRIPE YET" lines in `stripe-rail.ts`, `stripe-plan-change.ts` (replaces its "Unconfirmed on a live test-mode account" sentence) and `billing/stripe.ts` (`useCardAndResume`, `subscription`).
3. The guard `check_stripe_proof_lines.ts` (pass and fail for each rule).
4. The `stripe_proof` job in walks-stripe.yml (after j_57, the run record uploaded and printed in the summary).
5. After a keyed run: commit its record under `studio/evidence/stripe-proof/` and remove the proven calls from the lines (the guard checks that) — see Questions for which PR does this.

## Done when; stop after 3 tries on any one failing check
Done when (the row): the PR carries one test-mode run log per path with Stripe's object ids and our audit lines; `stripe-rail.ts` loses "NOT PROVEN ON STRIPE YET" only for proven calls; a keyed qa walk re-runs it; the breaker's report attached.
* Only proven calls lose the line: **L1** (shipped files), **L2** pass/fail (no record, FAIL, HELD, live, no-id records are no proof; a C4 record proves only C4's calls), **L3** (unknown names, lost calls) in `tsx studio/tests/check_stripe_proof_lines.ts`.
* No key, a live key, or no account → nothing is called, every step HELD: **L4**.
* One run log per path with Stripe ids: `stripe-proof.ts --record` on Stripe test mode (steps C1–C5, P1, T1, T2). **Not met in this PR yet:** the key is reachable only on main or the Mac (Questions).
* A keyed walk re-runs it: the `stripe_proof` job in walks-stripe (on main, on a merge touching its paths or a dispatch).

Mutation: studio/api/src/client-money/card/stripe-rail.ts NOT PROVEN line "listSucceededIntents, refund, verifyEvent" -> "listSucceededIntents, verifyEvent" -> "L1 pass" fails (14 passed, 1 failed, exit 1)

## Checks
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_stripe_proof_lines.ts`: 15 passed, 0 failed (exit 0).
* The mutation above: 14 passed, 1 failed (exit 1); file restored.
* `bash product/tools/check-walks-stripe.sh`: exit 0. walks-stripe.yml parses (yaml.safe_load).
* The keyed walk itself: not run (no key in a cloud lane); its no-key path is L4.

## Deviations and interpretations (said, not silent)
* "Pay an invoice by card" is proven at the rail: C3 confirms a PaymentIntent on the firm's account with Stripe's test card (a fixture), then our `readPaymentIntent` and `listSucceededIntents` read it; the hosted page paid by a person and the booking from the webhook are j_57 W4–W5 (keyed on main, passing). "See each webhook arrive and record": C5 proves Stripe made the events and our `verifyEvent` reads them; the record is j_57 W5's. Recording a refund event waits on CONNECT-DISPUTES-REFUNDS (the hook ignores `refund.*` today).
* "Cancel" through the adapter: the adapter has no cancel call (the portal does it, j_91 W12); P1 checks only that `current` reads a cancel at the period's end.
* "Our audit lines": the walk calls adapters, not the app, so it writes no audit lines; the app-level lines are j_57's and j_91's.
* Stripe facts are read from the pinned package's own types (docs.stripe.com is not reachable from this lane). The two test payment methods (`pm_card_visa`, `pm_card_chargeCustomerFail`) and the Smart Retries behaviour: Unconfirmed from Stripe's page; a wrong id or retries switched off fails its step in words.
* Branch: this session's assigned branch `claude/quirky-cori-2524o8` (the harness allows pushing only there), not `claude/evidence-<word>`.

## Questions
* Question for the tech lead: the row's Done when needs the keyed run's ids in this PR, but the key reaches only main (environment `stripe-test`, deployment branches main only). Recommendation: **(a)** merge this PR as the proof tool (the founder merges: pipeline file), the `stripe_proof` job runs on that merge, and a follow-up PR from the Mac or the Lead commits its record under `studio/evidence/stripe-proof/` and removes the proven calls from the lines (the guard checks it); or **(b)** the Mac lane runs `stripe-proof.ts --record` with its test key on this branch and pushes the record here before merge. (a) needs no key handling outside GitHub; (b) closes the row in one PR.
* Question for the tech lead: should the job also run nightly? Recommendation: no; on merges touching its paths and by dispatch, as j_91.

Duplicate check: searched BACKLOG*.md (R1.91-4 and J91-PORTAL walk the portal; FO-7c built the rail), open PRs on 14 Dec (none on Stripe proof, test clocks or plan-change), main's code at b98370b0e5 (no test clock use anywhere; one "NOT PROVEN ON STRIPE YET" line) and qa/BUGS.md; none.
Docs read: stripe@23.1.0 testHelpers.testClocks create/advance/retrieve/del and TestClock.Status, Subscriptions trial_settings and Status, Accounts del, webhooks.generateTestHeaderString (the package's own types: esm/resources/TestHelpers/TestClocks.d.ts, Subscriptions.d.ts, Accounts.d.ts, Webhooks.d.ts; Context7 not available here, docs.stripe.com not reachable from this cloud lane).
Cost: US$0 (Stripe test mode; no model call; live AI off). Context share: about 40% of this session.
On the demo: nothing to see; the app is unchanged. Production hold stands: nothing deployed.
Card unchanged: the row's items are in `api/src/client-money/MODULE.rows/STRIPE-PROOF-TEST-MODE.md` and `api/src/platform/MODULE.rows/STRIPE-PROOF-TEST-MODE.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovcBcRFa48xev7W7C2
