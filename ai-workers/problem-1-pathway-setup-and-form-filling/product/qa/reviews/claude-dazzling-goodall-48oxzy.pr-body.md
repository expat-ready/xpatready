**What and why.** R1.91 (plans, change, cancel, invoices, card update, yearly plans, billing emails) needs a Stripe test account set up the same way every time, and a way for Stripe's events to reach a copy Stripe cannot call (a GitHub runner, a cloud lane). This is part 1 of 4 (shape: `product/screens/R1.91/shape.md`, P-526):
* `api/src/platform/billing/stripe-setup.ts`: the PF-16 set-up script. Idempotent by lookup key (`xr-plan-<code>-<month|year>-v1`): makes the Sample plans' products and monthly and yearly CAD prices (tax-exclusive), writes their ids to `platform_plan`; a price conflict (archived, other amount, currency, period, count, metered, one-time, tax-inclusive or unspecified, another plan's) writes nothing. Makes or finds the one Customer Portal configuration from `PORTAL_FEATURES` and refuses one that drifted (every setting compared). Test keys only: a live key is refused before any call. Smart Retries printed as a checklist line (Stripe has no API for it).
* `ensurePortalConfiguration` in `billing/stripe.ts`: the one portal configuration, shared by the portal hand-off and the script.
* `tests/journeys/stripe-relay.ts`: polls Stripe's own events since the walk started, signs each with the copy's per-run `whsec_` and POSTs it to `/api/hooks/stripe`. Only the transport is ours. Shared with R1.57 (Connect).

**Plan.**
1. Set-up script + tests on recorded Stripe answers (done, 3d603ed0).
2. Round-1 fixes: relay stops for good, bounded POSTs and waits, full price conflict check (b9a2e0b6).
3. Fresh review I1: portal check compares every `PORTAL_FEATURES` setting; relay refuses a live key in one line (ac97eed5).
4. Parts 2-4 (Change plan screen, billing emails, j_91 on test mode) follow in their own PRs.

**Checks and results** (each command and its exit code):
* `tsx tests/check_pf16_stripe_setup.ts` on ac97eed5 (code unchanged since): 69 passed, 0 failed (exit 0; reviewer and breaker each ran it); the live test-mode line SKIPPED by name (no Stripe access in the lane).
* `tsx tests/check_pf5_signup_billing.ts` (portal hand-off): 107 passed, 0 failed (exit 0, round 2).
* CLI walked: `sk_live_`/`rk_live_`, no key, malformed key: exit 2 before any call; unreachable database: exit 1, one line "platform_plan not written"; relay with a live key or a non-`whsec_` secret: one line, exit 2.
* `node product/tools/graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: 416, at or below base (round 1).
* Reviews: round 1 reviewer + breaker (Changes, 3 Majors) → fixed b9a2e0b6; round 2 both Approve on 805a0172; fresh reviewer Changes (I1) on d096b0d9 → fixed ac97eed5; reviewer Approve ac97eed5338da55f67274255a0a59cf17ff39a38; breaker Approve 6205b1772b88c1cdde1e6208983900600ad41d8a (3 Minor, left: m1 `features: null` throws, unreachable from Stripe, writes nothing; m2 wording; m3 a loose test pattern); reviewer re-confirm (diff-only) Approve 83862ea40348ad4be574e016483929852fe7712d.
* Not re-run in this session: the container has no node_modules or Postgres; the full check runs when the PR is marked ready.

**Before and after:** nothing visible.

**On the demo:** nothing (an operator script and a test relay; :4400 unchanged).

**Cost:** US$0 (no Stripe call, no model call).

**Risk:** low for people using the app (no runtime path changes, except `ensurePortalConfiguration` now shared by the portal hand-off, covered by check_pf5 107/0); medium for money set-up if run on a wrong account, held by the test-key-only guard.

**How to revert:** revert this PR; no migration.

**Explainer**
What changed: a script that sets up Stripe test mode (plan prices, the customer portal) the same way every run, and a relay that delivers Stripe's events to a test copy.
Why: R1.91's plan change, card, cancel and invoice steps must be proved against Stripe test mode, and runners cannot receive Stripe webhooks.
What could break: a wrong price id written to a plan; the script writes nothing on any conflict and refuses live keys.

**Questions** (each with your recommendation):
* Question for the tech lead: Stripe access for the lane (the session's network refuses `api.stripe.com`) and the test key as an Actions secret for j_91 (shape Q2, Q3). Recommendation: yes, before part 4.
* Question for the tech lead: the branch is 81 commits behind main; not merged in here so the approved head stays the reviewed one. Recommendation: merge main only if GitHub shows a conflict (P-270).

**Done when:**
* The set-up script makes, finds and refuses prices and the portal configuration as above, each rule with a passing and a failing case: `tests/check_pf16_stripe_setup.ts` 69 passed, 0 failed (exit 0).
* The relay signs Stripe's events and our webhook route accepts them: same suite (exit 0).
* Reviewer's and breaker's Approve on the head.
* Stop after 3 tries on any step and ask the tech lead.

Mutation: portal check for customer update removed -> tests/check_pf16_stripe_setup.ts fails (exit 1, 2 FAIL)
Mutation: portal check for cancel mode removed -> tests/check_pf16_stripe_setup.ts fails (exit 1, 2 FAIL)
Mutation: portal check for card update removed -> tests/check_pf16_stripe_setup.ts fails (exit 1, 1 FAIL)
Mutation: portal check for invoice history removed -> tests/check_pf16_stripe_setup.ts fails (exit 1, 1 FAIL)
Mutation: portal deactivated check removed -> tests/check_pf16_stripe_setup.ts fails (exit 1, 1 FAIL)
Mutation: a missing portal setting treated as fine -> tests/check_pf16_stripe_setup.ts fails (exit 1, 1 FAIL)

Rules settled: plan prices, the portal configuration and Smart Retries as a checklist line (PF-16, the Stripe set-up script); test-mode keys only, a live key refused (PF-16 and `settings.ts`'s live-key rule); cancel at period end, plan switching off in the portal (PF-16, `PORTAL_FEATURES`); no refund on cancel (SA-4-49). Amounts are the Sample plans' (labelled Sample).
Checks changed: none by this PR (it adds one suite, no test line removed); the lines pr-body-check lists come from main's newer commits, since the branch is 81 behind and the check compared it with today's main.

Duplicate check: searched BACKLOG*.md (PF-5, PF-5s, PF-16, R1.91), the open PRs (records PRs included; none names R1.91, PF-5, PF-5s, PF-16, FO-7c or R1.57), main's code (`change-plan`, `PlanChange`, `billing/portal`, `stripe-setup`, `relay`) and qa/BUGS.md; none.

Docs read: stripe (version pinned in studio/package.json) products, prices (lookup_keys, transfer_lookup_key, tax_behavior), billing_portal.configurations, events list, webhooks.generateTestHeaderString (the package's own types)

Card unchanged: items added in api/src/platform/MODULE.rows/R1-91-1.md (P-712).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoXi6AuBTtmWrZCqm6
