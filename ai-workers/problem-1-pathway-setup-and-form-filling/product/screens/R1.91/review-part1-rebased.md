# R1.91 part 1, rebased: fresh whole-head review (round 1 on the new PR), commit d096b0d9cc7b89ace07e57c8dfff8a1651737aa2

**1 Important, 1 Nit, 0 Pre-existing.**

This is a money PR: risky under REVIEW.md §5. Scope is `git diff origin/main...d096b0d9c` (11 files). Paths below start at `prototype/studio`. This PR has no screen, so I did no browser walk and used no port.

## Rebase check (main since 25 Nov)
* The code in `stripe-setup.ts`, `stripe.ts`, `stripe-relay.ts`, the suite and the module row is byte-identical to 805a01724 (`git diff 805a01724 d096b0d9c` on those paths is empty). The five commits on top of main 1f2fbe225 are the draft PR's own commits.
* These main commits touch billing, the plan table, signup or webhook code after 24 Nov:
  * `f585c0f04` and `0ca135826` (signup.ts wording and the current-terms rule);
  * `2fdfc1009` (signup-links);
  * `91c42cfb0` (webhook.ts `FIRM_OF`);
  * `a62353031` (live-plan.ts).
  None of them changes `PlatformPlan` (`prisma/schema/platform.prisma:181-204`: the price columns and `active` are unchanged), or how `stripeMonthlyPrice`/`stripeYearlyPrice` are read (`signup.ts:139-149` keeps active Stripe prices only; `plan-change/service.ts:48-62` checks `active` and the interval). The `/api/hooks/stripe` route and its signature check are unchanged too. The script's rules (an archived price is a conflict, the interval is checked, one plan per price through `metadata.xr_plan`) still match what those readers need.
* `ensurePortalConfiguration` (`stripe.ts:24-28`) pages with `for await` and returns early from the loop. The early return is safe: stripe-node 23.1.0's auto-pager defines `return()` (`node_modules/stripe/esm/autoPagination.js`, `makeAutoPaginationMethods`). The suite pages past the first page with a page size of 2. `portal()` (`stripe.ts:90`) behaves as before (`check_pf5_signup_billing` 107/0).

## What I ran (this session, no network)
* `check_pf16_stripe_setup.ts`: 60/0. `check_pf5_signup_billing.ts`: 107/0. `check_pf16_billing_rules.ts`: 41/0.
* Mutations on `portalProblems`, each restored with `git checkout`; the tree is clean afterwards:
  * removing the "card update is off" check: 60/0, still green;
  * removing the "invoice history is off" check: 60/0, still green;
  * removing the "deactivated" check: 60/0, still green;
  * removing the cancel-mode check: 59/1, red (the only portal check with a failing test besides plan switching).
* Probe (`scratchpad/probe.mts`): `portalProblems` on a configuration with `customer_update: { enabled: true, allowed_updates: ["address","tax_id"] }` returns `[]`.
* Command lines I walked:
  * `rk_live_` key: exit 2. No key: exit 2.
  * Unreachable database: exit 1, one plain line, "platform_plan not written".
  * Relay given `ftp://x`: exit 2 with its usage.
  * Relay given a live key: refused before any call, but with a raw stack (Nit 1).
* Not re-run: typecheck, graph check, count-any (the builder reports each at exit 0 / equal to the base, and CI enforces them, §2).

## What holds
* Reads come first. A price conflict, a portal conflict or a dry run writes nothing to `platform_plan` (`stripe-setup.ts:93-96, 142`; suite, scratch database). Every price conflict check has its own failing case.
* A live key is refused before Stripe or the database is touched (`stripe-setup.ts:157-158`, tested by spawning the real CLI). Production is refused too. The key is never printed.
* There is one product per plan. A made price is read back through the same conflict check (`:115-116`). Every create carries an idempotency key. A period the plan table no longer prices is cleared to null (`:126-129`), so signup and plan-change can no longer offer it.
* Relay: bodies are signed over exactly what is sent and accepted by our own `readEvent`. `stop()` is final. POSTs and waits are bounded, and attempts are capped.
* Judgement rules (`rules/review-judgement-rules.md`): rule 80 (no new account, key or purchase) holds, because the script uses an existing test key and buys nothing. Rule 12 holds: all 11 files belong to R1.91 part 1. No personal names. The amounts are labelled Sample.

## Findings

**I1. Important: the portal check is a partial copy of PORTAL_FEATURES, so a changed configuration can pass as correct** (`api/src/platform/billing/stripe-setup.ts:70-78`; the claim is at `:13-14` and in `MODULE.rows/R1-91-1.md:1`). Bug class: incomplete check, and tests that prove nothing.
* `PORTAL_FEATURES` (`ports/billing.ts:130-133`) sets five features. `portalProblems` compares four of them and never `customer_update`. A tagged configuration with customer update turned on returns no problem (probe). In the Customer Portal the firm's address is what Stripe Tax uses to work out GST/HST/QST (subscriptions run with automatic tax). So this change in the dashboard changes the tax charged, while the script prints no conflict and writes the price ids.
* Of the four checks that do exist, three (card update off, invoice history off, deactivated) can each be deleted with all 60 lines still green. That breaks STANDARDS [M]: "a rule's test fails when the rule is removed" (`STANDARDS.md:48`).
* The header says "read back and compared: a configuration that differs is a conflict". For money code that claim is not met.
* Fix:
  * add the missing check: `customer_update.enabled` must be false; better, derive every check from `PORTAL_FEATURES`, so the two cannot drift apart;
  * add one failing case per feature, plus deactivated, beside the existing "plan switching / immediate cancel" case (`tests/check_pf16_stripe_setup.ts:184-188`).
* This is root cause, not symptom: the check would follow the one definition.
* The breaker's round-2 report on the draft PR named the `customer_update` part as Minor n2, and it was left open. On the money bar I rate it Important: it decides whether the tax charged can change without a conflict, the fix is small, and the three untested checks were not raised before.

**Nit 1. The relay's command line refuses in a raw stack, with the set-up script's words** (`tests/journeys/stripe-relay.ts:133-136, 160`). Bug class: unhandled refusal. A live key (or a bad `RELAY_SECRET`, `:48`) throws from `relayFromKey` or the constructor at top level. The output is a stack trace saying "the set-up script runs on test-mode keys only". No call is made, so this is wording only. Fix: catch at `:160`, print `relay: refused — …` and exit 2, as the set-up script does.

Carried from the draft PR's round 2, not raised again (they were accepted as Minors and are still true at this head): the dry run does not read the portal configuration (round-2 N4); the re-arm guard alone has no test (N1); `stop()`'s last pass can be the running one (N2); a give-up is invisible to `waitFor` (N3).

## Questions (left-out work, P-582)
* There is no API for Smart Retries or the account's tax registrations, so the script prints them as checklist lines only. Nothing proves they are set on the account (a register row?).
* The live proof line is skipped without a network. Nobody has yet run it against real test mode. Whether an archived price keeps its lookup key is still unconfirmed against Stripe; the code takes the safe side either way.
* The script does not print the Stripe account id, and does not notice a production `DATABASE_URL` when `PLATFORM_ENVIRONMENT` is not `production` (breaker m8, carried).

## Journey score
Report: `journey-test-reviewer-2026-12-02.md`. **8.5/10**, passing with no 0. Accessibility and visual quality are N/A (no screen) and counted as met. Correct data and plain words are at ½ because of I1 and Nit 1.

## Could not check
Live Stripe test mode (no network). Real runners in parallel.

Reviewer: Changes d096b0d9cc7b89ace07e57c8dfff8a1651737aa2
